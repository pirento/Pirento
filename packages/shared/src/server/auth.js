// Who is calling: tokens, staff roles, and which role may work which admin area.
import jwt from 'jsonwebtoken';
import {env} from './env.js';
import {ApiError} from './errors.js';
import {ACCESS, READ_ONLY_ROLES, STAFF} from '../account/roles.js';

export {ACCESS, STAFF};

export const jwtSecret = () => env('JWT_SECRET', 'dev-only-secret-change-me');

/**
 * Accepts a request only with a valid access token, and puts its claims on
 * `req.user` ({sub, email, role}). Every service checks the token itself, so a
 * request that somehow skips the gateway is still refused.
 */
// A read-only role (the auditor) passes a guard only to read.
const READS = ['GET', 'HEAD', 'OPTIONS'];

export function requireAuth(req, _res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  try {
    req.user = jwt.verify(token ?? '', jwtSecret());
  } catch {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Sign in to continue'));
  }
  // A staffer viewing a customer's account (`viewAs`) reads as them and can change nothing.
  if (req.user.viewAs && !READS.includes(req.method))
    return next(new ApiError(403, 'VIEW_ONLY', 'You are viewing this account; nothing can be changed'));
  next();
}
const mayChange = (req) => !READ_ONLY_ROLES.includes(req.user?.role) || READS.includes(req.method);

/** Use after requireAuth: `requireRole(...STAFF)`. */
export const requireRole =
  (...roles) =>
  (req, _res, next) =>
    !roles.includes(req.user?.role)
      ? next(new ApiError(403, 'FORBIDDEN', 'You do not have access to this'))
      : mayChange(req)
        ? next()
        : next(new ApiError(403, 'READ_ONLY', 'This account can read but not change anything'));

export const isStaff = (req) => STAFF.includes(req.user?.role) && mayChange(req);
/**
 * Operations staff can be limited to some products (their token carries
 * `products`). Returns that list, or null when the caller sees every product.
 */
export const productScope = (req) =>
  req.user?.role === 'staff' && req.user.products?.length ? req.user.products : null;

/** Staff who may work `area` (a key of ACCESS). */
export const canUse = (req, area) => ACCESS[area].includes(req.user?.role) && mayChange(req);
