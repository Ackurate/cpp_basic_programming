import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { aiRequestLimiter } from '../middleware/rateLimit.js';
import { chatWithAi, getAiLogs, submitAiFeedback } from '../controllers/aiController.js';
import aiTutorRoutes from './aiTutorRoutes.js';

const router = Router();

router.use(authenticateToken);

router.post('/chat', aiRequestLimiter, chatWithAi);
router.get('/logs', getAiLogs);
router.patch('/logs/:id/feedback', submitAiFeedback);
router.use('/tutor', aiTutorRoutes);

export default router;
