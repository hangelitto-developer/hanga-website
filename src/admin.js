// 직원용 관리자 API: /api/admin/* (화면은 public/admin.html → 주소 /admin)
// 로그인: 등록된 직원 메일(staff 표)로 6자리 번호를 보내고, 번호가 맞으면 쿠키로 7일 동안 로그인 유지
// 권한: editor = 보기·메모·검토 중 표시, admin = 승인·반려까지
// 번호와 로그인 값은 원문이 아니라 해시만 저장. 비밀값은 Worker Secret에만 있음(inquiry.js와 같은 것 사용)
import { sendMail } from "./inquiry.js";

const STATUS = ["new", "reviewing", "approved", "rejected"];
const ST_KO = { new: "신규", reviewing: "검토 중", approved: "승인", rejected: "반려" };
const KINDS = { supplier: "category=eq.supplier", as: "category=eq.as", inquiry: "or=(category.is.null,category.not.in.(supplier,as))" };
const CODE_MIN = 10, CODE_TRIES = 5, CODES_PER_HOUR = 5, DAYS = 7, PAGE = 30;
const COOKIE = "__Host-hanga-admin";

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers } });
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const enc = new TextEncoder();
async function hmac(key, text) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(text)));
}
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const q = encodeURIComponent;
const ago = ms => new Date(Date.now() - ms).toISOString();
const cookie = (v, age) => ({ "set-cookie": `${COOKIE}=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}` });

