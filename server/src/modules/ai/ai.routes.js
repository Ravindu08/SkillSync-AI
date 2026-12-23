import { Router } from 'express';
import { authenticate, requireOrgContext, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { aiLimiter } from '../../middleware/rateLimiters.js';
import {
  generateProjectPlan,
  generateTaskBreakdown,
  recommendAssignees,
  analyzeProjectRisks,
  getProjectRisks,
  updateRiskItemStatus,
  planProjectSchema,
  breakdownTasksSchema,
  recommendAssigneesSchema,
  analyzeRisksSchema,
  updateRiskItemSchema,
} from './ai.controller.js';

const router = Router();

router.use(authenticate, requireOrgContext);

router.post(
  '/plan',
  aiLimiter,
  requireRole('Owner', 'Admin', 'ProjectManager'),
  validate(planProjectSchema),
  generateProjectPlan
);

router.post(
  '/breakdown',
  aiLimiter,
  requireRole('Owner', 'Admin', 'ProjectManager'),
  validate(breakdownTasksSchema),
  generateTaskBreakdown
);

router.post(
  '/recommend-assignees',
  aiLimiter,
  requireRole('Owner', 'Admin', 'ProjectManager'),
  validate(recommendAssigneesSchema),
  recommendAssignees
);

router.post(
  '/risks/analyze',
  aiLimiter,
  requireRole('Owner', 'Admin', 'ProjectManager'),
  validate(analyzeRisksSchema),
  analyzeProjectRisks
);

router.get('/risks/:projectId', getProjectRisks);
router.patch(
  '/risks/:analysisId/items/:riskItemId',
  requireRole('Owner', 'Admin', 'ProjectManager'),
  validate(updateRiskItemSchema),
  updateRiskItemStatus
);

export default router;
