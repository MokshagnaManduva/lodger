/**
 * Operator identity and policy dates for the legal pages.
 *
 * The fields marked TODO below are deliberately unfilled. `scripts/verify-build.mjs`
 * fails the build while any TODO marker remains, so this site cannot be deployed with
 * invented or blank legal details. Fill them in before going live.
 *
 * These pages are drafted from how the site actually works, which is the part that is
 * easy to get wrong. They are not legal advice, and they have not been reviewed by a
 * lawyer. See COMPLIANCE.md.
 */

/** Marker that verify-build.mjs looks for. Any occurrence fails the build. */
export const UNFILLED = "TODO_FILL_BEFORE_LAUNCH";

export const legalConfig = {
  /**
   * The person or entity responsible for the site. Used on the imprint page, in the
   * privacy policy as the data controller, and in the copyright line.
   */
  operatorName: UNFILLED,

  /**
   * Postal address. Several jurisdictions require a real one for a published site.
   * If you are an individual without a business address, take advice before
   * publishing a home address — a registered agent or PO box is the usual answer.
   */
  operatorAddress: UNFILLED,

  /**
   * Contact address for privacy questions and data requests. This must be an address a
   * person actually reads: the right to make a request is meaningless if nothing
   * receives it.
   */
  contactEmail: UNFILLED,

  /** Country or region whose law governs these terms, e.g. "India" or "England and Wales". */
  jurisdiction: UNFILLED,

  /**
   * Date the policies were last substantively changed, shown on each policy page.
   * Update it when you change the substance, not when you fix a typo.
   */
  policiesLastUpdated: "2026-09-21",
} as const;

/** True when every legal identity field has been filled in. */
export function legalIdentityIsComplete(): boolean {
  return ![
    legalConfig.operatorName,
    legalConfig.operatorAddress,
    legalConfig.contactEmail,
    legalConfig.jurisdiction,
  ].includes(UNFILLED);
}

/**
 * Renders a legal field for display, making an unfilled one obvious on the page rather
 * than silently printing a placeholder that reads like a real value.
 */
export function legalField(value: string): string {
  return value === UNFILLED ? "[not yet provided]" : value;
}
