import { Router } from 'express';
import { login, logout, me, register } from '../controllers/authController.js';
import { authenticateToken } from '../middleware/auth.js';
import { authLoginLimiter, authRegisterLimiter } from '../middleware/rateLimit.js';

const router = Router();

router.post('/register', authRegisterLimiter, register);
router.post('/login', authLoginLimiter, login);
router.post('/logout', authenticateToken, logout);
router.get('/me', authenticateToken, me);

export default router;
