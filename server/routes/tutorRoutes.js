const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
    explainTopic,
    explainTopicStream,
    askQuestion,
    gradeQuizAttempt,
    getQuizQuestion,
    getTutorStatus
} = require('../controllers/tutorController');

// All tutor endpoints require valid JWT authentication
router.use(protect);

router.get('/status', getTutorStatus);
router.post('/explain', explainTopic);
router.post('/explain-stream', explainTopicStream);
router.post('/ask', askQuestion);
router.post('/doubt', askQuestion);
router.post('/grade-quiz', gradeQuizAttempt);
router.post('/quiz-question', getQuizQuestion);

module.exports = router;
