// 중국어 주소 /zh : 같은 index.html에 제목·설명·검색용 본문만 중국어로 바꿔 보냄 (바이두 등 중국 검색엔진용)
// 화면은 index.html의 스크립트가 주소를 보고 중국어로 먼저 엶
const URL_ZH = "https://hangatrading.com/zh";
const TITLE = "韩嘉行 | 食品加工包装设备·工厂材料·耗材·工厂咨询 HANGA TRADING";
const DESC = "韩嘉行（HANGA TRADING）面向食品工厂供应食品加工·包装设备、过滤机、不锈钢复合板、蒸汽过滤器、丁腈手套等设备、材料与耗材，并提供工厂规划咨询。韩国总部，中国青岛法人。";
const SEO = `<h1>韩嘉行 HANGA TRADING</h1><p>超越产品的价值，超越交易的信赖。</p><p>${DESC}</p>
<p>韩嘉行凭借对食品制造业的深刻理解与丰富的现场经验，支持食品工厂提高生产效率、降低成本、优化工艺。依托30年在食品制造、工厂建设、生产运营及工艺改善方面的经验，根据客户的生产环境与运营特点，提出并供应合适的设备、材料与耗材。</p>
<h2><a href="#processing">食品加工·包装设备</a></h2><p>自动包装机、工业蒸汽对流烤箱、密闭式加热搅拌罐、自动搅拌加热锅、工业用倾斜式蒸煮锅、过滤机、定制食品储罐</p>
<h2><a href="#materials">工厂材料与配件</a></h2><p>不锈钢复合板、不锈钢卫生门、清洗用卷管器、流量计、蒸汽过滤器（不锈钢壳体）、蝶阀·阀门、移动推车·货架、实验室精密天平</p>
<h2><a href="#consumables">食品工厂耗材</a></h2><p>丁腈·PU手套、缠绕膜·机用胶带、滤芯</p>
<h2><a href="#consulting">食品工厂咨询</a></h2><p>新建·扩建工厂规划、工艺设计·布局、提高效率·降低成本、作业人员优化、定制设备发掘·采购</p>
<h2><a href="#submit">产品与技术推荐</a></h2><p>欢迎中国食品机械与食品工厂相关企业，向韩嘉行介绍贵公司的新产品与新技术。</p>
<h2><a href="#contact">咨询与询价</a></h2><p>青岛韩嘉行国际贸易有限公司 · 山东省青岛市城阳区城阳街道长城路89号广告产业园36号楼510户 · 电话 +82 31-308-8989 · 微信 hangelita88 · hangelita@hanmail.net</p>`;

export async function zhPage(request, env) {
  const res = await env.ASSETS.fetch(new Request(new URL("/", request.url), { method: request.method }));
  if (res.status !== 200) return res;
  const set = (attr, value) => ({ element(e) { e.setAttribute(attr, value); } });
  const out = new HTMLRewriter()
    .on("html", set("lang", "zh-CN"))
    .on("title", { element(e) { e.setInnerContent(TITLE); } })
    .on('meta[name="description"]', set("content", DESC))
    .on('link[rel="canonical"]', set("href", URL_ZH))
    .on('meta[property="og:url"]', set("content", URL_ZH))
    .on('meta[property="og:title"]', set("content", "韩嘉行 HANGA TRADING"))
    .on('meta[property="og:site_name"]', set("content", "韩嘉行 HANGA TRADING"))
    .on('meta[property="og:description"]', set("content", DESC))
    .on('meta[property="og:locale"]', set("content", "zh_CN"))
    .on("#seo", { element(e) { e.setInnerContent(SEO, { html: true }); } })
    .transform(res);
  const h = new Headers(out.headers);
  h.set("content-language", "zh-CN"); h.delete("etag");
  return new Response(out.body, { status: 200, headers: h });
}
