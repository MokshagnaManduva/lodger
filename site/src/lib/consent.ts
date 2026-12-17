/**
 * Cookie/storage consent — currently inert, and deliberately so.
 *
 * This site stores nothing on your device. It sets no cookies, writes no localStorage
 * or sessionStorage, loads no third-party scripts and runs no analytics. There is
 * therefore nothing to consent to, and no banner is shown.
 *
 * A consent banner on a site that stores nothing is not a neutral addition. It is a
 * pointless interruption that trains people to dismiss consent dialogs without reading
 * them, which is the behaviour the rules exist to prevent. So the honest implementation
 * is: store nothing, say so plainly on /legal/cookies, and keep the machinery ready.
 *
 * WHILE INERT, NOTHING IN THIS FILE IS IMPORTED BY ANY PAGE. That is what keeps the
 * promise verifiable rather than merely stated: `scripts/verify-build.mjs` fails the
 * build if any storage API appears anywhere in the exported site, and it passes because
 * this code never reaches the browser.
 *
 * TO ACTIVATE, if a tracker is ever added (see COMPLIANCE.md for the full procedure):
 *   1. set `consentPolicy.required` to true below
 *   2. import and render <ConsentBanner /> in src/app/layout.tsx
 *   3. gate the tracker on `readConsent()?.analytics === true`
 *   4. update /legal/cookies to describe what is actually set
 *   5. remove the storage assertion from verify-build.mjs, which will now fail
 *
 * Design rules that must hold if it is ever switched on, so that the banner does not
 * itself become a dark pattern:
 *   - reject must be exactly as easy and as prominent as accept: one click, same level
 *   - nothing may be pre-checked; non-essential categories start off
 *   - the site must work fully when consent is refused
 *   - no interstitial that blocks reading the page, and no repeated re-prompting
 */

/** Whether any consent is actually required. False because nothing is stored. */
export const consentPolicy = {
  required: false,
  /** Bumped when the categories change, so an old stored choice is re-asked. */
  version: 1,
  storageKey: "lodger.consent",
} as const;

export interface ConsentChoice {
  version: number;
  /** Non-essential measurement. Always starts false; never pre-checked. */
  analytics: boolean;
  /** When the choice was made, so it can be expired and re-asked. */
  decidedAt: string;
}

/** The choice applied when someone has not decided, or has refused. */
export function defaultConsent(): ConsentChoice {
  return {
    version: consentPolicy.version,
    analytics: false,
    decidedAt: new Date().toISOString(),
  };
}

/**
 * Reads a stored choice, or null if none applies.
 *
 * Every access is wrapped: storage throws rather than returning null in a private
 * window or with site data blocked, and a consent check must never break the page.
 */
export function readConsent(): ConsentChoice | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(consentPolicy.storageKey);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as ConsentChoice;
    // A stored choice from an older category set is not a choice about the new ones.
    if (parsed.version !== consentPolicy.version) return null;

    return parsed;
  } catch {
    return null;
  }
}

/** Records a choice. Returns false if storage was unavailable. */
export function writeConsent(choice: ConsentChoice): boolean {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(consentPolicy.storageKey, JSON.stringify(choice));
    return true;
  } catch {
    return false;
  }
}

/** Forgets a stored choice, so the banner asks again. */
export function clearConsent(): boolean {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.removeItem(consentPolicy.storageKey);
    return true;
  } catch {
    return false;
  }
}
