import { consentPolicy } from "@/lib/consent";

/**
 * Consent banner — renders nothing, because there is nothing to consent to.
 *
 * The site sets no cookies and writes no browser storage, so no consent is required and
 * no banner is shown. See src/lib/consent.ts for the reasoning and the exact steps to
 * activate this if a tracker is ever introduced.
 *
 * This component is a server component containing no storage access and no client
 * JavaScript. That is why the promise on /legal/cookies is verifiable: the exported
 * site contains no consent or storage code at all, which verify-build.mjs asserts.
 *
 * The interactive banner UI is intentionally NOT written here yet. Writing a dialog
 * that is never rendered would be dead code pretending to be a feature. The helpers it
 * would need (readConsent/writeConsent/clearConsent) do exist and are reviewable in
 * src/lib/consent.ts, along with the design rules any real banner must satisfy.
 */

export function ConsentBanner() {
  if (!consentPolicy.required) {
    return null;
  }

  // Unreachable while `required` is false. If you are switching consent on, build the
  // dialog here and follow the design rules listed in src/lib/consent.ts — in
  // particular, reject must be exactly as easy as accept.
  throw new Error(
    "Consent is marked as required but no consent banner has been implemented. " +
      "See src/lib/consent.ts for the activation procedure.",
  );
}
