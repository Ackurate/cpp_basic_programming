import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  getChapterQuiz,
  getQuizResultById,
  submitChapterQuiz,
} from '../controllers/quizController.js';

const router = Router();

router.use(authenticateToken);

// Must come before /:chapterId so "results" is not treated as a chapterId
router.get('/results/:resultId', getQuizResultById);
router.get('/:chapterId', getChapterQuiz);
router.post('/:chapterId/submit', submitChapterQuiz);

export default router;
