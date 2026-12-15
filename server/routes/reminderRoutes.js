const express = require('express');
const router = express.Router();
const { sendReminderEmail } = require('../controllers/reminderController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.post('/send', sendReminderEmail);

module.exports = router;
