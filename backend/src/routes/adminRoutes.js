import { Router } from 'express';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import {
  createChapter,
  createLesson,
  createQuestion,
  deleteChapter,
  deleteLesson,
  deleteQuestion,
  getAiStats,
  listAuditLogs,
  listChapters,
  listLessons,
  listQuestions,
  rejectAuditLogMutation,
  updateChapter,
  updateLesson,
  updateQuestion,
} from '../controllers/adminController.js';

const router = Router();

router.use(authenticateToken, authorizeRole('admin'));

router.get('/chapters', listChapters);
router.post('/chapters', createChapter);
router.put('/chapters/:id', updateChapter);
router.delete('/chapters/:id', deleteChapter);

router.get('/lessons', listLessons);
router.post('/lessons', createLesson);
router.put('/lessons/:id', updateLesson);
router.delete('/lessons/:id', deleteLesson);

router.get('/questions', listQuestions);
router.post('/questions', createQuestion);
router.put('/questions/:id', updateQuestion);
router.delete('/questions/:id', deleteQuestion);

router.get('/ai-stats', getAiStats);

// Audit logs are strictly read-only (append-only at DB trigger level as well)
router.get('/audit-logs', listAuditLogs);
router.all('/audit-logs', rejectAuditLogMutation);
router.all('/audit-logs/*', rejectAuditLogMutation);

export default router;
