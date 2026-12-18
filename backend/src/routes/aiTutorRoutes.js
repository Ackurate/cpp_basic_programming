import { Router } from 'express';
import { aiRequestLimiter } from '../middleware/rateLimit.js';
import {
  createTutorSession,
  deleteTutorSession,
  generateStudyPlan,
  generateTutorExercise,
  getTutorSessionDetail,
  listTutorSessions,
  rateTutorMessage,
  revealExerciseHint,
  sendTutorMessage,
  submitExerciseSolution,
  updateTutorSession,
} from '../controllers/aiTutorController.js';

const router = Router();

router.get('/sessions', listTutorSessions);
router.post('/sessions', createTutorSession);
router.get('/sessions/:sessionId', getTutorSessionDetail);
router.patch('/sessions/:sessionId', updateTutorSession);
router.delete('/sessions/:sessionId', deleteTutorSession);

router.post('/sessions/:sessionId/messages', aiRequestLimiter, sendTutorMessage);
router.post('/sessions/:sessionId/exercises', aiRequestLimiter, generateTutorExercise);
router.post('/sessions/:sessionId/study-plan', aiRequestLimiter, generateStudyPlan);

router.post('/exercises/:exerciseId/hint', revealExerciseHint);
router.post('/exercises/:exerciseId/submit', aiRequestLimiter, submitExerciseSolution);

router.patch('/messages/:messageId/feedback', rateTutorMessage);

export default router;
