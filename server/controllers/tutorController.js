const StudyTopic = require('../models/StudyTopic');
const {
    generateTopicLesson,
    streamTopicLesson,
    answerTopicQuestion,
    generateActiveRecallQuestion,
    gradeStudentAnswer
} = require('../services/localTutorService');
const { calculateNextReview } = require('../utils/spacedRepetition');

// @desc    Get an interactive lesson on a topic (with MongoDB persistence across restarts)
// @route   POST /api/tutor/explain
// @access  Private
const explainTopic = async (req, res) => {
    try {
        const { topicId, topicName, course, refresh } = req.body;

        let name = topicName;
        let courseName = course || 'General';
        let difficulty = 3;
        let reviewLevel = 0;
        let topicDoc = null;

        if (topicId) {
            topicDoc = await StudyTopic.findOne({ _id: topicId, user: req.user._id });
            if (topicDoc) {
                name = topicDoc.name;
                courseName = topicDoc.course || courseName;
                difficulty = topicDoc.difficulty;
                reviewLevel = topicDoc.reviewLevel;
            }
        }

        if (!name) {
            return res.status(400).json({ message: 'Please provide either a topicId or a topicName.' });
        }

        const forceRefresh = req.query.refresh === 'true' || refresh === true;
        if (!forceRefresh && topicDoc?.cachedLesson?.status === 'online') {
            return res.status(200).json(topicDoc.cachedLesson);
        }

        const lesson = await generateTopicLesson(name, courseName, difficulty, reviewLevel, forceRefresh);

        if (topicDoc && lesson?.status === 'online') {
            topicDoc.cachedLesson = lesson;
            topicDoc.cachedLessonAt = new Date();
            await topicDoc.save().catch(() => {});
        }

        res.status(200).json(lesson);
    } catch (error) {
        res.status(500).json({ message: 'Error generating lesson', error: error.message });
    }
};

// @desc    Stream an interactive lesson over Server-Sent Events (SSE)
// @route   POST /api/tutor/explain-stream
// @access  Private
const explainTopicStream = async (req, res) => {
    try {
        const { topicId, topicName, course, refresh } = req.body;

        let name = topicName;
        let courseName = course || 'General';
        let difficulty = 3;
        let reviewLevel = 0;
        let topicDoc = null;

        if (topicId) {
            topicDoc = await StudyTopic.findOne({ _id: topicId, user: req.user._id });
            if (topicDoc) {
                name = topicDoc.name;
                courseName = topicDoc.course || courseName;
                difficulty = topicDoc.difficulty;
                reviewLevel = topicDoc.reviewLevel;
            }
        }

        if (!name) {
            return res.status(400).json({ message: 'Please provide either a topicId or a topicName.' });
        }

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        const sendEvent = (event, payload) => {
            res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
        };

        const forceRefresh = req.query.refresh === 'true' || refresh === true;
        if (!forceRefresh && topicDoc?.cachedLesson?.status === 'online') {
            sendEvent('lesson', topicDoc.cachedLesson);
            return res.end();
        }

        let tokenCount = 0;
        const lesson = await streamTopicLesson(name, courseName, difficulty, reviewLevel, (chunk) => {
            tokenCount += 1;
            sendEvent('chunk', { chunk, tokenCount });
        });

        if (topicDoc && lesson?.status === 'online') {
            topicDoc.cachedLesson = lesson;
            topicDoc.cachedLessonAt = new Date();
            await topicDoc.save().catch(() => {});
        }

        sendEvent('lesson', lesson);
        res.end();
    } catch (error) {
        if (!res.headersSent) {
            return res.status(500).json({ message: 'Error streaming lesson', error: error.message });
        }
        res.write(`event: error\ndata: ${JSON.stringify({ message: error.message })}\n\n`);
        res.end();
    }
};

// @desc    Ask a follow-up question or doubt to the local model
// @route   POST /api/tutor/ask or POST /api/tutor/doubt
// @access  Private
const askQuestion = async (req, res) => {
    try {
        const { topicName, question, doubt, course } = req.body;
        const queryText = (question || doubt || '').trim();

        if (!topicName || !queryText) {
            return res.status(400).json({ message: 'Please provide both topicName and a question/doubt.' });
        }

        const reply = await answerTopicQuestion(topicName, queryText, course || 'General');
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
        const { topicId, question, studentAnswer, userAnswer, rating } = req.body;

        const topic = await StudyTopic.findOne({ _id: topicId, user: req.user._id });
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found or unauthorized.' });
        }

        let score = Number(rating);
        let feedback = '';
        let idealAnswer = '';
        const submittedText = (studentAnswer || userAnswer || '').trim();

        if (submittedText) {
            // Student submitted written recall text -> evaluate using local AI model
            const evaluation = await gradeStudentAnswer(topic.name, question || topic.name, submittedText);
            score = evaluation.grade;
            feedback = evaluation.feedback;
            idealAnswer = evaluation.idealAnswer;
        } else if (!score || isNaN(score) || score < 1 || score > 5) {
            return res.status(400).json({ message: 'Please provide either studentAnswer or a valid rating between 1 and 5.' });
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
            message: `Quiz evaluated by AI (${score}/5). Next review scheduled for ${topic.nextReviewDate.toLocaleDateString()} (in ${topic.interval} days).`,
            grade: score,
            feedback: feedback || `Recorded recall rating: ${score}/5`,
            idealAnswer,
            nextReviewDate: topic.nextReviewDate,
            intervalDays: topic.interval,
            reviewLevel: topic.reviewLevel,
            sm2Calculations: {
                intervalDays: topic.interval,
                newEaseFactor: topic.easeFactor,
                reviewLevel: topic.reviewLevel
            },
            topic
        });
    } catch (error) {
        res.status(500).json({ message: 'Error grading quiz', error: error.message });
    }
};

