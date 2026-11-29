// The Aadhaar facts a Digio KYC result carries (masked number, the mobile linked to the Aadhaar) and whether they
// are the Bharat ID's own: the same Aadhaar, and the same mobile, since a Bharat ID's mobile must be the one on the
// person's Aadhaar.
// shortcut: the field names below are read from Digio's KYC response as we understand it and as the local stand-in
// sends it; confirm them against a real Digio sandbox response before going live (only this file reads them).

const digits = (v) => String(v ?? '').replace(/[^\dXx*•]/g, '');

/** {aadhaarLast4, mobile} from a raw Digio KYC response; either may be null when Digio did not send it. */
export function aadhaarFacts(raw) {
  for (const a of raw?.actions ?? []) {
    const d = a.details?.aadhaar ?? a.details ?? {};
    const number = d.id_number ?? d.aadhaar_number ?? d.uid;
    const mobile = d.mobile ?? d.masked_mobile ?? d.mobile_number;
    if (number || mobile) {
      const n = digits(number).replace(/[Xx*•]/g, '');
      return {aadhaarLast4: n.length >= 4 ? n.slice(-4) : null, mobile: mobile ? digits(mobile) : null};
    }
  }
  return {aadhaarLast4: null, mobile: null};
}

/**
 * Whether a (possibly masked) mobile from Aadhaar is the Bharat ID's mobile: every digit it shows must match, and
 * it must show at least 4. true, false, or null when Aadhaar gave no mobile.
 */
export function sameMobile(aadhaarMobile, idMobile) {
  if (!aadhaarMobile) return null;
  const a = aadhaarMobile.slice(-10);
  const b = String(idMobile ?? '')
    .replace(/\D/g, '')
    .slice(-10);
  if (b.length !== 10 || a.length !== 10) return false;
  const shown = [...a].map((c, i) => [c, i]).filter(([c]) => /\d/.test(c));
  if (shown.length < 4) return null;
  return shown.every(([c, i]) => b[i] === c);
}

/** The Aadhaar on the result is the one on the Bharat ID (last 4), or null when Digio did not say. */
export const sameAadhaar = (last4, idAadhaar) => {
  if (!last4) return null;
  return (
    String(idAadhaar ?? '')
      .replace(/\D/g, '')
      .slice(-4) === last4
  );
};

/** What is wrong, in the words the applicant sees, or '' when nothing is. */
export function mismatchOf(facts, doc) {
  if (sameAadhaar(facts.aadhaarLast4, doc.sections?.documents?.aadhaar) === false)
    return 'The Aadhaar checked is not the one on this Bharat ID';
  if (sameMobile(facts.mobile, doc.sections?.contact?.mobile) === false)
    return 'The mobile on your Aadhaar is not the one on this Bharat ID. Use the mobile linked to your Aadhaar.';
  return '';
}
