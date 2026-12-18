import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { getDashboard } from '../controllers/dashboardController.js';
import {
  completeLesson,
  getChapters,
  getLessonById,
  submitLessonCheckpoint,
} from '../controllers/curriculumController.js';

const router = Router();

router.use(authenticateToken);

router.get('/dashboard', getDashboard);
router.get('/chapters', getChapters);
router.get('/lessons/:id', getLessonById);
router.post('/lessons/:id/checkpoint/submit', submitLessonCheckpoint);
router.post('/lessons/:id/complete', completeLesson);

export default router;
