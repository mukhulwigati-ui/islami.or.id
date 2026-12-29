// Deliberately isolated from the donation/account application. No credentials,
// bindings, cookies, arbitrary proxying or private record queries.
export const PORTAL_ORIGIN = "https://berita.islami.or.id";
export const MAIN_ORIGIN = "https://www.islami.or.id";
const SANITY_ENDPOINT = "https://xqggeww8.apicdn.sanity.io/v2026-09-19/data/query/production";
const PAGE_SIZE = 18;
const MAX_PAGE = 100;
const SECTIONS = Object.freeze({
  "/berita": { title: "Berita", description: "Kabar dan informasi terbaru dari ISLAMI.", category: "berita" },
  "/artikel": { title: "Artikel", description: "Panduan, pengetahuan, serta inspirasi kehidupan Muslim.", category: "artikel" },
  "/laporan": { title: "Laporan Umum", description: "Laporan yang secara khusus diterbitkan redaksi ISLAMI untuk pembaca umum.", category: "laporan" },
});
const SELECTOR = '_type == "news" && !(_id in path("drafts.**")) && !(_id in path("versions.**")) && defined(slug.current) && defined(title) && defined(publishedAt) && dateTime(publishedAt) <= dateTime(now()) && category->slug.current in ["berita", "artikel", "laporan"]';
const SUMMARY = String.raw`"slug":slug.current,title,publishedAt,"category":category->slug.current,"imageUrl":image.asset->url,"alt":image.alt,"caption":image.caption,"excerpt":coalesce(excerpt,array::join(content[0].children[].text,""))`;
const DETAIL = String.raw`${SUMMARY},content[]{_type,_key,style,listItem,level,children[]{_type,text,marks},markDefs[]{_type,_key,href}}`;
const FALLBACK_IMAGE = MAIN_ORIGIN + "/opengraph-image.jpg";
const NAV = [["/", "Beranda"], ["/berita", "Berita"], ["/artikel", "Artikel"], ["/laporan", "Laporan Umum"]];
const HEADERS = {
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src https://cdn.sanity.io https://www.islami.or.id; script-src 'none'; font-src 'none'; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; upgrade-insecure-requests",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "X-Frame-Options": "DENY",
  "Strict-Transport-Security": "max-age=31536000",
};

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
const e = escapeHtml;
function safeText(value, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
export function safeSlug(value) {
  return typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9-]{0,150}$/.test(value) ? value : null;
}
function textDate(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone:"Asia/Jakarta" }) : "";
}
function isoDate(value) {
  if (typeof value !== "string") return "";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : "";
}
function safeImage(value, width = 900) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.origin !== "https://cdn.sanity.io" || url.username || url.password ||
        !/^\/images\/xqggeww8\/production\/[a-z0-9-]+\.(?:jpg|jpeg|png|webp|gif|avif)$/i.test(url.pathname)) return FALLBACK_IMAGE;
    // Strip any editor-supplied query string; only set known image CDN options.
    const image = new URL(url.origin + url.pathname);
    image.searchParams.set("w", String(width));
    image.searchParams.set("fit", "max");
    image.searchParams.set("fm", "jpg");
    image.searchParams.set("q", "80");
    return image.href;
  } catch { return FALLBACK_IMAGE; }
}
function safeLink(value) {
  try {
    const url = new URL(value);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* relative and malformed links are rendered as plain text */ }
  return null;
}
function categoryLabel(category) {
  return category === "berita" ? "Berita" : category === "laporan" ? "Laporan Umum" : "Artikel";
}
function categoryPath(category) {
  return category === "berita" ? "/berita" : category === "laporan" ? "/laporan" : "/artikel";
}
function normalise(item) {
  const slug = safeSlug(item?.slug), title = safeText(item?.title, 200), publishedAt = isoDate(item?.publishedAt);
  if (!slug || !title || !publishedAt || Date.parse(publishedAt) > Date.now() || !["artikel","berita","laporan"].includes(item.category)) return null;
  return {slug, title, publishedAt, category: item.category, excerpt: safeText(item.excerpt, 350), imageUrl: safeImage(item.imageUrl), alt: safeText(item.alt, 220) || title, caption: safeText(item.caption, 280), content: Array.isArray(item.content) ? item.content.slice(0, 250) : []};
}

