const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { explainTopic, askQuestion, gradeQuizAttempt, getQuizQuestion, getTutorStatus } = require('../controllers/tutorController');

// All tutor endpoints require valid JWT authentication
router.use(protect);

router.get('/status', getTutorStatus);
router.post('/explain', explainTopic);
router.post('/ask', askQuestion);
router.post('/doubt', askQuestion); // Matches client api.post('/tutor/doubt')
router.post('/grade-quiz', gradeQuizAttempt);
router.post('/quiz-question', getQuizQuestion);

module.exports = router;
