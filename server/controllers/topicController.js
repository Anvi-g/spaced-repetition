const StudyTopic = require('../models/StudyTopic');
const { calculateNextReview } = require('../utils/spacedRepetition');

// @desc    Get all topics for the authenticated user (sorted by priority score)
// @route   GET /api/topics
// @access  Private
const getTopics = async (req, res) => {
    try {
        const { course } = req.query;
        const filter = { user: req.user._id };
        if (course && course !== 'All') {
            filter.course = course;
        }

        const topics = await StudyTopic.find(filter).sort({ priorityScore: -1 });
        res.status(200).json({ count: topics.length, topics });
    } catch (error) {
        res.status(500).json({ message: 'Error retrieving topics', error: error.message });
    }
};

// @desc    Get today's pending reviews (nextReviewDate <= current time / end of today)
// @route   GET /api/topics/today
// @access  Private
const getTodayReviews = async (req, res) => {
    try {
        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        const pendingTopics = await StudyTopic.find({
            user: req.user._id,
            nextReviewDate: { $lte: endOfDay }
        }).sort({ priorityScore: -1 });

        res.status(200).json({
            count: pendingTopics.length,
            topics: pendingTopics
        });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching today reviews', error: error.message });
    }
};

// @desc    Create a single new study topic
// @route   POST /api/topics
// @access  Private
const createTopic = async (req, res) => {
    try {
        const { name, marks, difficulty, course, module } = req.body;

        if (!name || marks === undefined) {
            return res.status(400).json({ message: 'Please provide topic name and marks.' });
        }

        // Prevent duplicate topic names for the same user
        const existing = await StudyTopic.findOne({
            user: req.user._id,
            name: { $regex: new RegExp(`^${name.trim()}$`, 'i') }
        });

        if (existing) {
            return res.status(400).json({ message: 'A topic with this name already exists in your plan.' });
        }

        const diff = Number(difficulty) || 3;
        const priorityScore = parseFloat((Number(marks) / diff).toFixed(2));

        const topic = await StudyTopic.create({
            user: req.user._id,
            name: name.trim(),
            course: course?.trim() || 'General',
            module: module?.trim() || 'Core Syllabus',
            marks: Number(marks),
            difficulty: diff,
            priorityScore,
            nextReviewDate: new Date() // Available immediately for first study
        });

        res.status(201).json({ message: 'Topic created successfully', topic });
    } catch (error) {
        res.status(500).json({ message: 'Error creating topic', error: error.message });
    }
};

// @desc    Bulk create/import topics from syllabus template
// @route   POST /api/topics/bulk
// @access  Private
const bulkCreateTopics = async (req, res) => {
    try {
        const { topics, course: defaultCourse, sourceFile } = req.body; // Expects an array of { name, weightage }

        if (!Array.isArray(topics) || topics.length === 0) {
            return res.status(400).json({ message: 'Please provide an array of topics to import.' });
        }

        const existingTopics = await StudyTopic.find({ user: req.user._id });
        const existingNames = new Set(existingTopics.map(t => t.name.toLowerCase()));

        const docsToInsert = [];
        for (const item of topics) {
            if (!item.name || existingNames.has(item.name.toLowerCase())) continue;
            
            const marks = Number(item.weightage || item.marks || 10);
            const difficulty = Number(item.difficulty || item.suggestedDifficulty || 3);
            const courseName = item.course || defaultCourse || 'General';

            docsToInsert.push({
                user: req.user._id,
                name: item.name.trim(),
                course: courseName,
                module: item.module || item.unit || 'Core Syllabus',
                sourceFile: item.sourceFile || sourceFile || null,
                marks,
                difficulty,
                priorityScore: parseFloat((marks / difficulty).toFixed(2)),
                nextReviewDate: new Date()
            });
            existingNames.add(item.name.toLowerCase());
        }

        if (docsToInsert.length === 0) {
            return res.status(200).json({ message: 'All selected topics already exist in your matrix.', insertedCount: 0 });
        }

        const createdTopics = await StudyTopic.insertMany(docsToInsert);
        res.status(201).json({
            message: `Successfully imported ${createdTopics.length} topics`,
            insertedCount: createdTopics.length,
            topics: createdTopics
        });
    } catch (error) {
        res.status(500).json({ message: 'Error during bulk import', error: error.message });
    }
};

