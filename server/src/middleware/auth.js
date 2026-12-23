import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError, asyncHandler } from './errorHandler.js';
import { User } from '../modules/auth/user.model.js';
import { Membership } from '../modules/organizations/membership.model.js';

/**
 * Verifies the Bearer JWT access token and attaches req.user.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required');
  }

  const token = authHeader.split(' ')[1];
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
  } catch {
    throw new ApiError(401, 'Invalid or expired access token');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    throw new ApiError(401, 'User account is inactive or no longer exists');
  }

  req.user = user;
  next();
});

/**
 * Resolves organization-level tenant isolation from `x-organization-id` header
 * (or query/param fallback) and verifies the user's Membership in that organization.
 */
export const requireOrgContext = asyncHandler(async (req, _res, next) => {
  const orgId =
    req.headers['x-organization-id'] ||
    req.params.orgId ||
    req.query.organizationId;

  if (!orgId) {
    throw new ApiError(400, 'Organization context (x-organization-id) is required');
  }

  const membership = await Membership.findOne({
    organizationId: orgId,
    userId: req.user._id,
  });

  if (!membership) {
    throw new ApiError(403, 'Access denied: you are not a member of this organization');
  }

  req.organizationId = membership.organizationId.toString();
  req.membership = membership;
  req.userRole = membership.role;
  next();
});

/**
 * Enforces organization-level RBAC.
 * @param {...string} allowedRoles
 */
export const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.userRole || !allowedRoles.includes(req.userRole)) {
    return next(
      new ApiError(
        403,
        `Insufficient permissions. Required role: ${allowedRoles.join(' or ')}`
      )
    );
  }
  next();
};