export function renderPortableText(blocks) {
  if (!Array.isArray(blocks)) return "";
  let list = null;
  let out = "";
  const close = () => { if (list) out += "</" + list + ">"; list = null; };
  for (const block of blocks.slice(0, 250)) {
    if (block?._type !== "block" || !Array.isArray(block.children)) continue;
    const definitions = new Map((Array.isArray(block.markDefs) ? block.markDefs : []).slice(0, 80)
      .filter(def => def?._type === "link" && typeof def._key === "string").map(def => [def._key, safeLink(def.href)]));
    const content = block.children.slice(0, 100).map(span => {
      if (span?._type !== "span" || typeof span.text !== "string") return "";
      let safe = e(span.text.slice(0, 10000)).replace(/\n/g, "<br>");
      const marks = Array.isArray(span.marks) ? span.marks.slice(0, 15) : [];
      if (marks.includes("strong")) safe = "<strong>" + safe + "</strong>";
      if (marks.includes("em")) safe = "<em>" + safe + "</em>";
      if (marks.includes("code")) safe = "<code>" + safe + "</code>";
      const href = marks.map(mark => definitions.get(mark)).find(Boolean);
      if (href) safe = '<a href="' + e(href) + '" rel="noopener noreferrer">' + safe + "</a>";
      return safe;
    }).join("");
    if (!content) continue;
    const tag = block.listItem === "bullet" ? "ul" : block.listItem === "number" ? "ol" : null;
    if (tag) {
      if (list !== tag) { close(); list = tag; out += "<" + tag + ">"; }
      out += "<li>" + content + "</li>";
      continue;
    }
    close();
    // Preserve the single document H1. Unknown block styles become safe paragraphs.
    const style = block.style === "h1" || block.style === "h2" ? "h2" :
      block.style === "h3" || block.style === "h4" ? "h3" : block.style === "blockquote" ? "blockquote" : "p";
    out += "<" + style + ">" + content + "</" + style + ">";
  }
  close();
  return out;
}
async function sanity(query, params, fetcher) {
  const url = new URL(SANITY_ENDPOINT);
  url.searchParams.set("perspective", "published");
  url.searchParams.set("query", query);
  for (const [key, value] of Object.entries(params || {})) url.searchParams.set("$" + key, JSON.stringify(value));
  // Only ever GET a fixed public CDN origin. Never forward incoming cookies,
  // credentials, user headers or a user-supplied URL, and never follow redirects.
  const result = await fetcher(url.href, { method: "GET", redirect: "error", headers: { accept: "application/json" }, signal: AbortSignal.timeout(7000) });
  if (!result.ok) throw new Error("Editorial feed unavailable");
  const limit = 2 * 1024 * 1024;
  if (Number(result.headers.get("content-length") || 0) > limit) throw new Error("Editorial feed too large");
  const reader = result.body?.getReader();
  if (!reader) throw new Error("Empty editorial response");
  const decoder = new TextDecoder();
  let bytes = 0, payload = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) { await reader.cancel(); throw new Error("Editorial feed too large"); }
      payload += decoder.decode(value, {stream:true});
    }
    payload += decoder.decode();
  } finally { reader.releaseLock(); }
  const data = JSON.parse(payload);
  if (!Object.prototype.hasOwnProperty.call(data, "result")) throw new Error("Invalid editorial feed");
  return data.result;
}
const CSS = `
  :root{color-scheme:light;--ink:#182f38;--muted:#52636a;--brand:#0d5c91;--border:#dbe6e8;--surface:#f5f8f7}
  *{box-sizing:border-box}body{margin:0;background:var(--surface);color:var(--ink);font:16px/1.65 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
  a{color:var(--brand);text-decoration-thickness:.09em;text-underline-offset:.24em}a:hover{color:#073e67}a:focus-visible{outline:3px solid #bf8123;outline-offset:3px;border-radius:3px}
  .skip{position:absolute;top:-100px;left:1rem;z-index:10;background:white;padding:.5rem}.skip:focus{top:.5rem}
  header{background:white;border-bottom:1px solid var(--border)}.wrap{width:min(calc(100% - 32px),1050px);margin-inline:auto}.mast{display:flex;align-items:center;justify-content:space-between;gap:.8rem;padding:1.1rem 0}.brand{display:flex;gap:.65rem;align-items:center;font-size:1.35rem;font-weight:850;text-decoration:none;letter-spacing:-.045em;color:var(--ink)}.brand-mark{display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:var(--brand);color:white;font-family:Georgia,serif;font-style:italic;font-size:1.45rem}.brand small{display:block;font-size:.63rem;letter-spacing:.105em;font-weight:750;color:var(--muted);text-transform:uppercase;line-height:1.1}.main-site{font-size:.82rem;font-weight:650;white-space:nowrap}.nav{display:flex;gap:.4rem;overflow-x:auto;scrollbar-width:thin;padding:.4rem 0 .6rem;white-space:nowrap}.nav a{padding:.5rem .7rem;border-radius:8px;color:var(--muted);font-size:.92rem;font-weight:650;text-decoration:none;flex-shrink:0}.nav a[aria-current=page]{background:#e1eef7;color:#0b4975}
  main{padding-block:1.55rem 3rem;min-height:60vh}.hero{padding:clamp(1.25rem,4vw,2.8rem);background:#e5f0f6;border:1px solid #d5e8f1;border-radius:16px;margin-bottom:1.6rem}.eyebrow{margin:0;color:#15567d;font-size:.75rem;font-weight:850;letter-spacing:.13em;text-transform:uppercase}.hero h1{font-size:clamp(1.65rem,5vw,2.7rem);line-height:1.18;letter-spacing:-.04em;margin:.6rem 0}.hero p{max-width:68ch;margin:.3rem 0;color:#405762}.section-title{margin:0 0 1rem;font-size:1.2rem;letter-spacing:-.02em}.grid{display:grid;grid-template-columns:1fr;gap:1rem}.card{background:white;border:1px solid var(--border);border-radius:14px;overflow:hidden;box-shadow:0 4px 14px #192f3807}.card a{display:block;height:100%;text-decoration:none;color:inherit}.card a:hover h2{color:var(--brand)}.photo{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;display:block;background:#e3ecec}.card-body{padding:1rem}.tag{font-size:.76rem;font-weight:800;letter-spacing:.045em;color:var(--brand);text-transform:uppercase}.card h2{font-size:1.06rem;line-height:1.35;margin:.3rem 0 .45rem;overflow-wrap:anywhere}.card p{font-size:.9rem;color:var(--muted);line-height:1.55;margin:.45rem 0}.date{display:block;font-size:.79rem;color:var(--muted);margin-top:.5rem}.empty{background:white;border:1px solid var(--border);border-radius:12px;padding:1.5rem}.empty h2{font-size:1.1rem;margin:0 0 .25rem}.empty p{margin:.5rem 0;color:var(--muted)}.pager{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-top:1.5rem}.pager a{background:white;padding:.5rem .8rem;border-radius:8px;border:1px solid var(--border)}.pager span{font-size:.86rem;color:var(--muted)}
  .detail{max-width:780px;margin:auto;background:white;border:1px solid var(--border);border-radius:14px;padding:clamp(1rem,4vw,2.4rem);overflow-wrap:anywhere}.crumbs{font-size:.84rem;color:var(--muted);margin-bottom:1rem}.detail h1{font-size:clamp(1.7rem,5vw,2.55rem);line-height:1.2;letter-spacing:-.035em;margin:.6rem 0}.meta{color:var(--muted);font-size:.87rem}.detail figure{margin:1.35rem 0}.detail figure img{border-radius:9px}.detail figcaption{font-size:.8rem;color:var(--muted);text-align:center;margin-top:.35rem}.prose h2{margin-top:1.6rem;font-size:1.35rem;line-height:1.3}.prose h3{font-size:1.13rem;line-height:1.35}.prose blockquote{border-left:3px solid var(--brand);padding:.35rem 1rem;margin-left:0;background:#f0f6f8}.prose li{margin:.38rem 0}.source{border-top:1px solid var(--border);margin-top:2rem;padding-top:1rem;font-size:.88rem;color:var(--muted)}
  footer{border-top:1px solid var(--border);background:white;padding:1.25rem 0 2rem;color:var(--muted);font-size:.85rem}.foot-links{display:flex;flex-wrap:wrap;gap:.9rem;margin:.65rem 0}.foot-links a{font-weight:650}
  @media(min-width:580px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(min-width:940px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
`;
function page({ title, description, canonical, active, body, image = FALLBACK_IMAGE, article = false, noindex = false, previous, next }) {
  const links = NAV.map(([path, label]) => '<a href="' + path + '"' + (active === path ? ' aria-current="page"' : "") + ">" + e(label) + "</a>").join("");
  return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + e(title) + ' | ISLAMI Berita</title><meta name="description" content="' + e(description) + '"><link rel="canonical" href="' + e(canonical) + '">' +
    '<meta name="robots" content="' + (noindex ? "noindex,follow" : "index,follow,max-image-preview:large") + '">' +
    (previous ? '<link rel="prev" href="' + e(previous) + '">' : "") + (next ? '<link rel="next" href="' + e(next) + '">' : "") +
    '<meta property="og:type" content="' + (article ? "article" : "website") + '"><meta property="og:locale" content="id_ID"><meta property="og:site_name" content="ISLAMI Berita"><meta property="og:title" content="' + e(title) + '"><meta property="og:description" content="' + e(description) + '"><meta property="og:url" content="' + e(canonical) + '"><meta property="og:image" content="' + e(image) + '"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="' + MAIN_ORIGIN + '/favicon.ico"><style>' + CSS + '</style></head><body>' +
    '<a class="skip" href="#main">Lewati ke konten</a><header><div class="wrap"><div class="mast"><a class="brand" href="/"><span class="brand-mark" aria-hidden="true">i</span><span>islami.or.id<small>Berita &amp; Artikel</small></span></a><a class="main-site" href="' + MAIN_ORIGIN + '/">Situs utama ↗</a></div><nav class="nav" aria-label="Menu portal">' + links + '</nav></div></header>' +
    '<main id="main" class="wrap">' + body + '</main><footer><div class="wrap"><strong>ISLAMI Berita</strong><p>Informasi, artikel dan laporan publik dari islami.or.id.</p><div class="foot-links"><a href="' + MAIN_ORIGIN + '/tentang-kami">Tentang Kami</a><a href="' + MAIN_ORIGIN + '/kontak">Kontak</a><a href="' + MAIN_ORIGIN + '/kebijakan-privasi">Kebijakan Privasi</a></div><p>© ' + new Date().getFullYear() + ' islami.or.id.</p></div></footer></body></html>';
}
function card(item) {
  return '<article class="card"><a href="/news/' + encodeURIComponent(item.slug) + '"><img class="photo" src="' + e(item.imageUrl) + '" alt="' + e(item.alt) + '" width="640" height="360" loading="lazy"><div class="card-body"><span class="tag">' + e(categoryLabel(item.category)) + '</span><h2>' + e(item.title) + '</h2>' +
    (item.excerpt ? "<p>" + e(item.excerpt) + "</p>" : "") + '<time class="date" datetime="' + e(item.publishedAt) + '">' + e(textDate(item.publishedAt)) + "</time></div></a></article>";
}
function hero(title, description) {
  return '<section class="hero"><p class="eyebrow">Redaksi ISLAMI</p><h1>' + e(title) + "</h1><p>" + e(description) + "</p></section>";
}
function response(body, { method = "GET", status = 200, contentType = "text/html; charset=utf-8", cache = "public, max-age=60, s-maxage=120", extra = {} } = {}) {
  return new Response(method === "HEAD" ? null : body, { status, headers: { ...HEADERS, "Content-Type": contentType, "Cache-Control": cache, ...extra } });
}
function errorPage(status, method) {
  const unavailable = status === 503;
  const title = unavailable ? "Konten sementara tidak tersedia" : "Halaman tidak ditemukan";
  const desc = unavailable ? "Mohon coba lagi beberapa saat. Data editorial tidak dapat dimuat saat ini." : "Halaman ini tidak tersedia di portal berita ISLAMI.";
  return response(page({title,description:desc,canonical:PORTAL_ORIGIN + "/",active:"",noindex:true,body:hero(title,desc) + '<a href="/">Kembali ke beranda</a>'}), {
    status, method, cache:"no-store", extra:{ "X-Robots-Tag":"noindex, nofollow", ...(unavailable ? {"Retry-After":"120"} : {}) }
  });
}

