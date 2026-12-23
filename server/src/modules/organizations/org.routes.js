import { Router } from 'express';
import { authenticate, requireOrgContext, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  createOrganization,
  getCurrentOrganization,
  listMembers,
  inviteMember,
  acceptInvitation,
  updateMember,
  removeMember,
  createOrgSchema,
  inviteMemberSchema,
  updateMemberSchema,
} from './org.controller.js';

const router = Router();

router.use(authenticate);

// Org creation & invite acceptance don't require an existing x-organization-id
router.post('/', validate(createOrgSchema), createOrganization);
router.post('/invitations/accept', acceptInvitation);

// Tenant-scoped organization routes
router.get('/current', requireOrgContext, getCurrentOrganization);
router.get('/members', requireOrgContext, listMembers);
router.post(
  '/invitations',
  requireOrgContext,
  requireRole('Owner', 'Admin'),
  validate(inviteMemberSchema),
  inviteMember
);
router.patch(
  '/members/:memberId',
  requireOrgContext,
  validate(updateMemberSchema),
  updateMember
);
router.delete(
  '/members/:memberId',
  requireOrgContext,
  requireRole('Owner', 'Admin'),
  removeMember
);

export default router;
