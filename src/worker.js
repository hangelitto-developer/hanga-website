// Cloudflare Worker 진입점
// - /api/inquiry : 상담·견적문의 접수 (src/inquiry.js)
// - 그 밖의 주소  : public/ 폴더의 정적 파일 (index.html)
import { onRequestPost } from "./inquiry.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/inquiry") {
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ ok: false, error: "method_not_allowed" }), { status: 405, headers: { "content-type": "application/json; charset=utf-8" } });
      }
      return onRequestPost({ request, env, waitUntil: p => ctx.waitUntil(p) });
    }
    return env.ASSETS.fetch(request);
  }
};
