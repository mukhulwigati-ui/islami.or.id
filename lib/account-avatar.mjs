// Display only. Google OIDC documents lh3.googleusercontent.com picture URLs.
// No user_metadata, profile-table URL, arbitrary hosts or remote server fetch.
/** @param {unknown} raw @returns {string|null} */
export function safeGoogleAvatar(raw) {
  if (typeof raw !== "string" || raw.length > 2048 ||
      !/^https:\/\/lh3\.googleusercontent\.com\/(?:a|a-)\/[A-Za-z0-9_=.\/-]+$/.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.hostname !== "lh3.googleusercontent.com" ||
        url.port || url.username || url.password || url.search || url.hash ||
        !/^\/(?:a|a-)\/[A-Za-z0-9_=.\/-]+$/.test(url.pathname) ||
        url.href !== raw) return null;
    return url.href;
  } catch { return null; }
}
/** @param {{id?:string;email_confirmed_at?:string;identities?:Array<{provider?:string;user_id?:string;identity_data?:Record<string,unknown>}>}} user */
export function googleAccountAvatar(user) {
  if (!user?.id || !user.email_confirmed_at || !Array.isArray(user.identities)) return null;
  for (const identity of user.identities) {
    if (identity.provider !== "google" || identity.user_id !== user.id) continue;
    const data = identity.identity_data;
    const url = safeGoogleAvatar(data?.picture) ?? safeGoogleAvatar(data?.avatar_url);
    if (url) return url;
  }
  return null;
}
