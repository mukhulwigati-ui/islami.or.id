// Public-only continuity contract. Exact deterministic ID AND slug must match.
// No transaction, donor, fundraiser, order, or payment identifiers are stored.
export const PUBLIC_SUMMARY_REQUIRED = 'coalesce(*[_id == "public-donation-summary-cutover" && _type == "publicDonationSummarySettings"][0].required, false) == true';
export const PUBLIC_SUMMARY_PROJECTION = `
  "publicDonationSummary": *[
    _type == "publicDonationSummary" &&
    _id == "public-donation-summary-" + coalesce(^.slug.current, ^.slug) &&
    programSlug == coalesce(^.slug.current, ^.slug)
  ][0]{schemaVersion, programSlug, collectedAmount, donorsCount, targetAmount},
  "publicSummaryRequired": ${PUBLIC_SUMMARY_REQUIRED}
`;
// Shared fallback avoids accessing even residual public transaction records
// when the cutover control is active. Never access private archive IDs.
export const PUBLIC_TRANSACTION_FILTER = '!(_id in path("private.**")) && !(_id in path("drafts.**")) && !(_id in path("versions.**"))';
/** @typedef {{collectedAmount:number, donorsCount:number, targetAmount:number}} Summary */
/** @param {unknown} candidate @param {unknown} slug @returns {Summary|null} */
export function validatePublicDonationSummary(candidate, slug) {
  if (!candidate || typeof candidate !== "object" ||
      typeof slug !== "string" || !/^[A-Za-z0-9_-]+$/.test(slug)) return null;
  const item = /** @type {Record<string, unknown>} */ (candidate);
  if (item.schemaVersion !== 1 || item.programSlug !== slug) return null;
  const {collectedAmount, donorsCount, targetAmount} = item;
  if (typeof collectedAmount !== "number" || !Number.isSafeInteger(collectedAmount) || collectedAmount < 0 ||
      typeof donorsCount !== "number" || !Number.isSafeInteger(donorsCount) || donorsCount < 0 ||
      typeof targetAmount !== "number" || !Number.isSafeInteger(targetAmount) || targetAmount <= 0) return null;
  return {collectedAmount, donorsCount, targetAmount};
}
/** @param {unknown} candidate @param {unknown} slug @param {unknown} required @param {Summary} fallback @returns {Summary|null} */
export function resolvePublicDonationSummary(candidate, slug, required, fallback) {
  return validatePublicDonationSummary(candidate, slug) ?? (required === true ? null : fallback);
}
