import { getIdentityConfig } from "./identity-config.mjs";
export const PROFILE_DISPLAY_PATH = "/api/account/display-name";
export const PROFILE_DISPLAY_ORIGIN = "https://www.islami.or.id";
export const PROFILE_DISPLAY_COOLDOWN_MS = 30_000;
/** @param {Readonly<Record<string,string | undefined>>} env */
export function getProfileDisplayConfig(env = process.env) {
  if (env.ISLAMI_PROFILE_DISPLAY_ENABLED !== "true") return null;
  return getIdentityConfig(env);
}
/** @param {unknown} raw */
export function normalizeDisplayName(raw) {
  if (typeof raw !== "string" || raw.length > 200 || /[\p{Cc}\p{Cf}<>]/u.test(raw)) return null;
  const value = raw.normalize("NFC").trim().replace(/\s+/gu, " ");
  const length = Array.from(value).length;
  return length >= 2 && length <= 80 ? value : null;
}
/** @param {Headers} headers */
export function validProfileRequest(headers) {
  const length = headers.get("content-length");
  return headers.get("origin") === PROFILE_DISPLAY_ORIGIN &&
    (!headers.has("sec-fetch-site") || headers.get("sec-fetch-site") === "same-origin") &&
    headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "application/json" &&
    (length === null || (/^\d+$/.test(length) && Number(length) <= 512));
}
/** @param {Request} request */
export async function readDisplayName(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", {fatal:true});
  let count = 0, text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      count += chunk.value.byteLength;
      if (count > 512) { await reader.cancel(); return null; }
      text += decoder.decode(chunk.value,{stream:true});
    }
    text += decoder.decode();
    const payload = JSON.parse(text);
    if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
        Object.keys(payload).length !== 1 || !Object.hasOwn(payload,"name")) return null;
    return normalizeDisplayName(payload.name);
  } catch { return null; } finally { reader.releaseLock(); }
}
// This endpoint's cooldown is for accidental UI abuse, NOT authorization.
// An authenticated user already has direct owner-only profile grants in RLS.
// Never trust name or updated_at for identity, roles, phone or transactions.
/** @param {any} supabase @param {any} user @param {string} name @param {number} now */
export async function updateOwnDisplayName(supabase,user,name,now=Date.now()) {
  if (!user?.id || !user.email || !user.email_confirmed_at) return {status:401};
  if (normalizeDisplayName(name)!==name || !Number.isFinite(now)) return {status:400};
  const timestamp = new Date(now).toISOString();
  const threshold = new Date(now-PROFILE_DISPLAY_COOLDOWN_MS).toISOString();
  const { data,error } = await supabase.from("profiles")
    .update({name,updated_at:timestamp})
    .eq("id",user.id)
    .lte("updated_at",threshold)
    .select("name")
    .maybeSingle();
  if(error) return {status:503};
  if(!data || data.name!==name) return {status:429};
  return {status:200,name:data.name};
}
