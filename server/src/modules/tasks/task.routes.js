import { Router } from 'express';
import { authenticate, requireOrgContext, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  listTasks,
  createTask,
  batchCreateTasks,
  updateTask,
  moveTask,
  deleteTask,
  createTaskSchema,
  batchCreateTasksSchema,
  updateTaskSchema,
  moveTaskSchema,
} from './task.controller.js';
import { listComments, addComment, addCommentSchema } from '../comments/comment.controller.js';

const router = Router();

router.use(authenticate, requireOrgContext);

router.get('/', listTasks);
router.post('/', validate(createTaskSchema), createTask);
router.post(
  '/batch',
  requireRole('Owner', 'Admin', 'ProjectManager'),
  validate(batchCreateTasksSchema),
  batchCreateTasks
);
router.patch('/:taskId', validate(updateTaskSchema), updateTask);
router.patch('/:taskId/move', validate(moveTaskSchema), moveTask);
router.delete('/:taskId', deleteTask);

// Task comments
router.get('/:taskId/comments', listComments);
router.post('/:taskId/comments', validate(addCommentSchema), addComment);

export default router;
