const express = require('express');
const router = express.Router();
const { sendReminderEmail } = require('../controllers/reminderController');
const { protect } = require('../middleware/authMiddleware');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');
const { validateBody } = require('../middleware/validateMiddleware');

const reminderLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 5,
    keyGenerator: (req) => (req.user?._id ? `user:${req.user._id}` : req.ip || 'unknown'),
    message: 'Too many reminder emails sent. Please wait a few minutes before sending another.'
});

const reminderSchema = {
    subject: { type: 'string', required: true, maxLength: 200, requiredMessage: 'Email subject and message body are required.' },
    text: { type: 'string', required: true, maxLength: 20000, requiredMessage: 'Email subject and message body are required.' }
};

router.use(protect);
router.post('/send', reminderLimiter, validateBody(reminderSchema), sendReminderEmail);

module.exports = router;
