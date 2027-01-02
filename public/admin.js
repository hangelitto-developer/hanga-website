// 관리자 화면. 접수 내용은 외부인이 쓴 글이라 모두 esc()를 거쳐 글자로만 보여 줌
const $ = id => document.getElementById(id), esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ST = { new: "신규", reviewing: "검토 중", approved: "승인", rejected: "반려" }, KIND = { supplier: "중국 업체 자료", inquiry: "상담·견적문의", as: "A/S 신청" };
const LANG = { ko: "한국어", zh: "중국어", en: "영어" };
const when = t => new Date(t).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
const badge = s => `<span class="st ${ST[s] ? s : "rejected"}">${esc(ST[s] || s)}</span>`;
let S = { kind: "supplier", status: "", page: 0 }, seq = 0;

async function api(path, body) {
  let r;
  try { r = await fetch("/api/admin/" + path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}); }
  catch { throw new Error("인터넷 연결을 확인해 주세요."); }
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  if (j.error === "login") { showLogin(); throw new Error("로그인이 필요합니다."); }
  throw new Error({ bad_code: "번호가 맞지 않거나 시간이 지났습니다. 다시 확인하거나 번호를 새로 받아 주세요.", admin_only: "승인과 반려는 승인 권한이 있는 사람만 할 수 있습니다.", changed: "그 사이 다른 사람이 상태를 바꿨습니다. 목록에서 다시 열어 주세요.", not_found: "찾을 수 없는 자료입니다." }[j.error] || "처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
}
function showLogin() { seq++; $("app").hidden = true; $("app").innerHTML = ""; $("top").hidden = true; $("login").hidden = false; $("f1").hidden = false; $("f2").hidden = true; $("code").value = ""; $("email").focus(); }
function signed(me) { $("login").hidden = true; $("app").hidden = false; $("top").hidden = false; $("who").textContent = me.name + (me.role === "admin" ? " (승인 권한)" : ""); }
function fail(e) { if (!$("app").hidden) $("app").innerHTML = `<p class="emp" role="alert" style="margin-top:26px">${esc(e.message)}<br><br><button class="ln" data-list>목록 다시 열기</button></p>`; }