export async function handleRequest(request, fetcher = fetch) {
  const url = new URL(request.url);
  if (url.origin !== PORTAL_ORIGIN || url.username || url.password) {
    return response("Host tidak tersedia", { status: 421, method: request.method, contentType:"text/plain; charset=utf-8",cache:"no-store",extra:{"X-Robots-Tag":"noindex, nofollow"} });
  }
  if (request.method !== "GET" && request.method !== "HEAD") return response("Metode tidak diizinkan", { status:405,method:request.method,contentType:"text/plain; charset=utf-8",cache:"no-store",extra:{"Allow":"GET, HEAD","X-Robots-Tag":"noindex, nofollow"} });
  const method = request.method;
  const path = url.pathname;
  if (path === "/robots.txt") return response("User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /studio/\nSitemap: " + PORTAL_ORIGIN + "/sitemap.xml\n", {method,contentType:"text/plain; charset=utf-8"});
  if (path === "/sitemap.xml") {
    // Detail URLs are already indexed under the canonical www domain. The
    // portal sitemap contains only its unique self-canonical section pages.
    try {
      const counts = await sanity('{"berita":count(*[' + SELECTOR + ' && category->slug.current == "berita"]),"artikel":count(*[' + SELECTOR + ' && category->slug.current == "artikel"]),"laporan":count(*[' + SELECTOR + ' && category->slug.current == "laporan"])}', {}, fetcher);
      if (!counts || ["berita","artikel","laporan"].some(key => typeof counts[key] !== "number")) throw new Error("Invalid editorial counts");
      const xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        NAV.filter(([urlPath]) => urlPath === "/" || counts[urlPath.slice(1)] > 0).map(([urlPath]) => "<url><loc>" + e(PORTAL_ORIGIN + urlPath) + "</loc></url>").join("") + "</urlset>";
      return response(xml,{method,contentType:"application/xml; charset=utf-8"});
    } catch {
      return response("Sitemap sementara tidak tersedia",{method,status:503,cache:"no-store",contentType:"text/plain; charset=utf-8",extra:{"Retry-After":"120"}});
    }
  }
  const section = Object.prototype.hasOwnProperty.call(SECTIONS, path) ? SECTIONS[path] : undefined;
  const detailMatch = /^\/news\/([a-zA-Z0-9][a-zA-Z0-9-]{0,150})$/.exec(path);
  if (path !== "/" && !section && !detailMatch) return errorPage(404, method);
  try {
    if (detailMatch) {
      const raw = await sanity("*[" + SELECTOR + " && slug.current == $slug][0]{" + DETAIL + "}", {slug:detailMatch[1]}, fetcher);
      const item = normalise(raw);
      if (!item || item.slug !== detailMatch[1]) return errorPage(404, method);
      const canonical = MAIN_ORIGIN + "/news/" + encodeURIComponent(item.slug);
      const desc = item.excerpt || "Baca " + item.title + " dari redaksi islami.or.id.";
      const body = '<article class="detail"><div class="crumbs"><a href="/">Beranda</a> / <a href="' + categoryPath(item.category) + '">' + e(categoryLabel(item.category)) + '</a></div><p class="tag">' + e(categoryLabel(item.category)) + '</p><h1>' + e(item.title) + '</h1><p class="meta">Redaksi ISLAMI · <time datetime="' + e(item.publishedAt) + '">' + e(textDate(item.publishedAt)) + '</time></p><figure><img class="photo" src="' + e(item.imageUrl) + '" alt="' + e(item.alt) + '" width="900" height="506">' + (item.caption ? "<figcaption>" + e(item.caption) + "</figcaption>" : "") + '</figure><div class="prose">' + renderPortableText(item.content) + '</div><p class="source">Artikel ini juga tersedia di <a href="' + e(canonical) + '">situs utama islami.or.id</a>.</p></article>';
      return response(page({title:item.title,description:desc,canonical,active:categoryPath(item.category),body,image:item.imageUrl,article:true}),{method});
    }
    const rawPage = url.searchParams.get("page");
    if (url.searchParams.getAll("page").length > 1 || (rawPage !== null && (!/^[1-9][0-9]{0,2}$/.test(rawPage) || Number(rawPage) > MAX_PAGE))) return errorPage(404,method);
    const pageNo = rawPage ? Number(rawPage) : 1;
    const offset = (pageNo - 1) * PAGE_SIZE;
    const filter = section ? " && category->slug.current == $category" : "";
    // Slice bounds are calculated from a numeric page, not interpolated arbitrary input.
    const raw = await sanity("*[" + SELECTOR + filter + "]|order(publishedAt desc,_id asc)[" + offset + "..." + (offset + PAGE_SIZE + 1) + "]{" + SUMMARY + "}", section ? {category: section.category} : {}, fetcher);
    if (!Array.isArray(raw)) throw new Error("Invalid editorial list");
    const items = raw.slice(0,PAGE_SIZE).map(normalise).filter(Boolean).filter(item => !section || item.category === section.category);
    if (!items.length && pageNo > 1) return errorPage(404,method);
    const siteTitle = section?.title || "Berita, artikel & laporan umum ISLAMI";
    const desc = section?.description || "Ikuti kabar terbaru, baca artikel keislaman, dan temukan laporan publik yang diterbitkan redaksi ISLAMI.";
    const pathFor = number => path + (number > 1 ? "?page=" + number : "");
    const canonical = PORTAL_ORIGIN + pathFor(pageNo);
    const previous = pageNo > 1 ? pathFor(pageNo-1) : "";
    const next = raw.length > PAGE_SIZE && pageNo < MAX_PAGE ? pathFor(pageNo+1) : "";
    const emptyText = path === "/laporan" ? "Belum ada laporan umum yang diterbitkan redaksi. Bagian ini hanya memuat laporan yang telah disetujui untuk publikasi umum, bukan data transaksi atau donatur." : "Belum ada konten dalam bagian ini.";
    const listing = items.length ? '<h2 class="section-title">Publikasi terbaru</h2><div class="grid">' + items.map(card).join("") + "</div>" : '<section class="empty"><h2>Belum ada publikasi</h2><p>' + e(emptyText) + '</p><a href="/">Lihat berita dan artikel terbaru</a></section>';
    const pager = previous || next ? '<nav class="pager" aria-label="Halaman publikasi">' + (previous ? '<a href="' + e(previous) + '">← Sebelumnya</a>' : "<span></span>") + "<span>Halaman " + pageNo + "</span>" + (next ? '<a href="' + e(next) + '">Berikutnya →</a>' : "<span></span>") + "</nav>" : "";
    return response(page({title:siteTitle + (pageNo > 1 ? " – Halaman " + pageNo : ""),description:desc,canonical,active:path,noindex:items.length === 0,body:hero(siteTitle,desc) + listing + pager,previous:previous && PORTAL_ORIGIN+previous,next:next && PORTAL_ORIGIN+next}),{method});
  } catch {
    return errorPage(503, method);
  }
}

export default { fetch(request) { return handleRequest(request); } };
