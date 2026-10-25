const StudyTopic = require('../models/StudyTopic');
const { generateTopicLesson, answerTopicQuestion } = require('../services/localTutorService');
const { calculateNextReview } = require('../utils/spacedRepetition');

// @desc    Get an interactive lesson on a topic (replaces static GFG links)
// @route   POST /api/tutor/explain
// @access  Private
const explainTopic = async (req, res) => {
    try {
        const { topicId, topicName } = req.body;

        let name = topicName;
        let difficulty = 3;
        let reviewLevel = 0;

        if (topicId) {
            const topic = await StudyTopic.findOne({ _id: topicId, user: req.user._id });
            if (topic) {
                name = topic.name;
                difficulty = topic.difficulty;
                reviewLevel = topic.reviewLevel;
            }
        }

        if (!name) {
            return res.status(400).json({ message: 'Please provide either a topicId or a topicName.' });
        }

        const lesson = await generateTopicLesson(name, difficulty, reviewLevel);
        res.status(200).json(lesson);
    } catch (error) {
        res.status(500).json({ message: 'Error generating lesson', error: error.message });
    }
};

// @desc    Ask a follow-up question to the local model
// @route   POST /api/tutor/ask
// @access  Private
const askQuestion = async (req, res) => {
    try {
        const { topicName, question } = req.body;

        if (!topicName || !question) {
            return res.status(400).json({ message: 'Please provide both topicName and question.' });
        }

        const reply = await answerTopicQuestion(topicName, question);
        res.status(200).json(reply);
    } catch (error) {
        res.status(500).json({ message: 'Error answering question', error: error.message });
    }
};

// @desc    Grade a student's quiz attempt & auto-update SM-2 spaced repetition
// @route   POST /api/tutor/grade-quiz
// @access  Private
const gradeQuizAttempt = async (req, res) => {
    try {
        const { topicId, rating } = req.body; // rating between 1 and 5

        const score = Number(rating);
        if (!score || score < 1 || score > 5) {
            return res.status(400).json({ message: 'Please provide a valid confidence/quiz rating between 1 and 5.' });
        }

        const topic = await StudyTopic.findOne({ _id: topicId, user: req.user._id });
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found or unauthorized.' });
        }

        // Run SM-2 Spaced Repetition calculation
        const calculation = calculateNextReview(
            {
                repetition: topic.repetition,
                interval: topic.interval,
                easeFactor: topic.easeFactor
            },
            score
        );

        topic.repetition = calculation.repetition;
        topic.interval = calculation.interval;
        topic.easeFactor = calculation.easeFactor;
        topic.reviewLevel = calculation.reviewLevel;
        topic.nextReviewDate = calculation.nextReviewDate;
        topic.lastReviewedAt = new Date();
        topic.lastConfidenceScore = score;

        topic.reviewHistory.push({
            reviewedAt: topic.lastReviewedAt,
            rating: score,
            intervalDays: calculation.interval
        });

        await topic.save();

        res.status(200).json({
            message: `Quiz graded (${score}/5). Next review scheduled for ${topic.nextReviewDate.toLocaleDateString()} (in ${topic.interval} days).`,
            nextReviewDate: topic.nextReviewDate,
            intervalDays: topic.interval,
            reviewLevel: topic.reviewLevel,
            topic
        });
    } catch (error) {
        res.status(500).json({ message: 'Error grading quiz', error: error.message });
    }
};

module.exports = { explainTopic, askQuestion, gradeQuizAttempt };
