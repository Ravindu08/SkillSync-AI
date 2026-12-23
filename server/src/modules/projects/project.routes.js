import { Router } from 'express';
import { authenticate, requireOrgContext, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  listProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  createProjectSchema,
  updateProjectSchema,
  createMilestoneSchema,
  updateMilestoneSchema,
} from './project.controller.js';

const router = Router();

router.use(authenticate, requireOrgContext);

router.get('/', listProjects);
router.post(
  '/',
  requireRole('Owner', 'Admin', 'ProjectManager'),
  validate(createProjectSchema),
  createProject
);
router.get('/:projectId', getProjectById);
router.patch(
  '/:projectId',
  requireRole('Owner', 'Admin', 'ProjectManager'),
  validate(updateProjectSchema),
  updateProject
);
router.delete(
  '/:projectId',
  requireRole('Owner', 'Admin', 'ProjectManager'),
  deleteProject
);

// Milestones
router.post(
  '/:projectId/milestones',
  requireRole('Owner', 'Admin', 'ProjectManager'),
  validate(createMilestoneSchema),
  createMilestone
);
router.patch(
  '/:projectId/milestones/:milestoneId',
  requireRole('Owner', 'Admin', 'ProjectManager'),
  validate(updateMilestoneSchema),
  updateMilestone
);
router.delete(
  '/:projectId/milestones/:milestoneId',
  requireRole('Owner', 'Admin', 'ProjectManager'),
  deleteMilestone
);

export default router;
