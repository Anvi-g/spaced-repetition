const mongoose = require('mongoose');
const StudyTopic = require('../models/StudyTopic');
const { calculateNextReview } = require('../utils/spacedRepetition');
const { computePriorityScore } = require('../utils/priorityEngine');

const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Get all user topics sorted by priority (supports optional pagination via ?page=&limit=)
const getTopics = async (req, res) => {
    try {
        const { course, page, limit } = req.query;
        const filter = { user: req.user._id };
        if (course && course !== 'All') {
            filter.course = course;
        }

        const hasPagination = page !== undefined || limit !== undefined;
        if (hasPagination) {
            const pageNum = Math.max(1, parseInt(page, 10) || 1);
            const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
            const skip = (pageNum - 1) * limitNum;

            const [topics, total] = await Promise.all([
                StudyTopic.find(filter).sort({ priorityScore: -1 }).skip(skip).limit(limitNum),
                StudyTopic.countDocuments(filter)
            ]);

            return res.status(200).json({
                count: topics.length,
                total,
                page: pageNum,
                totalPages: Math.max(1, Math.ceil(total / limitNum)),
                topics
            });
        }

        const topics = await StudyTopic.find(filter).sort({ priorityScore: -1 });
        res.status(200).json({ count: topics.length, topics });
    } catch (error) {
        res.status(500).json({ message: 'Error retrieving topics', error: error.message });
    }
};

// Get pending reviews for today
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

// Create a new study topic
const createTopic = async (req, res) => {
    try {
        const { name, marks, difficulty, course, module, isWeakArea } = req.body;
        const cleanName = typeof name === 'string' ? name.trim() : '';

        if (!cleanName || marks === undefined) {
            return res.status(400).json({ message: 'Please provide topic name and marks.' });
        }

        const parsedMarks = Number(marks);
        if (!Number.isFinite(parsedMarks) || parsedMarks < 1) {
            return res.status(400).json({ message: 'Marks must be a number of at least 1.' });
        }

        const weakFlag = Boolean(isWeakArea);
        const requestedDiff = difficulty !== undefined ? Number(difficulty) : weakFlag ? 4 : 3;
        if (!Number.isFinite(requestedDiff) || requestedDiff < 1 || requestedDiff > 5) {
            return res.status(400).json({ message: 'Difficulty must be a number between 1 and 5.' });
        }
        const diff = weakFlag ? Math.max(4, requestedDiff) : requestedDiff;

        // Prevent duplicate topic names for the same user (regex-safe)
        const existing = await StudyTopic.findOne({
            user: req.user._id,
            name: { $regex: new RegExp(`^${escapeRegExp(cleanName)}$`, 'i') }
        });

        if (existing) {
            return res.status(400).json({ message: 'A topic with this name already exists in your plan.' });
        }

        const priorityScore = computePriorityScore({
            marks: parsedMarks,
            difficulty: diff,
            isWeakArea: weakFlag,
            repetition: 0
        });

        const topic = await StudyTopic.create({
            user: req.user._id,
            name: cleanName,
            course: course?.trim() || 'General',
            module: module?.trim() || 'Core Syllabus',
            marks: parsedMarks,
            difficulty: diff,
            isWeakArea: weakFlag,
            priorityScore,
            nextReviewDate: new Date() // Available immediately for first study
        });

        res.status(201).json({ message: 'Topic created successfully', topic });
    } catch (error) {
        res.status(500).json({ message: 'Error creating topic', error: error.message });
    }
};

// Bulk import topics from syllabus checklist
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

            const isWeakArea = Boolean(item.isWeakArea);
            const difficulty = isWeakArea ? Math.max(4, Number(item.difficulty || 4)) : Number(item.difficulty || item.suggestedDifficulty || 3);
            const marks = Math.max(1, Number(item.weightage || item.marks || 10));
            const courseName = item.course || defaultCourse || 'General';

            docsToInsert.push({
                user: req.user._id,
                name: item.name.trim(),
                course: courseName,
                module: item.module || item.unit || 'Core Syllabus',
                sourceFile: item.sourceFile || sourceFile || null,
                marks,
                difficulty,
                isWeakArea,
                priorityScore: computePriorityScore({
                    marks,
                    difficulty,
                    isWeakArea,
                    repetition: 0
                }),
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

// Toggle weak area flag on a topic
const toggleWeakArea = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid topic ID.' });
        }
        const topic = await StudyTopic.findOne({ _id: id, user: req.user._id });
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found or unauthorized.' });
        }

        topic.isWeakArea = !topic.isWeakArea;
        if (topic.isWeakArea && topic.difficulty < 4) {
            topic.difficulty = 4;
        }
        await topic.save();

        res.status(200).json({
            message: `Topic marked as ${topic.isWeakArea ? 'weak area (prioritized)' : 'standard'}`,
            topic
        });
    } catch (error) {
        res.status(500).json({ message: 'Error toggling weak area', error: error.message });
    }
};