// @desc    Update review status with confidence score (Runs Spaced-Repetition SM-2 on Server)
// @route   PUT /api/topics/:id/review
// @access  Private
const updateTopicReview = async (req, res) => {
    try {
        const { id } = req.params;
        const rawRating = req.body.rating ?? req.body.quality ?? req.body.score;
        const rating = Number(rawRating);

        if (!rawRating || isNaN(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ message: 'Please provide a valid confidence rating between 1 and 5.' });
        }

        const topic = await StudyTopic.findOne({ _id: id, user: req.user._id });

        if (!topic) {
            return res.status(404).json({ message: 'Topic not found or unauthorized.' });
        }

        // Run server-side spaced repetition calculation
        const calculation = calculateNextReview(
            {
                repetition: topic.repetition,
                interval: topic.interval,
                easeFactor: topic.easeFactor
            },
            rating
        );

        // Update topic fields
        topic.repetition = calculation.repetition;
        topic.interval = calculation.interval;
        topic.easeFactor = calculation.easeFactor;
        topic.reviewLevel = calculation.reviewLevel;
        topic.nextReviewDate = calculation.nextReviewDate;
        topic.lastReviewedAt = new Date();
        topic.lastConfidenceScore = Number(rating);

        // Append to history array for analytics
        topic.reviewHistory.push({
            reviewedAt: topic.lastReviewedAt,
            rating: Number(rating),
            intervalDays: calculation.interval
        });

        await topic.save();

        res.status(200).json({
            message: 'Review recorded and next review date calculated successfully',
            nextReviewDate: topic.nextReviewDate,
            intervalDays: topic.interval,
            reviewLevel: topic.reviewLevel,
            sm2Calculations: {
                intervalDays: topic.interval,
                newEaseFactor: topic.easeFactor,
                reviewLevel: topic.reviewLevel,
                nextReviewDate: topic.nextReviewDate
            },
            topic
        });
    } catch (error) {
        res.status(500).json({ message: 'Error processing review', error: error.message });
    }
};

// @desc    Update difficulty rating after a study session
// @route   PUT /api/topics/:id/difficulty
// @access  Private
const updateTopicDifficulty = async (req, res) => {
    try {
        const { id } = req.params;
        const { difficulty } = req.body;

        const diff = Number(difficulty);
        if (!diff || diff < 1 || diff > 5) {
            return res.status(400).json({ message: 'Difficulty must be a number between 1 and 5.' });
        }

        const topic = await StudyTopic.findOne({ _id: id, user: req.user._id });
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found or unauthorized.' });
        }

        topic.difficulty = diff;
        topic.priorityScore = parseFloat((topic.marks / diff).toFixed(2));
        await topic.save();

        res.status(200).json({
            message: 'Difficulty updated and priority score recalculated',
            topic
        });
    } catch (error) {
        res.status(500).json({ message: 'Error updating difficulty', error: error.message });
    }
};

// @desc    Delete a study topic
// @route   DELETE /api/topics/:id
// @access  Private
const deleteTopic = async (req, res) => {
    try {
        const { id } = req.params;
        const topic = await StudyTopic.findOneAndDelete({ _id: id, user: req.user._id });

        if (!topic) {
            return res.status(404).json({ message: 'Topic not found or unauthorized.' });
        }

        res.status(200).json({ message: 'Topic removed successfully', id });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting topic', error: error.message });
    }
};

// @desc    Bulk delete multiple study topics
// @route   DELETE /api/topics/bulk
// @access  Private
const bulkDeleteTopics = async (req, res) => {
    try {
        const { topicIds } = req.body;
        if (!Array.isArray(topicIds) || topicIds.length === 0) {
            return res.status(400).json({ message: 'Please provide an array of topicIds to delete.' });
        }

        const result = await StudyTopic.deleteMany({
            _id: { $in: topicIds },
            user: req.user._id
        });

        res.status(200).json({
            message: `Successfully deleted ${result.deletedCount} topics`,
            deletedCount: result.deletedCount,
            deletedIds: topicIds
        });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting topics in bulk', error: error.message });
    }
};

// @desc    Delete all topics belonging to an entire course / CHO handout
// @route   DELETE /api/topics/course/:courseName
// @access  Private
const deleteCourseTopics = async (req, res) => {
    try {
        const { courseName } = req.params;
        if (!courseName) {
            return res.status(400).json({ message: 'Please provide a valid course name.' });
        }

        const decodedCourse = decodeURIComponent(courseName);
        const result = await StudyTopic.deleteMany({
            course: decodedCourse,
            user: req.user._id
        });

        res.status(200).json({
            message: `Successfully deleted all ${result.deletedCount} topics from "${decodedCourse}"`,
            deletedCount: result.deletedCount,
            course: decodedCourse
        });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting course topics', error: error.message });
    }
};

module.exports = {
    getTopics,
    getTodayReviews,
    createTopic,
    bulkCreateTopics,
    updateTopicReview,
    updateTopicDifficulty,
    deleteTopic,
    bulkDeleteTopics,
    deleteCourseTopics
};