// @desc    Get dynamic active-recall quiz question from AI model (persisted in MongoDB)
// @route   POST /api/tutor/quiz-question
// @access  Private
const getQuizQuestion = async (req, res) => {
    let resolvedName = req.body?.topicName || 'this topic';
    try {
        const { topicId, topicName, course, difficulty } = req.body;
        let name = topicName;
        let courseName = course || 'General';
        let diff = Number(difficulty) || 3;
        let topicDoc = null;

        if (topicId) {
            topicDoc = await StudyTopic.findOne({ _id: topicId, user: req.user._id });
            if (topicDoc) {
                name = topicDoc.name;
                resolvedName = topicDoc.name;
                courseName = topicDoc.course || courseName;
                diff = topicDoc.difficulty || diff;
            }
        }

        if (!name) {
            return res.status(400).json({ message: 'Please provide either topicId or topicName.' });
        }

        const forceRefresh = req.query.refresh === 'true' || req.body?.refresh === true;
        if (!forceRefresh && topicDoc?.cachedQuiz?.status === 'online') {
            return res.status(200).json(topicDoc.cachedQuiz);
        }

        const quizData = await generateActiveRecallQuestion(name, courseName, diff, forceRefresh);

        if (topicDoc && quizData?.status === 'online') {
            topicDoc.cachedQuiz = quizData;
            topicDoc.cachedQuizAt = new Date();
            await topicDoc.save().catch(() => {});
        }

        res.status(200).json(quizData);
    } catch (error) {
        console.error('Quiz generation error:', error.message);
        res.status(503).json({
            message: `Unable to generate recall questions for "${resolvedName}". AI Tutor (Gemini / Ollama) is offline or timed out.`,
            error: error.message
        });
    }
};

// @desc    Check AI tutor availability (Gemini API or local Ollama) and active model
// @route   GET /api/tutor/status
// @access  Private
const getTutorStatus = async (req, res) => {
    try {
        const geminiKey = process.env.GEMINI_API_KEY?.trim();
        if (geminiKey && process.env.AI_PROVIDER !== 'ollama') {
            const rawModel = process.env.GEMINI_MODEL?.trim();
            const geminiModel = (!rawModel || ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'].includes(rawModel))
                ? 'gemini-3.5-flash-lite'
                : rawModel;
            return res.status(200).json({
                online: true,
                provider: 'gemini',
                host: 'generativelanguage.googleapis.com',
                activeModel: geminiModel,
                modelInstalled: true,
                models: [geminiModel]
            });
        }

        const ollamaHost = process.env.OLLAMA_HOST || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
        const modelName = process.env.OLLAMA_MODEL || 'qwen2.5:3b';

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 2000);
        const tagsRes = await fetch(`${ollamaHost}/api/tags`, { signal: controller.signal });
        clearTimeout(timeout);

        if (tagsRes.ok) {
            const data = await tagsRes.json();
            const models = (data.models || []).map(m => m.name);
            const modelLoaded = models.some(m => m === modelName || m.startsWith(modelName));
            return res.status(200).json({
                online: true,
                provider: 'ollama',
                host: ollamaHost,
                activeModel: modelName,
                modelInstalled: modelLoaded,
                models
            });
        }
        return res.status(200).json({
            online: false,
            provider: 'ollama',
            host: ollamaHost,
            activeModel: modelName,
            message: 'Ollama service responded with error status'
        });
    } catch (err) {
        return res.status(200).json({
            online: false,
            provider: 'ollama',
            host: process.env.OLLAMA_HOST || 'http://127.0.0.1:11434',
            activeModel: process.env.OLLAMA_MODEL || 'qwen2.5:3b',
            error: err.message
        });
    }
};

module.exports = {
    explainTopic,
    explainTopicStream,
    askQuestion,
    gradeQuizAttempt,
    getQuizQuestion,
    getTutorStatus
};
