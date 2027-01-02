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
const DETAIL = String.raw`${SUMMARY},"editorialExcerpt":excerpt,content[]{_type,_key,style,listItem,level,children[]{_type,text,marks},markDefs[]{_type,_key,href}}`;
const FALLBACK_IMAGE = MAIN_ORIGIN + "/opengraph-image.jpg";
// Existing, official owner-supplied logo. The main site's optimizer delivers
// the same unmodified artwork in a small 640px WebP on supporting browsers.
const OFFICIAL_LOGO = MAIN_ORIGIN + "/images/logo-islami.png";
const PUBLICATION_ICON = MAIN_ORIGIN + "/images/icon-192x192.png";
const OPTIMIZED_LOGO = MAIN_ORIGIN + "/_next/image?url=%2Fimages%2Flogo-islami.png&w=640&q=75";
const NAV = [["/", "Beranda"], ["/berita", "Berita"], ["/artikel", "Artikel"], ["/laporan", "Laporan Umum"]];
const HEADERS = {
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src https://cdn.sanity.io https://www.islami.or.id; script-src 'none'; font-src 'none'; connect-src 'none'; form-action 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; upgrade-insecure-requests",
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
function publicationDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const time = date.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"Asia/Jakarta"}).replace(".",":");
  return textDate(value) + ", " + time + " WIB";
}
function relativeDate(value) {
  const age = Date.now() - Date.parse(value);
  if (!Number.isFinite(age) || age < 0) return textDate(value);
  const minutes = Math.floor(age / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (minutes < 1) return "Baru saja";
  if (hours < 1) return minutes + " menit lalu";
  if (days < 1) return hours + " jam lalu";
  if (days < 7) return days + " hari lalu";
  return textDate(value);
}
function dateMarkup(value) {
  return '<time class="date" datetime="' + e(value) + '" title="' + e(textDate(value)) + '">' + e(relativeDate(value)) + "</time>";
}
function isoDate(value) {
  if (typeof value !== "string") return "";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : "";
}
function safeImage(value, width = 900, format = "jpg") {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.origin !== "https://cdn.sanity.io" || url.username || url.password ||
        !/^\/images\/xqggeww8\/production\/[a-z0-9-]+\.(?:jpg|jpeg|png|webp|gif|avif)$/i.test(url.pathname)) return FALLBACK_IMAGE;
    // Strip any editor-supplied query string; only set known image CDN options.
    const image = new URL(url.origin + url.pathname);
    image.searchParams.set("w", String(width));
    image.searchParams.set("fit", "max");
    // Metadata and full-size share/enlarge URLs remain deterministic JPEGs;
    // in-page renditions can negotiate newer formats with the browser.
    if (format === "auto") image.searchParams.set("auto", "format");
    else image.searchParams.set("fm", "jpg");
    image.searchParams.set("q", "80");
    return image.href;
  } catch { return FALLBACK_IMAGE; }
}
// Responsive presentation only: keep the existing validated JPEG src as
// the fallback for non-srcset clients and preserve the original photo in OG.
const PORTAL_LEAD_SIZES = "(min-width: 1132px) 740px, (min-width: 800px) 66vw, calc(100vw - 32px)";
const PORTAL_CARD_SIZES = "(min-width: 1132px) 263px, (min-width: 1000px) 25vw, (min-width: 800px) 33vw, (min-width: 560px) 50vw, calc(100vw - 32px)";
function responsivePhoto(value, width, widths, sizes) {
  const fallback = safeImage(value,width);
  const src = 'src="' + e(fallback) + '"';
  if (fallback === FALLBACK_IMAGE) return src;
  const match = /-([1-9]\d*)x[1-9]\d*\.(?:jpg|jpeg|png|webp|avif)$/i.exec(new URL(fallback).pathname);
  if (!match) return src;
  const originalWidth = Number(match[1]);
  if (!Number.isSafeInteger(originalWidth)) return src;
  const candidates = [...new Set(widths.map(w=>Math.min(w,originalWidth)))];
  return src + ' srcset="' + e(candidates.map(w=>safeImage(value,w,"auto") + " " + w + "w").join(", ")) + '" sizes="' + e(sizes) + '"';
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
  return {slug, title, publishedAt, category: item.category, excerpt: safeText(item.excerpt, 350), excerptTruncated: typeof item.excerpt === "string" && item.excerpt.trim().length > 350, matchingExcerpt: safeText(item.matchingExcerpt,20000), matchingExcerptTruncated: typeof item.matchingExcerpt === "string" && item.matchingExcerpt.trim().length > 20000, editorialExcerpt: safeText(item.editorialExcerpt, 350), editorialExcerptTruncated: typeof item.editorialExcerpt === "string" && item.editorialExcerpt.trim().length > 350, imageUrl: safeImage(item.imageUrl), alt: safeText(item.alt, 220) || title, caption: safeText(item.caption, 280), content: Array.isArray(item.content) ? item.content.slice(0, 250) : []};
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
  :root{color-scheme:light;--ink:#414141;--muted:#6b6b6b;--brand:#0d5c91;--link:#0d5c91;--gold:#95611a;--border:#e5e5e5;--surface:#fff}
  *{box-sizing:border-box}body{margin:0;background:var(--surface);color:var(--ink);font:16px/1.55 Arial,Helvetica,system-ui,sans-serif}
  a{color:var(--link);text-decoration-thickness:.09em;text-underline-offset:.24em}a:hover{color:#074675}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid var(--gold);outline-offset:3px;border-radius:4px}
  .skip{position:absolute;top:-100px;left:1rem;z-index:10;background:white;padding:.5rem}.skip:focus{top:.5rem}
  .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
  header{background:#fff;border-bottom:1px solid var(--border)}.wrap{width:min(calc(100% - 32px),1100px);margin-inline:auto}
  .mast{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:.85rem;padding:1rem 0}
  .brand{display:flex;align-items:center;min-width:0;width:max-content;max-width:100%;text-decoration:none}.brand picture{display:block;width:min(100%,190px)}.brand img{width:100%;height:auto;display:block;aspect-ratio:3780/940;object-fit:contain;background:#fff}
  .main-site{grid-column:2;grid-row:1;font-size:.82rem;font-weight:650;white-space:nowrap;background:#24323a;color:#fff;padding:.55rem .75rem;border-radius:9px;text-decoration:none}.main-site:hover{background:var(--brand);color:#fff}
  .search{grid-column:1/-1;display:flex;min-width:0;align-items:center;gap:.5rem}.search input{width:100%;min-width:0;padding:.64rem .95rem;min-height:42px;border:1px solid #d4d4d4;border-radius:999px;background:#fafafa;color:var(--ink);font:inherit;font-size:.9rem}.search input::placeholder{color:var(--muted)}.search button{background:var(--brand);color:#fff;font-size:.82rem;font-weight:750;border:0;border-radius:999px;padding:.7rem 1.1rem;min-height:42px;cursor:pointer;white-space:nowrap}.search button:hover{background:#084673}
  .nav-shell{border-top:1px solid #f1f1f1}.nav{display:flex;gap:1.45rem;overflow-x:auto;scrollbar-width:thin;white-space:nowrap}.nav a{position:relative;display:flex;align-items:center;min-height:44px;color:#555;font-size:.87rem;font-weight:700;text-transform:uppercase;text-decoration:none;flex-shrink:0;border-bottom:3px solid transparent;padding:.6rem 0 .42rem}.nav a[aria-current=page]{color:var(--brand);border-bottom-color:var(--brand)}
  .topics-shell{background:#f7f7f7;border-top:1px solid #eee}.topics{display:flex;align-items:center;gap:.55rem;overflow-x:auto;scrollbar-width:thin;white-space:nowrap;padding:.65rem 0}.topics span{font-size:.78rem;color:#555;font-weight:700;flex-shrink:0}.topics a{display:inline-flex;align-items:center;background:#fff;border:1px solid #ddd;border-radius:999px;padding:.33rem .74rem;text-decoration:none;color:#555;font-size:.81rem;flex-shrink:0}.topics a:hover{color:var(--brand);border-color:var(--brand)}
  main{padding-block:1.25rem 3rem;min-height:60vh}.hero{padding:.2rem 0 1rem;border-bottom:1px solid var(--border);margin-bottom:1.3rem}.eyebrow{margin:0;color:var(--gold);font-size:.72rem;font-weight:800;letter-spacing:.07em;text-transform:uppercase}.hero h1{font-size:clamp(1.45rem,3.3vw,2.05rem);line-height:1.25;letter-spacing:-.018em;font-weight:700;margin:.35rem 0}.hero p{max-width:72ch;margin:.2rem 0;color:var(--muted);font-size:.96rem}
  .spotlight{display:grid;grid-template-columns:1fr;gap:1.3rem;margin:0 0 1.8rem;padding-bottom:1.5rem;border-bottom:1px solid var(--border)}.lead{min-width:0}.lead a{display:block;color:var(--ink);text-decoration:none}.lead a:hover h2{color:var(--brand)}.lead .lead-photo{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;display:block;background:#eee;border-radius:8px}.lead .lead-copy{padding:.65rem 0 0}.lead h2{margin:.3rem 0;font-size:clamp(1.4rem,3.5vw,2rem);line-height:1.26;font-weight:700;letter-spacing:-.018em;overflow-wrap:anywhere}.lead p{margin:.4rem 0;color:var(--muted);font-size:.96rem;line-height:1.55}.lead .lead-label{font-size:.74rem;font-weight:750;color:var(--brand);text-transform:uppercase}
  .side-list{min-width:0}.side-list h2{font-size:.95rem;font-weight:750;color:#555;text-transform:uppercase;margin:0 0 .25rem;padding:0 0 .55rem;border-bottom:2px solid var(--brand)}.side-list ul{margin:0;padding:0;list-style:none}.side-list li{border-bottom:1px solid var(--border)}.side-list a{display:grid;grid-template-columns:28px minmax(0,1fr);gap:.6rem;padding:.75rem 0;text-decoration:none;color:var(--ink)}.side-list a:hover .side-title{color:var(--brand)}.side-index{color:#a67a37;font-size:1.6rem;line-height:1;font-weight:750}.side-title{display:block;font-size:1rem;font-weight:650;line-height:1.35;margin:.15rem 0 .25rem;overflow-wrap:anywhere}
  .section-title{margin:0 0 1.15rem;font-size:1.22rem;font-weight:750;letter-spacing:-.01em;border-left:4px solid var(--brand);padding-left:.65rem;line-height:1.25}
  .grid{display:grid;grid-template-columns:minmax(0,1fr);column-gap:1.05rem;row-gap:1.55rem}.card{min-width:0;background:#fff;border:0;box-shadow:none;overflow:visible}.card a{display:block;height:100%;text-decoration:none;color:inherit}.card a:hover h3{color:var(--brand)}.photo{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;display:block;background:#eee;border-radius:8px}.card-body{padding:.6rem 0 0}.tag{font-size:.72rem;font-weight:750;letter-spacing:.035em;color:var(--brand);text-transform:uppercase}.card h3{font-size:1.18rem;line-height:1.34;font-weight:650;margin:.32rem 0 .4rem;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.date{display:inline-block;font-size:.79rem;color:var(--muted);line-height:1.4}.card .date{display:block}.empty{background:#fafafa;border:1px solid var(--border);border-radius:8px;padding:1.5rem}.empty h2{font-size:1.1rem;margin:0 0 .25rem}.empty p{margin:.5rem 0;color:var(--muted)}.pager{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-top:1.5rem}.pager a{background:white;padding:.5rem .8rem;border-radius:8px;border:1px solid var(--border)}.pager span{font-size:.86rem;color:var(--muted)}
  .search-results{width:min(100%,700px);min-width:0;overflow-wrap:anywhere}.search-results h1{font-size:1.12rem;font-weight:500;color:#444;line-height:1.4;margin:.25rem 0 .35rem}.search-result-count{font-size:.84rem;color:#6b6b6b;margin:0 0 1.6rem}.search-result-list{list-style:none;padding:0;margin:0}.search-result{margin:0 0 1.6rem;padding:0;border:0;background:transparent;min-width:0}.search-result-link{display:block;text-decoration:none;color:#174f90}.search-result-link:hover .search-result-title{text-decoration:underline}.search-result-source{display:flex;align-items:center;gap:.55rem;min-width:0}.search-result-icon{width:28px;height:28px;object-fit:contain;border:1px solid #e4e4e4;border-radius:50%;padding:3px;background:#fff;flex:none}.search-result-address{display:block;min-width:0;font-size:.75rem;line-height:1.35;color:#666;overflow-wrap:anywhere}.search-result-site{display:block;color:#333;font-size:.87rem;font-weight:500}.search-result-title{font-size:1.17rem;font-weight:500;color:#174f90;line-height:1.35;margin:.45rem 0 .25rem}.search-result-link:visited .search-result-title{color:#65418c}.search-result-snippet{color:#4d5156;font-size:.9rem;line-height:1.65;margin:.2rem 0}.search-result-date{color:#6b6b6b;font-size:.83rem}.search-results-empty{padding:1rem 0 3rem;color:#4d5156;font-size:.95rem}.search-results-empty p{margin:.35rem 0 1rem}.search-results-empty ul{padding-left:1.2rem;margin:.5rem 0 1.1rem}.search-pagination{justify-content:flex-start;flex-wrap:wrap;margin:2rem 0 0}.search-pagination a{min-height:40px;display:inline-flex;align-items:center;color:var(--brand);font-size:.86rem;text-decoration:none}.search-pagination a:hover{text-decoration:underline}
  @media(min-width:800px){.search-results{margin-left:0}.search-result-title{font-size:1.28rem}.search-result{margin-bottom:1.85rem}.search-result-snippet{font-size:.93rem}}
  .article-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:2rem;align-items:start;padding-top:.15rem}.detail{min-width:0;max-width:780px;background:#fff;overflow-wrap:anywhere}.article-grid.single .detail{width:min(100%,780px);margin-inline:auto}.crumbs{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;font-size:.83rem;color:var(--muted);margin:0 0 1rem}.crumbs a{color:var(--muted);text-decoration:none}.crumbs a:hover{color:var(--brand)}.crumb-divider{color:#98703e}
  .article-heading{margin:0 0 1.5rem}.detail h1{font-size:clamp(1.75rem,3.7vw,2.35rem);line-height:1.22;font-weight:750;letter-spacing:-.025em;margin:.35rem 0 .75rem;color:#343434}.article-dek{font-size:clamp(.98rem,2vw,1.04rem);font-weight:400;line-height:1.55;color:#636363;margin:0 0 1.1rem}.dek-label{font-size:.78rem;font-weight:700;color:#666;text-transform:uppercase;letter-spacing:.025em}
  .article-context{display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;gap:1rem;padding:.85rem 0 .9rem;border-bottom:1px solid var(--border);border-top:1px solid var(--border)}.article-meta{display:flex;align-items:center;gap:.6rem;line-height:1.45;color:#555;min-width:0}.publication-mark{display:block;width:35px;height:35px;object-fit:cover;border-radius:50%;background:#f1f5f7;flex-shrink:0}.publication-name{font-weight:700;color:#424242;font-size:.87rem;margin:0}.article-date{display:block;color:#676767;font-size:.78rem}
  .article-share{display:flex;align-items:center;flex-wrap:wrap;gap:.38rem;min-width:0}.share-label{font-size:.79rem;color:#666;font-weight:700;margin-right:.2rem}.share-link,.share-copy summary{display:inline-flex;align-items:center;justify-content:center;min-height:36px;padding:.42rem .66rem;border:1px solid #cfcfcf;border-radius:999px;color:#444;background:#fff;font-size:.76rem;font-weight:650;text-decoration:none;cursor:pointer;white-space:nowrap;line-height:1.2}.share-link:hover,.share-copy summary:hover{border-color:var(--brand);color:var(--brand)}.share-copy{position:relative}.share-copy summary{list-style:none}.share-copy summary::-webkit-details-marker{display:none}.share-copy[open]{flex-basis:100%;min-width:0}.copy-box{margin-top:.4rem;padding:.65rem;border:1px solid var(--border);border-radius:6px;background:#fafafa;font-size:.78rem;color:var(--muted);width:min(100%,355px)}.copy-box p{margin:0 0 .3rem}.copy-box input{display:block;width:100%;min-width:0;font:inherit;color:#444;padding:.45rem;border:1px solid #c8c8c8;border-radius:4px;background:#fff}
  .detail figure{margin:1.3rem 0 1.55rem;position:relative}.detail figure .photo{border-radius:8px;aspect-ratio:auto;object-fit:contain;height:auto;width:100%}.detail figure a.figure-link{display:block;position:relative;color:#fff;text-decoration:none}.figure-open{position:absolute;bottom:10px;right:10px;background:#000b;color:#fff;font-size:.77rem;font-weight:650;padding:.35rem .55rem;border-radius:4px}.detail figcaption{font-size:.82rem;color:#666;line-height:1.5;background:#f6f6f6;padding:.58rem .72rem;margin:0;border-radius:0 0 6px 6px}
  .prose{color:#4a4a4a;font-size:clamp(1rem,2vw,1.12rem);line-height:1.83;overflow-wrap:anywhere}.prose p{margin:0 0 1.15rem}.prose h2{margin:1.65rem 0 .65rem;font-size:1.32rem;line-height:1.38;color:#404040;letter-spacing:-.01em}.prose h3{margin:1.35rem 0 .5rem;font-size:1.14rem;line-height:1.4;color:#404040}.prose blockquote{border-left:3px solid var(--brand);padding:.5rem 1rem;margin:1.1rem 0;background:#f5f5f5}.prose ul,.prose ol{margin:.3rem 0 1.15rem;padding-left:1.45rem}.prose li{margin:.4rem 0}.prose a{color:var(--brand);font-weight:500}.source{border-top:1px solid var(--border);margin-top:2rem;padding-top:1rem;font-size:.86rem;color:var(--muted)}
  .article-related{border-block:1px solid var(--border);padding:1rem 0;margin-top:1.4rem}.article-related h2{font-size:1.03rem;color:#444;margin:0 0 .65rem;font-weight:720;border-left:3px solid var(--brand);padding-left:.55rem}.article-related ul{margin:0;padding-left:1.2rem}.article-related li{padding:.3rem 0;line-height:1.45;font-size:.96rem}
  .article-sidebar{min-width:0;display:grid;gap:1.1rem;padding-top:.25rem}
  .sidebar-section{min-width:0;background:#fff;border:1px solid #e2e8ed;border-radius:16px;box-shadow:0 4px 20px rgba(26,48,64,.055);overflow:hidden}
  .sidebar-header{display:flex;align-items:center;gap:.7rem;padding:1rem 1.05rem .9rem;border-bottom:1px solid #edf0f2;background:linear-gradient(120deg,#f1f7fb,#fff 80%)}
  .sidebar-icon{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;flex:none;background:#e1edf6;color:#0d5c91;font-size:1.2rem;font-weight:700;line-height:1}
  .sidebar-section.latest .sidebar-header{background:linear-gradient(120deg,#f8f5ef,#fff 80%)}.sidebar-section.latest .sidebar-icon{background:#f0e6d7;color:#795321}
  .sidebar-header-copy{min-width:0}.sidebar-kicker{display:block;color:#69747e;font-size:.65rem;letter-spacing:.095em;font-weight:750;text-transform:uppercase;line-height:1.4;margin-bottom:.15rem}
  .sidebar-title{font-size:1.08rem;line-height:1.25;color:#35434d;font-weight:750;margin:0;letter-spacing:-.015em}
  .sidebar-list{margin:0;padding:.3rem 1rem;list-style:none}.sidebar-list li{min-width:0;border-bottom:1px solid #edf0f2}.sidebar-list li:last-child{border-bottom:0}
  .sidebar-list a{display:grid;grid-template-columns:94px minmax(0,1fr);gap:.8rem;padding:.8rem 0;color:#414141;text-decoration:none;align-items:start;border-radius:8px}
  .sidebar-media{position:relative;display:block;min-width:0;overflow:hidden;border-radius:9px;background:#e9edf0;aspect-ratio:4/3}
  .sidebar-thumb{display:block;width:100%;height:100%;object-fit:cover}
  .sidebar-copy{min-width:0;display:block}.sidebar-copy .tag{display:inline-block;font-size:.65rem;line-height:1.2;letter-spacing:.045em;padding:.23rem .43rem;border-radius:4px;background:#eff5f9;color:#0d5c91}
  .sidebar-headline{font-size:.96rem;line-height:1.38;font-weight:650;display:block;margin:.32rem 0 .4rem;overflow-wrap:anywhere;color:#414141}
  .sidebar-list .date{display:block;font-size:.76rem;color:#6b6b6b}.sidebar-list a:hover .sidebar-headline{color:var(--brand);text-decoration:underline;text-underline-offset:.17em}
  .sidebar-index{position:absolute;bottom:5px;left:5px;min-width:23px;height:23px;display:grid;place-items:center;background:#24323a;color:#fff;border-radius:5px;font-size:.7rem;font-weight:700;line-height:1}
  .sidebar-feature a{grid-template-columns:minmax(0,1fr);gap:.65rem}.sidebar-feature .sidebar-media{aspect-ratio:16/9}.sidebar-feature .sidebar-headline{font-size:1.08rem;line-height:1.35;letter-spacing:-.012em}
  .sidebar-footer{padding:.2rem 1rem 1rem}.sidebar-more{display:flex;align-items:center;justify-content:space-between;gap:.55rem;background:#f2f7fa;border:1px solid #deebf4;color:#0d5c91;padding:.65rem .8rem;border-radius:9px;min-height:42px;text-decoration:none;font-size:.83rem;line-height:1.3;font-weight:700}.sidebar-more:hover{background:#e4eff7;border-color:#bdd5e6;color:#074675}.sidebar-more span:last-child{font-size:1.15rem;line-height:1}
  @media(max-width:360px){.sidebar-list a{grid-template-columns:78px minmax(0,1fr);gap:.65rem}.sidebar-feature a{grid-template-columns:minmax(0,1fr)}.sidebar-list,.sidebar-footer{padding-left:.85rem;padding-right:.85rem}}
  @media(min-width:800px){.article-grid:not(.single){grid-template-columns:minmax(0,2.15fr) minmax(250px,1fr);gap:2rem}.article-sidebar{padding-top:0}.sidebar-list a{grid-template-columns:82px minmax(0,1fr);gap:.65rem}.sidebar-feature a{grid-template-columns:minmax(0,1fr)}}
  /* Sticky desktop sidebar uses the normal page scroll, with no nested scrollbar. */
  @media(min-width:800px) and (min-height:420px){.article-sidebar{position:sticky;top:1rem;align-self:start}}
  .site-footer{border-top:1px solid #e2e2e3;background:#f1f1f2;color:#606060;padding:2.05rem 0 2.3rem;font-size:.86rem;line-height:1.45}.site-footer a{color:#606060;text-decoration:none}.site-footer a:hover{color:var(--brand);text-decoration:underline}.footer-identity{display:flex;align-items:flex-start;flex-direction:column;gap:.45rem;margin-bottom:1.15rem}.footer-logo{width:min(100%,220px);display:block}.footer-logo picture,.footer-logo img{display:block;width:100%;height:auto}.footer-logo img{aspect-ratio:3780/940;object-fit:contain;background:transparent}.footer-note{font-size:.82rem;color:#666;margin:0;max-width:48ch}.footer-legal{display:flex;align-items:center;flex-wrap:wrap;gap:.12rem 1.4rem;padding:0 0 1rem;border-bottom:1px solid #d5d6d7}.footer-legal a{display:inline-flex;align-items:center;min-height:34px;font-size:.85rem;font-weight:500;overflow-wrap:anywhere}
  .footer-directory{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:1.1rem;row-gap:1.45rem;padding:1.55rem 0 1.45rem}.footer-section{min-width:0}.footer-heading{font-weight:700;color:#494949;font-size:.89rem;margin:0 0 .35rem}.footer-links{display:grid;grid-template-columns:minmax(0,1fr);list-style:none;margin:0;padding:0;gap:.1rem .8rem}.footer-links a{display:flex;align-items:center;min-height:31px;font-size:.85rem;overflow-wrap:anywhere}.footer-contact{grid-column:1/-1}.footer-contact p{font-size:.84rem;margin:.25rem 0 .55rem;max-width:40ch}.footer-contact-link{display:inline-flex;align-items:center;gap:.43rem;min-height:38px;padding:.4rem .82rem;border:1px solid #c5c7c9;border-radius:5px;color:#4a4a4a!important;font-weight:650;background:#f9f9f9}.footer-contact-link:hover{border-color:var(--brand);color:var(--brand)!important;text-decoration:none!important}.footer-contact-icon{display:flex;align-items:center;justify-content:center;width:1.25rem;height:1.25rem;font-size:.98rem}
  .footer-copyright{font-size:.79rem;line-height:1.5;color:#666;margin:0}.footer-copyright strong{font-weight:650;color:#525252}
  @media(min-width:650px){.footer-identity{margin-bottom:1.3rem}.footer-legal{gap:.15rem 1.65rem;padding-bottom:1.05rem}.footer-directory{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr) minmax(0,1.1fr);gap:2rem;padding:1.75rem 0 1.7rem}.footer-contact{grid-column:auto}.footer-directory .footer-section:first-child .footer-links{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(min-width:560px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(min-width:800px){.mast{grid-template-columns:210px minmax(0,1fr) auto;gap:1.5rem;padding:1.3rem 0}.brand picture{width:210px}.search{grid-column:2;grid-row:1}.main-site{grid-column:3}.spotlight{grid-template-columns:minmax(0,2.2fr) minmax(240px,1fr);gap:1.6rem}.nav{gap:1.9rem}.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(min-width:1000px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
`;
// Stable, genuine public destinations; not a fabricated media or social network.
const FOOTER_LEGAL = [
  ["/kontak","Kontak"], ["/tentang-kami","Tentang Kami"],
  ["/kebijakan-privasi","Kebijakan Privasi"], ["/syarat-ketentuan","Syarat & Ketentuan"],
  ["/bantuan","Bantuan"], ["/faq","FAQ"], ["/peta-situs","Peta Situs"],
];
const FOOTER_SERVICES = [
  ["/","Situs utama"], ["/program","Program ISLAMI"], ["/kalkulator","Kalkulator Zakat"],
];
function footerMarkup() {
  const links = (items, origin = "") => items.map(([path,label]) =>
    '<li><a href="' + e(origin + path) + '">' + e(label) + '</a></li>').join("");
  const legal = FOOTER_LEGAL.map(([path,label]) =>
    '<a href="' + e(MAIN_ORIGIN + path) + '">' + e(label) + '</a>').join("");
  const year = new Intl.DateTimeFormat("id-ID",{year:"numeric",timeZone:"Asia/Jakarta"}).format(new Date());
  return '<footer class="site-footer"><div class="wrap"><div class="footer-identity"><a class="footer-logo" href="/" aria-label="ISLAMI Berita – Beranda"><picture><source type="image/webp" srcset="' + e(OPTIMIZED_LOGO) + '"><img src="' + e(OFFICIAL_LOGO) + '" alt="islami.or.id" width="3780" height="940" loading="lazy" decoding="async"></picture></a><p class="footer-note">Portal berita, artikel keislaman, dan laporan umum ISLAMI.</p></div>' +
    '<nav class="footer-legal" aria-label="Informasi dan kebijakan ISLAMI">' + legal + '</nav>' +
    '<div class="footer-directory"><nav class="footer-section" aria-label="Jelajahi portal berita"><p class="footer-heading">Portal Berita</p><ul class="footer-links">' + links(NAV) + '</ul></nav>' +
    '<nav class="footer-section" aria-label="Layanan situs utama ISLAMI"><p class="footer-heading">Layanan ISLAMI</p><ul class="footer-links">' + links(FOOTER_SERVICES, MAIN_ORIGIN) + '</ul></nav>' +
    '<section class="footer-section footer-contact" aria-label="Hubungi ISLAMI"><p class="footer-heading">Hubungi Kami</p><p>Untuk pertanyaan atau saran, kunjungi halaman kontak resmi ISLAMI.</p><a class="footer-contact-link" href="' + MAIN_ORIGIN + '/kontak"><span class="footer-contact-icon" aria-hidden="true">✉</span> Kontak resmi</a></section></div>' +
    '<p class="footer-copyright">Hak cipta © ' + e(year) + ' <strong>islami.or.id</strong></p></div></footer>';
}
function page({ title, description, canonical, active, body, image = FALLBACK_IMAGE, article = false, noindex = false, previous, next, search = "", structuredData }) {
  const links = NAV.map(([path, label]) => '<a href="' + path + '"' + (active === path ? ' aria-current="page"' : "") + ">" + e(label) + "</a>").join("");
  return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + e(title) + ' | ISLAMI Berita</title><meta name="description" content="' + e(description) + '"><link rel="canonical" href="' + e(canonical) + '">' +
    '<meta name="robots" content="' + (noindex ? "noindex,follow" : "index,follow,max-image-preview:large") + '">' +
    (previous ? '<link rel="prev" href="' + e(previous) + '">' : "") + (next ? '<link rel="next" href="' + e(next) + '">' : "") +
    (body.includes('src="https://cdn.sanity.io/') ? '<link rel="preconnect" href="https://cdn.sanity.io">' : '') +
    '<meta property="og:type" content="' + (article ? "article" : "website") + '"><meta property="og:locale" content="id_ID"><meta property="og:site_name" content="ISLAMI Berita"><meta property="og:title" content="' + e(title) + '"><meta property="og:description" content="' + e(description) + '"><meta property="og:url" content="' + e(canonical) + '"><meta property="og:image" content="' + e(image) + '"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="' + MAIN_ORIGIN + '/favicon.ico"><style>' + CSS + '</style>' + (structuredData ? '<script type="application/ld+json">' + JSON.stringify(structuredData).replace(/</g,"\\u003c") + '</script>' : '') + '</head><body>' +
    '<a class="skip" href="#main">Lewati ke konten</a><header><div class="wrap"><div class="mast"><a class="brand" href="/" aria-label="ISLAMI Berita – Beranda"><picture><source type="image/webp" srcset="' + e(OPTIMIZED_LOGO) + '"><img src="' + e(OFFICIAL_LOGO) + '" alt="islami.or.id" width="3780" height="940" fetchpriority="high"></picture></a><form class="search" action="/cari" method="get" role="search"><label class="sr-only" for="search-query">Cari berita dan artikel</label><input type="search" id="search-query" name="q" maxlength="80" required placeholder="Berita apa yang ingin Anda baca?" value="' + e(search) + '"><button type="submit">CARI</button></form><a class="main-site" href="' + MAIN_ORIGIN + '/">Situs utama ↗</a></div></div><div class="nav-shell"><nav class="wrap nav" aria-label="Menu portal">' + links + '</nav></div><div class="topics-shell"><nav class="wrap topics" aria-label="Jelajahi publikasi"><span>Jelajahi:</span><a href="/berita">Kabar ISLAMI</a><a href="/artikel">Artikel Islami</a><a href="/laporan">Laporan Publik</a></nav></div></header>' +
    '<main id="main" class="wrap">' + body + '</main>' + footerMarkup() + '</body></html>';
}
function card(item) {
  return '<article class="card"><a href="/news/' + encodeURIComponent(item.slug) + '"><img class="photo" ' + responsivePhoto(item.imageUrl,640,[320,480,640],PORTAL_CARD_SIZES) + ' alt="' + e(item.alt) + '" width="640" height="360" loading="lazy"><div class="card-body"><span class="tag">' + e(categoryLabel(item.category)) + '</span><h3>' + e(item.title) + '</h3>' + dateMarkup(item.publishedAt) + "</div></a></article>";
}
// Search uses a separate text-only results template, not editorial image cards.
function highlightSearchText(value, queryText) {
  const terms = [...new Set(queryText.match(/[\p{L}\p{N}]+/gu) || [])].sort((a,b) => b.length-a.length);
  if (!terms.length) return e(value);
  // Extracted terms contain only Unicode letters and numbers, never regex syntax.
  const pattern = new RegExp("(" + terms.join("|") + ")", "giu");
  return value.split(pattern).map((part,i) => i % 2 ? "<strong>" + e(part) + "</strong>" : e(part)).join("");
}
function searchExcerpt(item, queryText) {
  const terms = [...new Set(queryText.match(/[\p{L}\p{N}]+/gu) || [])].sort((a,b) => b.length-a.length);
  const pattern = terms.length ? new RegExp(terms.join("|"), "iu") : null;
  let value = item.excerpt;
  let truncated = item.excerptTruncated;
  if (pattern && !pattern.test(value) && pattern.test(item.matchingExcerpt)) {
    value = item.matchingExcerpt;
    truncated = item.matchingExcerptTruncated;
  }
  const match = pattern?.exec(value);
  let start = match && match.index >= 180 ? Math.max(0,match.index - 80) : 0;
  if (start && /\s/.test(value.slice(start,match.index))) start += value.slice(start,match.index).search(/\s/) + 1;
  const end = start + 245;
  let snippet = value.slice(start,end);
  if (end < value.length && /\s/.test(snippet.slice(Math.max(0,(match?.index ?? 0)-start + (match?.[0]?.length ?? 0))))) snippet = snippet.replace(/\s+\S*$/, "");
  return (start ? "…" : "") + snippet + (end < value.length || truncated ? "…" : "");
}
function searchResult(item, queryText) {
  const address = "berita.islami.or.id › news › " + item.slug;
  const excerpt = searchExcerpt(item,queryText);
  return '<li class="search-result"><article><a class="search-result-link" href="/news/' + e(item.slug) + '"><span class="search-result-source"><img class="search-result-icon" src="' + e(PUBLICATION_ICON) + '" alt="" width="28" height="28" loading="lazy"><span class="search-result-address"><span class="search-result-site">ISLAMI Berita</span>' + e(address) + '</span></span><h2 class="search-result-title">' + e(item.title) + '</h2></a><p class="search-result-snippet"><time class="search-result-date" datetime="' + e(item.publishedAt) + '">' + e(textDate(item.publishedAt)) + '</time> · ' + e(categoryLabel(item.category)) + (excerpt ? ' — ' + highlightSearchText(excerpt,queryText) : '') + '</p></article></li>';
}
function searchBody(queryText, items, pageNo, previous, next) {
  const heading = queryText ? 'Hasil pencarian untuk “' + e(queryText) + '”' : 'Cari publikasi ISLAMI';
  const count = items.length ? '<p class="search-result-count">' + items.length + ' hasil pada halaman ' + pageNo + (next ? ' · Masih ada hasil lainnya' : '') + '</p>' : "";
  const listing = items.length ? '<ol class="search-result-list" aria-label="Hasil yang ditemukan">' + items.map(item => searchResult(item,queryText)).join("") + '</ol>' : '<div class="search-results-empty"><p>' + (queryText ? 'Tidak ditemukan publikasi yang sesuai.' : 'Masukkan kata kunci di kotak pencarian.') + '</p><ul><li>Periksa kembali ejaan kata kunci.</li><li>Coba kata kunci yang lebih umum atau lebih pendek.</li></ul><a href="/">Jelajahi berita dan artikel terbaru</a></div>';
  const pager = previous || next ? '<nav class="pager search-pagination" aria-label="Halaman hasil pencarian">' + (previous ? '<a href="' + e(previous) + '" rel="prev">← Sebelumnya</a>' : "") + '<span>Halaman ' + pageNo + '</span>' + (next ? '<a href="' + e(next) + '" rel="next">Berikutnya →</a>' : "") + '</nav>' : "";
  return '<section class="search-results"><h1>' + heading + '</h1>' + count + listing + pager + '</section>';
}
function spotlight(items) {
  if (!items.length) return "";
  const lead = items[0];
  const side = items.slice(1,5);
  const leadHtml = '<article class="lead"><a href="/news/' + encodeURIComponent(lead.slug) + '"><img class="lead-photo" ' + responsivePhoto(lead.imageUrl,900,[480,640,900],PORTAL_LEAD_SIZES) + ' alt="' + e(lead.alt) + '" width="900" height="506" fetchpriority="high"><div class="lead-copy"><span class="lead-label">' + e(categoryLabel(lead.category)) + ' · Sorotan terbaru</span><h2>' + e(lead.title) + '</h2>' + (lead.excerpt ? "<p>" + e(lead.excerpt) + "</p>" : "") + dateMarkup(lead.publishedAt) + '</div></a></article>';
  if (!side.length) return '<section class="spotlight" aria-label="Sorotan terbaru">' + leadHtml + '</section>';
  const other = side.map((item,i) => '<li><a href="/news/' + encodeURIComponent(item.slug) + '"><span class="side-index" aria-hidden="true">' + (i + 1) + '</span><span><span class="tag">' + e(categoryLabel(item.category)) + '</span><span class="side-title">' + e(item.title) + '</span>' + dateMarkup(item.publishedAt) + '</span></a></li>').join("");
  return '<section class="spotlight" aria-label="Sorotan terbaru">' + leadHtml + '<aside class="side-list" aria-label="Publikasi lainnya"><h2>Publikasi lainnya</h2><ul>' + other + '</ul></aside></section>';
}
function hero(title, description) {
  return '<section class="hero"><p class="eyebrow">Redaksi ISLAMI</p><h1>' + e(title) + "</h1><p>" + e(description) + "</p></section>";
}
function articleShare(item, canonical) {
  const u = encodeURIComponent(canonical);
  const title = encodeURIComponent(item.title);
  const links = [
    ["WhatsApp", "https://wa.me/?text=" + encodeURIComponent(item.title + " " + canonical)],
    ["Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + u],
    ["X", "https://twitter.com/intent/tweet?text=" + title + "&url=" + u],
    ["Telegram", "https://t.me/share/url?url=" + u + "&text=" + title],
  ];
  return '<nav class="article-share" aria-label="Bagikan artikel"><span class="share-label">Bagikan</span>' +
    links.map(([label,url]) => '<a class="share-link" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" href="' + e(url) + '" aria-label="Bagikan melalui ' + e(label) + '">' + e(label) + '</a>').join("") +
    '<details class="share-copy"><summary>Tautan</summary><div class="copy-box"><p>Pilih dan salin tautan berikut.</p><label class="sr-only" for="share-url">Tautan artikel</label><input id="share-url" readonly value="' + e(canonical) + '"></div></details></nav>';
}
function sidebarList(title, items, href, linkText, variant) {
  if (!items.length) return "";
  const isRelated = variant === "related";
  const titleId = "sidebar-" + variant;
  const list = items.map((item,index) => {
    const feature = isRelated && index === 0;
    const thumb = responsivePhoto(item.imageUrl,feature ? 640 : 320,feature ? [320,480,640] : [160,256,320],feature ? '(min-width: 800px) 280px, calc(100vw - 64px)' : '(min-width: 800px) 82px, 94px');
    return '<li' + (feature ? ' class="sidebar-feature"' : '') + '><a href="/news/' + encodeURIComponent(item.slug) + '"><span class="sidebar-media"><img class="sidebar-thumb" ' + thumb + ' alt="" width="' + (feature ? '640' : '120') + '" height="' + (feature ? '360' : '90') + '" loading="lazy" decoding="async">' +
      (isRelated ? "" : '<span class="sidebar-index" aria-hidden="true">' + String(index + 1).padStart(2,"0") + '</span>') + '</span><span class="sidebar-copy"><span class="tag">' + e(categoryLabel(item.category)) + '</span><span class="sidebar-headline">' + e(item.title) + '</span>' + dateMarkup(item.publishedAt) + '</span></a></li>';
  }).join("");
  return '<section class="sidebar-section ' + variant + '" aria-labelledby="' + titleId + '"><div class="sidebar-header"><span class="sidebar-icon" aria-hidden="true">' + (isRelated ? '✦' : '≡') + '</span><div class="sidebar-header-copy"><span class="sidebar-kicker">' + (isRelated ? 'Topik serupa' : 'Kabar terkini') + '</span><h2 class="sidebar-title" id="' + titleId + '">' + e(title) + '</h2></div></div><ul class="sidebar-list">' + list + '</ul><div class="sidebar-footer"><a class="sidebar-more" href="' + e(href) + '"><span>' + e(linkText) + '</span><span aria-hidden="true">→</span></a></div></section>';
}
async function articleSuggestions(item, fetcher) {
  // Separate optional, fixed read-only query: if this fails the main article
  // remains available. Both lists use the full published-only news selector.
  try {
    const others = SELECTOR + " && slug.current != $slug";
    const raw = await sanity('{"related":*[' + others + ' && category->slug.current == $category]|order(publishedAt desc,_id asc)[0...4]{' + SUMMARY + '},"recent":*[' + others + ']|order(publishedAt desc,_id asc)[0...8]{' + SUMMARY + '}}',{slug:item.slug,category:item.category},fetcher);
    const used = new Set([item.slug]);
    const take = (list,max,predicate) => {
      if (!Array.isArray(list)) return [];
      const result = [];
      for (const candidate of list) {
        const post = normalise(candidate);
        if (!post || used.has(post.slug) || !predicate(post)) continue;
        result.push(post);
        used.add(post.slug);
        if (result.length >= max) break;
      }
      return result;
    };
    const related = take(raw?.related,4,post=>post.category === item.category);
    const recent = take(raw?.recent,4,()=>true);
    return {related,recent};
  } catch { return {related:[],recent:[]}; }
}
function articleSchema(item, canonical, description) {
  return {"@context":"https://schema.org","@graph":[
    {"@type":item.category === "berita" ? "NewsArticle" : "Article","@id":canonical+"#article",mainEntityOfPage:canonical,url:canonical,headline:item.title,description,datePublished:item.publishedAt,image:[item.imageUrl],inLanguage:"id-ID",publisher:{"@type":"Organization",name:"ISLAMI",url:PORTAL_ORIGIN,logo:{"@type":"ImageObject",url:OFFICIAL_LOGO}}},
    {"@type":"BreadcrumbList","itemListElement":[
      {"@type":"ListItem",position:1,name:"Beranda",item:PORTAL_ORIGIN+"/"},
      {"@type":"ListItem",position:2,name:categoryLabel(item.category),item:PORTAL_ORIGIN+categoryPath(item.category)},
      {"@type":"ListItem",position:3,name:item.title,item:canonical}
    ]}
  ]};
}
function detailBody(item,canonical,related,recent) {
  const category = categoryLabel(item.category);
  const categoryUrl = categoryPath(item.category);
  const dek = item.editorialExcerpt || item.excerpt;
  const trimmed = item.editorialExcerpt ? item.editorialExcerptTruncated : item.excerptTruncated;
  const lead = dek ? '<p class="article-dek">' + (item.editorialExcerpt ? '' : '<span class="dek-label">Cuplikan:</span> ') + e(dek) + (trimmed ? '…' : '') + '</p>' : '';
  const image = '<img class="photo" ' + responsivePhoto(item.imageUrl,900,[480,640,900],PORTAL_LEAD_SIZES) + ' alt="' + e(item.alt) + '" width="900" height="506" fetchpriority="high">';
  const figure = '<figure>' + (item.imageUrl === FALLBACK_IMAGE ? image : '<a class="figure-link" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" href="' + e(safeImage(item.imageUrl,1600)) + '" aria-label="Perbesar gambar artikel"><span class="sr-only">Gambar artikel. </span>' + image + '<span class="figure-open" aria-hidden="true">Perbesar ↗</span></a>') +
    (item.caption ? '<figcaption>' + e(item.caption) + '</figcaption>' : '') + '</figure>';
  const recommendation = related.length ? '<section class="article-related" aria-label="Baca juga"><h2>Baca juga</h2><ul>' + related.slice(0,2).map(post=>'<li><a href="/news/' + encodeURIComponent(post.slug) + '">' + e(post.title) + '</a></li>').join("") + '</ul></section>' : '';
  const article = '<article class="detail" aria-labelledby="article-title"><nav class="crumbs" aria-label="Jejak navigasi"><a href="/">Beranda</a><span class="crumb-divider" aria-hidden="true">›</span><a href="' + categoryUrl + '">' + e(category) + '</a><span class="crumb-divider" aria-hidden="true">›</span><span aria-current="page">Detail</span></nav><section class="article-heading"><h1 id="article-title">' + e(item.title) + '</h1>' + lead +
    '<div class="article-context"><div class="article-meta"><img class="publication-mark" src="' + e(PUBLICATION_ICON) + '" alt="" width="35" height="35"><div><p class="publication-name">Publikasi ISLAMI</p><time class="article-date" datetime="' + e(item.publishedAt) + '">Diterbitkan ' + e(publicationDate(item.publishedAt)) + '</time></div></div>' + articleShare(item,canonical) + '</div></section>' +
    figure + '<div class="prose">' + renderPortableText(item.content) + '</div>' + recommendation + '<p class="source">Publikasi resmi <a href="/">ISLAMI Berita</a>.</p></article>';
  const sidebar = sidebarList("Publikasi terkait",related,categoryUrl,"Lihat semua " + category,"related") + sidebarList("Publikasi terbaru",recent,"/","Lihat semua publikasi","latest");
  return '<div class="article-grid' + (sidebar ? '' : ' single') + '">' + article + (sidebar ? '<aside class="article-sidebar" aria-label="Bacaan lainnya">' + sidebar + '</aside>' : '') + '</div>';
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
    // A paged projection lists only actual, published canonical editorial URLs.
    // Stop at the same bounded limit as portal pagination, and fail rather than
    // silently publish an incomplete sitemap in the unlikely overflow case.
    try {
      const articles = [];
      const seen = new Set();
      const categories = new Set();
      const chunkSize = 200;
      const maxArticles = PAGE_SIZE * MAX_PAGE;
      for (let offset = 0; offset <= maxArticles; offset += chunkSize) {
        const raw = await sanity("*[" + SELECTOR + "]|order(publishedAt desc,_id asc)[" + offset + "..." + (offset+chunkSize) + ']{ "slug":slug.current,title,publishedAt,"category":category->slug.current}', {}, fetcher);
        if (!Array.isArray(raw) || raw.length > chunkSize || offset + raw.length > maxArticles) throw new Error("Invalid or oversized editorial sitemap");
        for (const candidate of raw) {
          const item = normalise(candidate);
          if (!item || seen.has(item.slug)) continue;
          seen.add(item.slug);
          categories.add(item.category);
          articles.push("<url><loc>" + e(PORTAL_ORIGIN + "/news/" + encodeURIComponent(item.slug)) + "</loc><lastmod>" + e(item.publishedAt) + "</lastmod></url>");
        }
        if (raw.length < chunkSize) break;
      }
      const xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        NAV.filter(([urlPath]) => urlPath === "/" || categories.has(urlPath.slice(1))).map(([urlPath]) => "<url><loc>" + e(PORTAL_ORIGIN + urlPath) + "</loc></url>").join("") + articles.join("") + "</urlset>";
      return response(xml,{method,contentType:"application/xml; charset=utf-8"});
    } catch {
      return response("Sitemap sementara tidak tersedia",{method,status:503,cache:"no-store",contentType:"text/plain; charset=utf-8",extra:{"Retry-After":"120"}});
    }
  }
  const section = Object.prototype.hasOwnProperty.call(SECTIONS, path) ? SECTIONS[path] : undefined;
  const isSearch = path === "/cari";
  const detailMatch = /^\/news\/([a-zA-Z0-9][a-zA-Z0-9-]{0,150})$/.exec(path);
  if (path !== "/" && !section && !detailMatch && !isSearch) return errorPage(404, method);
  try {
    if (detailMatch) {
      const raw = await sanity("*[" + SELECTOR + " && lower(slug.current) == lower($slug)][0]{" + DETAIL + "}", {slug:detailMatch[1]}, fetcher);
      const item = normalise(raw);
      if (!item || item.slug.toLowerCase() !== detailMatch[1].toLowerCase()) return errorPage(404, method);
      const canonical = PORTAL_ORIGIN + "/news/" + encodeURIComponent(item.slug);
      if (item.slug !== detailMatch[1]) return response("",{status:308,method,extra:{Location:canonical}});
      const desc = item.excerpt || "Baca " + item.title + " dari redaksi islami.or.id.";
      const {related,recent} = await articleSuggestions(item,fetcher);
      const body = detailBody(item,canonical,related,recent);
      return response(page({title:item.title,description:desc,canonical,active:categoryPath(item.category),body,image:item.imageUrl,article:true,structuredData:articleSchema(item,canonical,desc)}),{method});
    }
    const rawPage = url.searchParams.get("page");
    if (url.searchParams.getAll("page").length > 1 || (rawPage !== null && (!/^[1-9][0-9]{0,2}$/.test(rawPage) || Number(rawPage) > MAX_PAGE))) return errorPage(404,method);
    const pageNo = rawPage ? Number(rawPage) : 1;
    const offset = (pageNo - 1) * PAGE_SIZE;
    let queryText = "";
    let tokens = [];
    if (isSearch) {
      const rawQuery = url.searchParams.get("q") ?? "";
      if (url.searchParams.getAll("q").length > 1 || rawQuery.length > 80 || /[\u0000-\u001f\u007f]/.test(rawQuery)) return errorPage(404,method);
      queryText = rawQuery.trim().replace(/\s+/g," ");
      // No arbitrary GROQ expressions, wildcards, or regexes are supplied by the visitor.
      tokens = queryText.match(/[\p{L}\p{N}]+/gu) || [];
      if (tokens.length > 8) return errorPage(404,method);
      if (!tokens.length) {
        const desc = "Cari kata kunci, judul berita, atau topik dalam artikel publik ISLAMI.";
        return response(page({title:"Cari publikasi",description:desc,canonical:PORTAL_ORIGIN+"/cari",active:"",noindex:true,search:queryText,body:searchBody(queryText,[],1,"","")}),{method,cache:"no-store",extra:{"X-Robots-Tag":"noindex, follow"}});
      }
    }
    const filter = section ? " && category->slug.current == $category" :
      isSearch ? " && (title match $terms || pt::text(content) match $terms)" : "";
    const params = section ? {category:section.category} : isSearch ? {terms:tokens} : {};
    // Slice bounds are calculated from a numeric page; search terms are bound variables.
    // Retrieve at most one matching text block per public result, at most
    // 64 spans. The bound term indexes are generated solely from token count.
    const blockMatch = tokens.map((_,i) => 'array::join(children[].text,"") match $terms[' + i + ']').join(" || ");
    const searchProjection = isSearch ? ', "matchingExcerpt":array::join(content[_type == "block" && (' + blockMatch + ')][0].children[0...64].text,"")' : "";
    const raw = await sanity("*[" + SELECTOR + filter + "]|order(publishedAt desc,_id asc)[" + offset + "..." + (offset + PAGE_SIZE + 1) + "]{" + SUMMARY + searchProjection + "}", params, fetcher);
    if (!Array.isArray(raw)) throw new Error("Invalid editorial list");
    const items = raw.slice(0,PAGE_SIZE).map(normalise).filter(Boolean).filter(item => !section || item.category === section.category);
    if (!items.length && pageNo > 1) return errorPage(404,method);
    const siteTitle = isSearch ? "Hasil pencarian" : section?.title || "Berita, artikel & laporan umum ISLAMI";
    const desc = isSearch ? 'Pencarian untuk "' + queryText + '" dalam publikasi ISLAMI.' : section?.description || "Kabar terkini, artikel keislaman, dan laporan publik dari redaksi ISLAMI.";
    const pathFor = number => isSearch ? "/cari?q=" + encodeURIComponent(queryText) + (number > 1 ? "&page=" + number : "") : path + (number > 1 ? "?page=" + number : "");
    const canonical = PORTAL_ORIGIN + (isSearch ? "/cari" : pathFor(pageNo));
    const previous = pageNo > 1 ? pathFor(pageNo-1) : "";
    const next = raw.length > PAGE_SIZE && pageNo < MAX_PAGE ? pathFor(pageNo+1) : "";
    const emptyText = isSearch ? "Tidak ditemukan publikasi yang sesuai. Coba kata kunci lain." : path === "/laporan" ? "Belum ada laporan umum yang diterbitkan redaksi. Bagian ini hanya memuat laporan yang telah disetujui untuk publikasi umum, bukan data transaksi atau donatur." : "Belum ada konten dalam bagian ini.";
    const listing = isSearch ? "" : items.length ? '<h2 class="section-title">Publikasi terbaru</h2><div class="grid">' + items.map(card).join("") + "</div>" : '<section class="empty"><h2>Belum ada publikasi</h2><p>' + e(emptyText) + '</p><a href="/">Lihat berita dan artikel terbaru</a></section>';
    const pager = previous || next ? '<nav class="pager" aria-label="Halaman publikasi">' + (previous ? '<a href="' + e(previous) + '">← Sebelumnya</a>' : "<span></span>") + "<span>Halaman " + pageNo + "</span>" + (next ? '<a href="' + e(next) + '">Berikutnya →</a>' : "<span></span>") + "</nav>" : "";
    const feature = path === "/" && pageNo === 1 ? spotlight(items) : "";
    return response(page({title:siteTitle + (pageNo > 1 ? " – Halaman " + pageNo : ""),description:desc,canonical,active:path,noindex:isSearch || items.length === 0,search:queryText,body:isSearch ? searchBody(queryText,items,pageNo,previous,next) : hero(siteTitle,desc) + feature + listing + pager,previous:previous && PORTAL_ORIGIN+previous,next:next && PORTAL_ORIGIN+next}),isSearch ? {method,cache:"no-store",extra:{"X-Robots-Tag":"noindex, follow"}} : {method});
  } catch {
    return errorPage(503, method);
  }
}

export default { fetch(request) { return handleRequest(request); } };
