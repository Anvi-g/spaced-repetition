const express = require('express');
const router = express.Router();
const {
    getTopics,
    getTodayReviews,
    createTopic,
    bulkCreateTopics,
    toggleWeakArea,
    batchUpdateWeakAreas,
    updateTopicReview,
    updateTopicDifficulty,
    deleteTopic,
    bulkDeleteTopics,
    deleteCourseTopics
} = require('../controllers/topicController');
const { protect } = require('../middleware/authMiddleware');

// Every topic endpoint requires a valid JWT
router.use(protect);

router.route('/')
    .get(getTopics)
    .post(createTopic);

router.post('/bulk', bulkCreateTopics);
router.put('/weak-batch', batchUpdateWeakAreas);
router.delete('/bulk', bulkDeleteTopics);
router.delete('/course/:courseName', deleteCourseTopics);
router.get('/today', getTodayReviews);

router.put('/:id/review', updateTopicReview);
router.put('/:id/difficulty', updateTopicDifficulty);
router.put('/:id/weak', toggleWeakArea);
router.delete('/:id', deleteTopic);

module.exports = router;