// Process SM-2 spaced repetition review
const updateTopicReview = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid topic ID.' });
        }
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

// Update topic difficulty and priority score
const updateTopicDifficulty = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid topic ID.' });
        }
        const { difficulty } = req.body;

        const diff = Number(difficulty);
        if (!Number.isFinite(diff) || diff < 1 || diff > 5) {
            return res.status(400).json({ message: 'Difficulty must be a number between 1 and 5.' });
        }

        const topic = await StudyTopic.findOne({ _id: id, user: req.user._id });
        if (!topic) {
            return res.status(404).json({ message: 'Topic not found or unauthorized.' });
        }

        topic.difficulty = diff;
        topic.priorityScore = computePriorityScore({
            marks: topic.marks,
            difficulty: diff,
            isWeakArea: topic.isWeakArea,
            repetition: topic.repetition,
            easeFactor: topic.easeFactor,
            lastConfidenceScore: topic.lastConfidenceScore
        });
        await topic.save();

        res.status(200).json({
            message: 'Difficulty updated and priority score recalculated',
            topic
        });
    } catch (error) {
        res.status(500).json({ message: 'Error updating difficulty', error: error.message });
    }
};

// Delete a study topic
const deleteTopic = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid topic ID.' });
        }
        const topic = await StudyTopic.findOneAndDelete({ _id: id, user: req.user._id });

        if (!topic) {
            return res.status(404).json({ message: 'Topic not found or unauthorized.' });
        }

        res.status(200).json({ message: 'Topic removed successfully', id });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting topic', error: error.message });
    }
};

// Bulk delete topics
const bulkDeleteTopics = async (req, res) => {
    try {
        const { topicIds } = req.body;
        if (!Array.isArray(topicIds) || topicIds.length === 0) {
            return res.status(400).json({ message: 'Please provide an array of topicIds to delete.' });
        }

        const validIds = topicIds.filter((id) => mongoose.isValidObjectId(id));
        if (validIds.length === 0) {
            return res.status(400).json({ message: 'Please provide valid topic IDs to delete.' });
        }

        const result = await StudyTopic.deleteMany({
            _id: { $in: validIds },
            user: req.user._id
        });

        res.status(200).json({
            message: `Successfully deleted ${result.deletedCount} topics`,
            deletedCount: result.deletedCount,
            deletedIds: validIds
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

// Batch-set weak areas (e.g. from user weak-area onboarding check-in) and recalculate priorities
const batchUpdateWeakAreas = async (req, res) => {
    try {
        const { weakTopicIds } = req.body;
        if (!Array.isArray(weakTopicIds)) {
            return res.status(400).json({ message: 'Please provide an array of weakTopicIds.' });
        }

        const weakSet = new Set(
            weakTopicIds.filter((id) => mongoose.isValidObjectId(id)).map((id) => String(id))
        );

        const userTopics = await StudyTopic.find({ user: req.user._id });
        const updatedTopics = [];

        for (const topic of userTopics) {
            const shouldBeWeak = weakSet.has(String(topic._id));
            if (topic.isWeakArea !== shouldBeWeak) {
                topic.isWeakArea = shouldBeWeak;
                if (shouldBeWeak && topic.difficulty < 4) {
                    topic.difficulty = 4;
                }
                await topic.save();
            }
            updatedTopics.push(topic);
        }

        updatedTopics.sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0));

        res.status(200).json({
            message: `Updated ${weakSet.size} weak area topic(s) and recalculated priorities.`,
            weakCount: weakSet.size,
            topics: updatedTopics
        });
    } catch (error) {
        res.status(500).json({ message: 'Error updating weak areas', error: error.message });
    }
};

module.exports = {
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
};