async function list() {
  const my = ++seq;
  try {
    const d = await api(`list?kind=${S.kind}&status=${S.status}&page=${S.page}`);
    if (my !== seq) return;
    signed(d.me);
    const last = Math.max(0, Math.ceil(d.total / d.size) - 1);
    if (S.page > last) { S.page = last; return list(); }
    $("app").innerHTML = `<div class="tabs">${Object.entries(KIND).map(([k, n]) => `<button type="button" data-kind="${k}" aria-pressed="${k === S.kind}">${n}${d.fresh[k] ? `<span class="n" title="신규">${d.fresh[k]}</span>` : ""}</button>`).join("")}</div>
<div class="fil">${[["", "전체"], ...Object.entries(ST)].map(([k, n]) => `<button type="button" data-st="${k}" aria-pressed="${k === S.status}">${n}</button>`).join("")}</div>
${d.rows.length ? d.rows.map(r => `<button type="button" class="row" data-id="${r.id}">${badge(r.status)}<span><b>${esc(r.company)}</b><small>${esc(r.product || r.inquiry_type || "")} · ${esc(r.name)}${r.files ? ` · 첨부 ${r.files}개` : ""}</small></span><time>${when(r.created_at)}</time></button>`).join("") : `<p class="emp">해당하는 접수가 없습니다.</p>`}
${last ? `<div class="more"><button type="button" class="ln" data-pg="-1"${S.page ? "" : " disabled"}>이전</button>${S.page + 1} / ${last + 1}<button type="button" class="ln" data-pg="1"${S.page < last ? "" : " disabled"}>다음</button></div>` : `<div class="more"></div>`}`;
  } catch (e) { if (my === seq) fail(e); }
}
async function open(id) {
  const my = ++seq;
  try { const d = await api("item/" + id); if (my === seq) { item(d); scrollTo(0, 0); $("ttl").focus(); } } catch (e) { if (my === seq) fail(e); }
}
function item({ me, row: r, files, log }) {
  const lock = s => me.role !== "admin" && [s, r.status].some(x => x === "approved" || x === "rejected");
  const img = f => f.url && /^(jpe?g|png)$/.test(f.ext);
  $("app").innerHTML = `<button type="button" class="ln back" data-list>← 목록</button>
<div class="dt" data-item="${r.id}"><div><div class="card">${badge(r.status)}<h1 id="ttl" tabindex="-1" style="margin-top:10px;outline:0">${esc(r.company)}</h1>
<dl>${[["접수 번호", r.id], ["접수 시각", when(r.created_at)], ["유형", r.inquiry_type], ["제품", r.product], ["담당자", r.name], ["연락처", r.phone], ["위챗", r.wechat], ["이메일", r.email], ["언어", LANG[r.lang] || r.lang]].filter(x => x[1]).map(x => `<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join("")}</dl>
<div class="body">${esc(r.message)}</div></div>
${files.length ? `<div class="card"><h2>첨부 ${files.length}개</h2><div class="fs">${files.map(f => f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${img(f) ? `<img src="${esc(f.url)}" alt="${f.name}" loading="lazy">` : `<span>${f.name}<br>${esc(f.ext.toUpperCase())}</span>`}</a>` : `<a>${f.name}<br>열 수 없음</a>`).join("")}</div><p class="hint">모르는 업체의 Word·Excel 파일은 매크로(편집 사용)를 켜지 말고 보세요.</p></div>` : ""}</div>
<div><div class="card"><h2>처리 상태</h2><div class="sts">${Object.entries(ST).map(([k, n]) => `<button type="button" data-set="${k}" aria-pressed="${k === r.status}"${lock(k) ? " disabled" : ""}>${n}</button>`).join("")}</div><p class="msg" id="ms" role="status"></p><p class="hint">${me.role === "admin" ? "승인해도 홈페이지에 바로 공개되지는 않습니다." : "승인과 반려는 승인 권한이 있는 사람만 할 수 있습니다."}</p></div>
<div class="card"><h2><label for="memo" style="margin:0">내부 메모</label></h2><textarea id="memo" maxlength="5000">${esc(r.memo)}</textarea><button type="button" class="ln" id="sm">메모 저장</button><p class="msg" id="mm" role="status"></p></div>
${log.length ? `<div class="card"><h2>처리 기록</h2><ul class="log">${log.map(l => `<li>${esc(l.action)}<span>${esc(l.by)} · ${when(l.at)}</span></li>`).join("")}</ul></div>` : ""}</div></div>`;
}
async function save(body, where, btn) {
  const id = document.querySelector("[data-item]").dataset.item, my = ++seq, draft = $("memo").value, bs = document.querySelectorAll("[data-set],#sm"), off = [...bs].map(b => b.disabled);
  bs.forEach(b => b.disabled = true);
  try {
    const d = await api("item/" + id, body); if (my !== seq) return;
    item(d); if (body.memo === undefined) $("memo").value = draft;
    $(where).className = "msg ok"; $(where).textContent = "저장했습니다.";
    document.querySelector(btn)?.focus();
  } catch (e) { if (my !== seq || !$(where)) return; bs.forEach((b, i) => b.disabled = off[i]); $(where).className = "msg"; $(where).textContent = e.message; }
}

document.addEventListener("click", e => {
  const t = s => e.target.closest(s); let x;
  if (x = t("[data-kind]")) { S = { kind: x.dataset.kind, status: "", page: 0 }; list(); }
  else if (x = t("[data-st]")) { S.status = x.dataset.st; S.page = 0; list(); }
  else if (x = t("[data-pg]")) { S.page += +x.dataset.pg; list(); }
  else if (x = t("[data-id]")) open(x.dataset.id);
  else if (t("[data-list]")) list();
  else if (x = t("[data-set]")) { if (x.getAttribute("aria-pressed") !== "true") save({ status: x.dataset.set }, "ms", `[data-set="${x.dataset.set}"]`); }
  else if (t("#sm")) save({ memo: $("memo").value }, "mm", "#sm");
  else if (t("#out")) api("logout", {}).then(showLogin, e => { if (!$("app").hidden) alert(e.message); });
  else if (t("#re")) { $("f2").hidden = true; $("f1").hidden = false; $("email").focus(); }
});
$("f1").addEventListener("submit", async e => {
  e.preventDefault(); const b = e.target.querySelector(".btn"); b.disabled = true; $("m1").textContent = "";
  try { await api("login", { email: $("email").value }); $("f1").hidden = true; $("f2").hidden = false; $("m2").textContent = ""; $("code").value = ""; $("code").focus(); } catch (x) { $("m1").textContent = x.message; }
  b.disabled = false;
});
$("f2").addEventListener("submit", async e => {
  e.preventDefault(); const b = e.target.querySelector(".btn"); b.disabled = true; $("m2").textContent = "";
  try { const d = await api("verify", { email: $("email").value, code: $("code").value }); signed(d.me); await list(); } catch (x) { $("m2").textContent = x.message; $("code").select(); }
  b.disabled = false;
});
list();
