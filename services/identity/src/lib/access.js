// Writes the access log: one row per live or test call that touches a Bharat ID (never the details themselves),
// and tells the holder when a business checked their live ID.
import {AccessLog} from '../models/AccessLog.js';
import {idChecked} from './notices.js';

export function logAccess(req, row) {
  idChecked(req, row); // the holder sees it in their bell
  return AccessLog.create({
    businessId: String(req.business._id),
    businessName: req.business.profile?.legalName ?? req.business.request.company,
    mode: req.mode,
    ip: req.ip,
    ...row,
  }).catch((err) => console.error('access log', err.message)); // a lost log line must not fail the call
}