export async function onAdmin({ request, env, waitUntil }) {
  const url = new URL(request.url), path = url.pathname.slice("/api/admin/".length);
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: "not_configured" }, 503);
  const base = env.SUPABASE_URL.replace(/\/+$/, ""), key = env.SUPABASE_SERVICE_ROLE_KEY, bucket = env.SUPABASE_BUCKET || "inquiry-files";
  const auth = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
  // 표 읽기·쓰기. 실패하면 예외 → 500
  const db = async (p, method = "GET", body, prefer = "return=representation") => {
    const r = await fetch(`${base}/rest/v1/${p}`, { method, headers: { ...auth, prefer }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error(`db ${method} ${p.split("?")[0]} ${r.status}`);
    const t = await r.text();
    return { rows: t ? JSON.parse(t) : [], total: Number((r.headers.get("content-range") || "").split("/")[1]) || 0 };
  };

  try {
    let body = {};
    if (request.method === "POST") {
      // 다른 사이트에서 보낸 요청 막기
      if (request.headers.get("origin") !== url.origin || !(request.headers.get("content-type") || "").startsWith("application/json")) return json({ error: "forbidden" }, 403);
      body = await request.json().catch(() => ({})) || {};
    } else if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);

    if (path === "login" && request.method === "POST") {
      const email = String(body.email || "").trim().toLowerCase().slice(0, 200);
      // 등록된 메일인지 화면에서 알 수 없게 언제나 같은 답을 줌
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) waitUntil(sendCode(email).catch(e => console.error(e.message)));
      return json({ ok: true });
    }
    async function sendCode(email) {
      const staff = (await db(`staff?email=eq.${q(email)}&active=is.true&select=email`)).rows[0];
      if (!staff) return;
      const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000, code = String(n).padStart(6, "0");
      const mine = (await db("staff_codes", "POST", { email, code_hash: await hmac(key, `code:${email}:${code}`), expires_at: ago(-CODE_MIN * 60e3) })).rows[0];
      // 먼저 넣고 나서 셈. 동시에 여러 번 요청해도 1시간 제한을 못 넘게 함
      const recent = (await db(`staff_codes?email=eq.${q(email)}&created_at=gt.${q(ago(3600e3))}&id=lte.${mine.id}&select=id`)).rows;
      if (recent.length > CODES_PER_HOUR) { await db(`staff_codes?id=eq.${mine.id}`, "DELETE", null, "return=minimal"); return; }
      const sent = await sendMail(env, { to: [email], subject: `[한가트레이딩] 관리자 로그인 번호 ${code}`, html: `<p>관리자 페이지 로그인 번호입니다.</p><p style="font-size:30px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p><p style="color:#555">${CODE_MIN}분 동안 쓸 수 있습니다. 직접 요청하지 않았다면 이 메일을 무시하세요. 번호를 다른 사람에게 알려 주지 마세요.</p>` });
      if (!sent) console.error("admin login mail not sent");
      await db(`staff_codes?expires_at=lt.${q(ago(86400e3))}`, "DELETE", null, "return=minimal");
      await db(`staff_sessions?expires_at=lt.${q(ago(0))}`, "DELETE", null, "return=minimal");
    }

    if (path === "verify" && request.method === "POST") {
      const email = String(body.email || "").trim().toLowerCase().slice(0, 200), code = String(body.code || "").replace(/\D/g, "");
      const bad = () => json({ error: "bad_code" }, 401);
      if (!email || code.length !== 6) return bad();
      const c = (await db(`staff_codes?email=eq.${q(email)}&expires_at=gt.${q(ago(0))}&order=created_at.desc&limit=1`)).rows[0];
      if (!c || c.attempts >= CODE_TRIES) return bad();
      // 먼저 횟수를 올리고 비교. 동시에 여러 번 보내도 횟수 제한을 못 넘게 함
      const up = (await db(`staff_codes?id=eq.${c.id}&attempts=eq.${c.attempts}`, "PATCH", { attempts: c.attempts + 1 })).rows;
      if (!up.length || !same(c.code_hash, await hmac(key, `code:${email}:${code}`))) return bad();
      // 번호는 한 번만. 지운 쪽만 로그인됨
      if (!(await db(`staff_codes?id=eq.${c.id}`, "DELETE")).rows.length) return bad();
      const staff = (await db(`staff?email=eq.${q(email)}&active=is.true&select=email,name,role`)).rows[0];
      if (!staff) return bad();
      const token = hex(crypto.getRandomValues(new Uint8Array(32)));
      await db("staff_sessions", "POST", { token_hash: await hmac(key, `session:${token}`), email, expires_at: ago(-DAYS * 86400e3) });
      return json({ ok: true, me: staff }, 200, cookie(token, DAYS * 86400));
    }

    // 여기부터 로그인 필요
    const token = (request.headers.get("cookie") || "").split(/;\s*/).find(x => x.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1) || "";
    if (!/^[0-9a-f]{64}$/.test(token)) return json({ error: "login" }, 401);
    const th = await hmac(key, `session:${token}`);
    const me = (await db(`staff_sessions?token_hash=eq.${th}&expires_at=gt.${q(ago(0))}&select=staff(email,name,role,active)`)).rows[0]?.staff;
    if (!me || !me.active) return json({ error: "login" }, 401, cookie("", 0));

    if (path === "logout" && request.method === "POST") {
      await db(`staff_sessions?token_hash=eq.${th}`, "DELETE", null, "return=minimal");
      return json({ ok: true }, 200, cookie("", 0));
    }

    if (path === "list" && request.method === "GET") {
      const kind = KINDS[url.searchParams.get("kind")] || KINDS.supplier, st = url.searchParams.get("status"), page = Math.max(0, parseInt(url.searchParams.get("page")) || 0);
      const [list, ...counts] = await Promise.all([
        db(`inquiries?${kind}${STATUS.includes(st) ? `&status=eq.${st}` : ""}&select=id,created_at,inquiry_type,category,product,company,name,status,attachments&order=id.desc&limit=${PAGE}&offset=${page * PAGE}`, "GET", null, "count=exact"),
        ...Object.values(KINDS).map(k => db(`inquiries?${k}&status=eq.new&select=id&limit=1`, "GET", null, "count=exact"))
      ]);
      return json({ me, rows: list.rows.map(({ attachments, ...r }) => ({ ...r, files: attachments?.length || 0 })), total: list.total, size: PAGE, fresh: Object.fromEntries(Object.keys(KINDS).map((k, i) => [k, counts[i].total])) });
    }

    const id = /^item\/(\d{1,15})$/.exec(path)?.[1];
    if (id && request.method === "GET") return item();
    if (id && request.method === "POST") {
      const cur = (await db(`inquiries?id=eq.${id}&select=id,status,memo`)).rows[0];
      if (!cur) return json({ error: "not_found" }, 404);
      const set = {}, log = [];
      if (body.status !== undefined && body.status !== cur.status) {
        if (!STATUS.includes(body.status)) return json({ error: "bad_status" }, 400);
        // 승인·반려를 하거나 되돌리는 것은 admin만
        if (me.role !== "admin" && [body.status, cur.status].some(s => s === "approved" || s === "rejected")) return json({ error: "admin_only" }, 403);
        set.status = body.status; log.push(`${ST_KO[cur.status] || cur.status} → ${ST_KO[body.status]}`);
      }
      if (typeof body.memo === "string" && body.memo.slice(0, 5000) !== (cur.memo || "")) { set.memo = body.memo.slice(0, 5000); log.push("메모 수정"); }
      if (log.length) {
        // 그 사이 다른 사람이 상태를 바꿨으면 덮어쓰지 않음
        const done = (await db(`inquiries?id=eq.${id}&status=eq.${q(cur.status)}`, "PATCH", { ...set, updated_at: ago(0), updated_by: me.email })).rows;
        if (!done.length) return json({ error: "changed" }, 409);
        await db("inquiry_log", "POST", log.map(action => ({ inquiry_id: Number(id), by: me.name, action })), "return=minimal");
      }
      return item();
    }
    async function item() {
      const [a, l] = await Promise.all([db(`inquiries?id=eq.${id}`), db(`inquiry_log?inquiry_id=eq.${id}&select=at,by,action&order=id.desc&limit=50`)]);
      const r = a.rows[0];
      if (!r) return json({ error: "not_found" }, 404);
      let files = [];
      if (r.attachments?.length) {
        const s = await fetch(`${base}/storage/v1/object/sign/${bucket}`, { method: "POST", headers: auth, body: JSON.stringify({ expiresIn: 3600, paths: r.attachments }) });
        const j = s.ok ? await s.json() : [];
        files = r.attachments.map((p, i) => { const u = j.find(x => x.path === p)?.signedURL; return { ext: p.split(".").pop(), url: u ? `${base}/storage/v1${u}` : null, name: `첨부 ${i + 1}` }; });
      }
      const { attachments, updated_by, ...row } = r;
      return json({ me, row, files, log: l.rows });
    }
    return json({ error: "not_found" }, 404);
  } catch (e) {
    console.error("admin", e.message);
    return json({ error: "server" }, 500);
  }
}

// 관리자 화면: 검색에 안 나오고, 다른 사이트 안에 못 넣고, 허용한 곳의 스크립트·그림만 씀
export async function adminPage(request, env) {
  const res = await env.ASSETS.fetch(request), h = new Headers(res.headers);
  const sb = env.SUPABASE_URL ? new URL(env.SUPABASE_URL).origin : "";
  h.set("x-robots-tag", "noindex, nofollow");
  h.set("cache-control", "no-store");
  h.set("referrer-policy", "no-referrer");
  h.set("x-content-type-options", "nosniff");
  h.set("content-security-policy", `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' ${sb}; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`);
  return new Response(res.body, { status: res.status, headers: h });
}
