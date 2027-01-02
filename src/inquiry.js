// 상담 및 견적문의 접수: POST /api/inquiry (multipart/form-data), src/worker.js에서 호출
// 1) 첨부파일 → Supabase Storage (비공개 버킷)
// 2) 문의 내용 → Supabase inquiries 표
// 3) 대표 메일 알림 (Resend). 저장이 실패해도 메일은 보내서 문의를 잃지 않게 함
// 4) 고객 접수 확인 메일 (선택, AUTO_REPLY=1 일 때)
//
// Cloudflare Worker 환경변수 (Settings > Variables and Secrets, 비밀값은 Secret):
//   SUPABASE_URL              예: https://xxxx.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY 비밀값
//   SUPABASE_BUCKET           선택, 기본 inquiry-files
//   RESEND_API_KEY            비밀값 (메일 알림)
//   NOTIFY_TO                 알림 받을 주소, 쉼표로 여러 개
//   MAIL_FROM                 보내는 주소, 예: 한가트레이딩 <noreply@hangatrading.com>
//   AUTO_REPLY                "1" 이면 고객에게 접수 확인 메일

const CATS = ["automation", "processing", "materials", "consumables", "consulting", "etc", "as", "supplier"];
const CAT_KO = { automation: "자동화 설비", processing: "식품가공·포장설비", materials: "공장 기자재", consumables: "식품공장 소모품", consulting: "식품공장 컨설팅", etc: "기타", as: "A/S·기술지원", supplier: "중국 업체 자료" };
const LANGS = ["ko", "zh", "en"];
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const EXT_TYPES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", pdf: "application/pdf", xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", csv: "text/csv", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
const LIMITS = { inquiry_type: 100, category: 20, product: 200, company: 200, name: 100, phone: 80, wechat: 100, email: 200, message: 5000 };

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function onRequestPost({ request, env, waitUntil }) {
  let form;
  try { form = await request.formData(); } catch { return json({ ok: false, error: "bad_request" }, 400); }

  // 스팸 봇용 숨은 칸: 사람은 비워 둠. 채워져 있으면 저장하지 않고 성공처럼 응답
  if ((form.get("website") || "").toString().trim()) return json({ ok: true });

  const v = {};
  for (const k of Object.keys(LIMITS)) v[k] = (form.get(k) || "").toString().trim().slice(0, LIMITS[k]);
  const lang = LANGS.includes(form.get("lang")) ? form.get("lang") : "ko";
  if (!CATS.includes(v.category)) v.category = "";

  const sup = v.category === "supplier"; // 중국 업체 자료 접수(#submit)

  const missing = ["inquiry_type", "category", "company", "name", "phone", "message"].filter(k => !v[k]);
  if (form.get("agree") !== "1") missing.push("agree");
  if (missing.length) return json({ ok: false, error: "missing", fields: missing }, 400);
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) v.email = "";

  const files = form.getAll("files").filter(f => typeof f === "object" && f && f.size > 0);
  if (files.length > MAX_FILES) return json({ ok: false, error: "too_many_files" }, 400);
  for (const f of files) {
    const ext = (f.name.split(".").pop() || "").toLowerCase();
    if (!EXT_TYPES[ext]) return json({ ok: false, error: "file_type" }, 400);
    if (f.size > MAX_FILE_BYTES) return json({ ok: false, error: "file_size" }, 400);
  }

  const sb = env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY
    ? { url: env.SUPABASE_URL.replace(/\/+$/, ""), key: env.SUPABASE_SERVICE_ROLE_KEY, bucket: env.SUPABASE_BUCKET || "inquiry-files" }
    : null;
  const auth = sb ? { apikey: sb.key, authorization: `Bearer ${sb.key}` } : {};

  // 1) 첨부 업로드
  const uploaded = []; // { path, name }
  const problems = [];
  if (sb) {
    const day = new Date().toISOString().slice(0, 10);
    for (const f of files) {
      const ext = f.name.split(".").pop().toLowerCase();
      const path = `${day}/${crypto.randomUUID()}.${ext}`;
      try {
        const r = await fetch(`${sb.url}/storage/v1/object/${sb.bucket}/${path}`, { method: "POST", headers: { ...auth, "content-type": EXT_TYPES[ext], "x-upsert": "false" }, body: f });
        if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
        uploaded.push({ path, name: f.name });
      } catch (e) { problems.push(`첨부 업로드 실패 (${f.name}): ${e.message}`); }
    }
  } else problems.push("Supabase 환경변수가 없어 저장하지 않았습니다.");

  // 2) 표에 저장
  let id = null;
  if (sb) {
    try {
      const r = await fetch(`${sb.url}/rest/v1/inquiries`, {
        method: "POST",
        headers: { ...auth, "content-type": "application/json", prefer: "return=representation" },
        body: JSON.stringify({ ...v, email: v.email || null, wechat: v.wechat || null, product: v.product || null, attachments: uploaded.map(u => u.path), lang })
      });
      if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
      id = (await r.json())[0]?.id ?? null;
    } catch (e) { problems.push(`문의 저장 실패: ${e.message}`); }
  }

  // 첨부 내려받기 링크 (7일 유효)
  const links = [];
  for (const u of uploaded) {
    try {
      const r = await fetch(`${sb.url}/storage/v1/object/sign/${sb.bucket}/${u.path}`, { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify({ expiresIn: 7 * 24 * 3600 }) });
      const j = await r.json();
      links.push({ name: u.name, url: j.signedURL ? `${sb.url}/storage/v1${j.signedURL}` : null });
    } catch { links.push({ name: u.name, url: null }); }
  }

  // 3) 대표 메일 알림
  let notified = false;
  if (env.RESEND_API_KEY && env.NOTIFY_TO && env.MAIL_FROM) {
    const rows = [["문의 유형", v.inquiry_type], ["관심 사업분야", CAT_KO[v.category] || v.category], ["문의 제품", v.product], ["회사명", v.company], ["담당자명", v.name], ["연락처", v.phone], ["위챗", v.wechat], ["이메일", v.email], ["문의 언어", lang]];
    const html = `<h2 style="margin:0 0 12px">${sup ? "중국 업체 자료 접수" : "새 상담·견적문의"}${id ? ` #${id}` : ""}</h2>
<table cellpadding="6" style="border-collapse:collapse;font-size:15px">${rows.filter(r => r[1]).map(r => `<tr><td style="color:#888;white-space:nowrap">${r[0]}</td><td><b>${esc(r[1])}</b></td></tr>`).join("")}</table>
<p style="white-space:pre-wrap;font-size:15px;border-left:3px solid #c63a2f;padding-left:12px">${esc(v.message)}</p>
${links.length ? `<p>첨부 (링크 7일 유효):<br>${links.map(l => l.url ? `<a href="${esc(l.url)}">${esc(l.name)}</a>` : esc(l.name)).join("<br>")}</p>` : ""}
${problems.length ? `<p style="color:#b3261e">확인 필요:<br>${problems.map(esc).join("<br>")}</p>` : ""}`;
    notified = await sendMail(env, { to: env.NOTIFY_TO.split(",").map(s => s.trim()).filter(Boolean), subject: sup ? `[중국 업체 자료] ${v.company} · ${v.product}` : `[문의] ${v.company} · ${v.inquiry_type}`, html, reply_to: v.email || undefined });
  }

  if (id === null && !notified) return json({ ok: false, error: "not_saved" }, 502);

  // 4) 고객 접수 확인 메일 (응답을 늦추지 않도록 뒤에서 보냄)
  if (env.AUTO_REPLY === "1" && v.email && env.RESEND_API_KEY && env.MAIL_FROM) {
    const m = sup && lang === "zh" ? AUTO.sup : AUTO[lang];
    waitUntil(sendMail(env, { to: [v.email], subject: m.s, html: m.h(esc(v.name), esc(v.message)) }));
  }
  return json({ ok: true, id });
}



export async function sendMail(env, { to, subject, html, reply_to }) {
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.MAIL_FROM, to, subject, html, ...(reply_to ? { reply_to } : {}) })
    });
    return r.ok;
  } catch { return false; }
}

const SIGN = `HANGA TRADING · 한가트레이딩 / 青岛韩嘉行国际贸易有限公司<br>Korea +82 31-308-8989 · WeChat hangelita88 · hangelita@hanmail.net`;
const AUTO = {
  sup: { s: "【韩嘉行】已收到您提交的资料", h: (n, m) => `<p>${n}，感谢您的推荐。<br>我们审核资料后，如需进一步了解，将与您联系。</p><p style="color:#888;font-size:13px">${SIGN}</p>` },
  ko: { s: "[한가트레이딩] 문의가 접수되었습니다", h: (n, m) => `<p>${n} 님, 문의해 주셔서 감사합니다.<br>내용을 확인한 뒤 담당자가 연락드리겠습니다.</p><p style="white-space:pre-wrap;color:#555;border-left:3px solid #ccc;padding-left:12px">${m}</p><p style="color:#888;font-size:13px">${SIGN}</p>` },
  zh: { s: "【韩嘉行】已收到您的咨询", h: (n, m) => `<p>${n}，感谢您的咨询。<br>我们确认内容后将尽快与您联系。</p><p style="white-space:pre-wrap;color:#555;border-left:3px solid #ccc;padding-left:12px">${m}</p><p style="color:#888;font-size:13px">${SIGN}</p>` },
  en: { s: "[Hanga Trading] We received your inquiry", h: (n, m) => `<p>Dear ${n},<br>Thank you for your inquiry. We will review it and get back to you shortly.</p><p style="white-space:pre-wrap;color:#555;border-left:3px solid #ccc;padding-left:12px">${m}</p><p style="color:#888;font-size:13px">${SIGN}</p>` }
};
