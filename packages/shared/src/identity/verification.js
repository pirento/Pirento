// Where a Bharat ID application's Digio verification stands, read the same way by the browser and the identity service.

// KYC statuses that mean the person finished their part (Digio may still be reviewing, or has approved).
export const KYC_DONE = ['completed', 'success', 'approval_pending', 'review_ready', 'approved'];
// KYC statuses that end a request without a pass: a new one may be started.
// 'mismatch': Digio passed it, but the Aadhaar or its mobile is not this Bharat ID's.
export const KYC_FAILED = ['rejected', 'expired', 'terminated', 'mismatch'];

export const kycDone = (doc) => KYC_DONE.includes(doc?.digio?.kycStatus);
export const kycFailed = (doc) => KYC_FAILED.includes(doc?.digio?.kycStatus);
export const declarationSigned = (doc) => doc?.digio?.docStatus === 'signed';

/**
 * The identity check an application needs before its declaration is signed: the video KYC, or, for one a Pirento
 * Capital business started at its shop (`assisted`), an Aadhaar OTP check done there. The second issues a Basic
 * Bharat ID; the holder does the video KYC later on their own phone, and the team's check makes it Full.
 */
export const identityChecked = (doc) =>
  kycDone(doc) || (doc?.assisted === true && doc?.aadhaarCheck?.status === 'passed');
/** 'full' once the video KYC is done, 'basic' before. */
export const idLevelOf = (doc) => (kycDone(doc) ? 'full' : 'basic');
