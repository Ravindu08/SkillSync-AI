import { Router } from 'express';
import { authenticate, requireOrgContext } from '../../middleware/auth.js';
import { getOrgOverviewAnalytics } from './analytics.controller.js';

const router = Router();

router.use(authenticate, requireOrgContext);

router.get('/overview', getOrgOverviewAnalytics);

export default router;
