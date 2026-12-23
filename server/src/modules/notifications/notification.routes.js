import { Router } from 'express';
import { authenticate, requireOrgContext } from '../../middleware/auth.js';
import {
  listNotifications,
  markAsRead,
  markAllAsRead,
} from './notification.controller.js';

const router = Router();

router.use(authenticate, requireOrgContext);

router.get('/', listNotifications);
router.patch('/read-all', markAllAsRead);
router.patch('/:notificationId/read', markAsRead);

export default router;
