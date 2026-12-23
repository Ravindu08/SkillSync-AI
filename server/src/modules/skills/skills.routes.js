import { Router } from 'express';
import { authenticate, requireOrgContext, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  listOrgSkills,
  getMemberSkillProfile,
  updateMySkillProfile,
  verifyMemberSkill,
  upsertSkillProfileSchema,
} from './skills.controller.js';

const router = Router();

router.use(authenticate, requireOrgContext);

router.get('/', listOrgSkills);
router.get('/:userId', getMemberSkillProfile);
router.put('/me', validate(upsertSkillProfileSchema), updateMySkillProfile);
router.patch(
  '/:userId/skills/:skillId/verify',
  requireRole('Owner', 'Admin', 'ProjectManager'),
  verifyMemberSkill
);

export default router;
