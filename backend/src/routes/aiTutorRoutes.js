import { Router } from 'express';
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

router.post('/sessions/:sessionId/messages', sendTutorMessage);
router.post('/sessions/:sessionId/exercises', generateTutorExercise);
router.post('/sessions/:sessionId/study-plan', generateStudyPlan);

router.post('/exercises/:exerciseId/hint', revealExerciseHint);
router.post('/exercises/:exerciseId/submit', submitExerciseSolution);

router.patch('/messages/:messageId/feedback', rateTutorMessage);

export default router;
