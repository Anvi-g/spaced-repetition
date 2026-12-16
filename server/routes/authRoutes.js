const express = require('express');
const router = express.Router();
const {
    registerUser,
    loginUser,
    getMe,
    getAcademicCalendar,
    updateAcademicCalendar,
    forgotPassword,
    resetPassword,
    logoutUser
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');

const authRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: 'Too many authentication attempts. Please wait a few minutes before retrying.'
});

const registerSchema = {
    name: { type: 'string', required: true, minLength: 1, maxLength: 50 },
    email: { type: 'string', required: true },
    password: { type: 'string', required: true, minLength: 6 }
};

const loginSchema = {
    email: { type: 'string', required: true },
    password: { type: 'string', required: true }
};

const calendarSchema = {
    fa: { type: 'string' },
    midsem: { type: 'string' },
    compre: { type: 'string' },
    reminderDays: { type: 'number', min: 1, max: 30 },
    selectedMilestone: { type: 'string', enum: ['fa', 'midsem', 'compre'] }
};

const forgotPasswordSchema = {
    email: { type: 'string', required: true }
};

const resetPasswordSchema = {
    token: { type: 'string', required: true },
    password: { type: 'string', required: true, minLength: 6 }
};

router.post('/register', authRateLimiter, validateBody(registerSchema), registerUser);
router.post('/login', authRateLimiter, validateBody(loginSchema), loginUser);
router.post('/forgot-password', authRateLimiter, validateBody(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authRateLimiter, validateBody(resetPasswordSchema), resetPassword);
router.post('/logout', logoutUser);
router.get('/me', protect, getMe);
router.get('/calendar', protect, getAcademicCalendar);
router.put('/calendar', protect, validateBody(calendarSchema), updateAcademicCalendar);

module.exports = router;
