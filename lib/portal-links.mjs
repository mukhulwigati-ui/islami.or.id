// The dedicated editorial host is authoritative for public news.
export const NEWS_PORTAL_URL = "https://berita.islami.or.id";
export const PUBLIC_NEWS_SELECTOR = '_type == "news" && !(_id in path("drafts.**")) && !(_id in path("versions.**")) && defined(slug.current) && defined(title) && defined(publishedAt) && dateTime(publishedAt) <= dateTime(now()) && category->slug.current in ["berita", "artikel", "laporan"]';

/** @param {unknown} input @returns {input is string} */
export function validNewsSlug(input) {
  return typeof input === "string" && /^[a-zA-Z0-9][a-zA-Z0-9-]{0,150}$/.test(input);
}
/** @param {string} slug */
export function newsArticleUrl(slug) {
  return validNewsSlug(slug) ? NEWS_PORTAL_URL + "/news/" + encodeURIComponent(slug) : NEWS_PORTAL_URL;
}

// Fixed destination; never carry opaque query parameters/cookies to the portal.
/** @param {string} [slug] */
export function legacyNewsRedirect(slug) {
  if (slug !== undefined && !validNewsSlug(slug)) {
    return new Response(null,{status:404,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"}});
  }
  return new Response(null,{status:308,headers:{Location:slug === undefined ? NEWS_PORTAL_URL+"/" : newsArticleUrl(slug.toLowerCase()),"Cache-Control":"public, max-age=300"}});
}
