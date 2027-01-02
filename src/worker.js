// Cloudflare Worker 진입점
// - /api/inquiry : 상담·견적문의 접수 (src/inquiry.js)
// - /admin, /api/admin/* : 직원용 관리자 페이지 (src/admin.js)
// - /zh : 중국어 주소 (src/zh.js)
// - 그 밖의 주소  : public/ 폴더의 정적 파일 (index.html)
import { onRequestPost } from "./inquiry.js";
import { zhPage } from "./zh.js";
import { onAdmin, adminPage } from "./admin.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/inquiry") {
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ ok: false, error: "method_not_allowed" }), { status: 405, headers: { "content-type": "application/json; charset=utf-8" } });
      }
      return onRequestPost({ request, env, waitUntil: p => ctx.waitUntil(p) });
    }
    if (url.pathname.startsWith("/api/admin/")) return onAdmin({ request, env, waitUntil: p => ctx.waitUntil(p) });
    if (/^\/admin(\.html)?\/?$/.test(url.pathname)) return adminPage(request, env);
    if (url.pathname === "/zh/") return Response.redirect(new URL("/zh", url), 301);
    if (url.pathname === "/zh") return zhPage(request, env);
    if (url.pathname.startsWith("/video/")) return video(request, env);
    return env.ASSETS.fetch(request);
  }
};

// 아이폰(사파리)은 영상을 조각(Range)으로 요청하고, 조각 응답(206)이 없으면 재생하지 않음.
// 정적 자산은 조각 응답을 하지 않아서 여기서 잘라 보냄 (wrangler.jsonc의 run_worker_first)
async function video(request, env) {
  const range = request.headers.get("range");
  const plain = new Headers(request.headers);
  plain.delete("range");
  const res = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers: plain }));
  if (res.status !== 200) return res;
  const headers = new Headers(res.headers);
  headers.set("accept-ranges", "bytes");
  const m = request.method === "GET" && range && range.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (!m[1] && !m[2])) return new Response(res.body, { status: 200, headers });
  const buf = await res.arrayBuffer(), size = buf.byteLength;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  headers.set("content-range", `bytes ${start}-${end}/${size}`);
  headers.set("content-length", String(end - start + 1));
  return new Response(buf.slice(start, end + 1), { status: 206, headers });
}
