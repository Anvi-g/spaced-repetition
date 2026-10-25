const express = require('express');
const router = express.Router();
const {
    getTopics,
    getTodayReviews,
    createTopic,
    bulkCreateTopics,
    updateTopicReview,
    updateTopicDifficulty,
    deleteTopic
} = require('../controllers/topicController');
const { protect } = require('../middleware/authMiddleware');

// Every topic endpoint requires a valid JWT
router.use(protect);

router.route('/')
    .get(getTopics)
    .post(createTopic);

router.post('/bulk', bulkCreateTopics);
router.get('/today', getTodayReviews);

router.put('/:id/review', updateTopicReview);
router.put('/:id/difficulty', updateTopicDifficulty);
router.delete('/:id', deleteTopic);

module.exports = router;
