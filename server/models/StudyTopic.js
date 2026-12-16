const mongoose = require('mongoose');
const { computePriorityScore } = require('../utils/priorityEngine');

const studyTopicSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true // Fast lookup of a student's specific topics
        },
        name: {
            type: String,
            required: [true, 'Topic name is required'],
            trim: true
        },
        marks: {
            type: Number,
            required: [true, 'Weightage/marks is required'],
            min: [1, 'Marks must be at least 1']
        },
        course: {
            type: String,
            default: 'General',
            trim: true,
            index: true
        },
        module: {
            type: String,
            default: 'Core Syllabus',
            trim: true
        },
        sourceFile: {
            type: String,
            default: null,
            trim: true
        },
        difficulty: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            default: 3
        },
        // Flag for topics student flagged as weak
        isWeakArea: {
            type: Boolean,
            default: false,
            index: true
        },
        // Priority score (weightage * difficultyFactor * weakMultiplier * recallUrgency)
        priorityScore: {
            type: Number,
            default: function () {
                return computePriorityScore({
                    marks: this.marks,
                    difficulty: this.difficulty,
                    isWeakArea: this.isWeakArea,
                    repetition: this.repetition,
                    easeFactor: this.easeFactor,
                    lastConfidenceScore: this.lastConfidenceScore
                });
            }
        },
        // SM-2 parameters
        reviewLevel: {
            type: Number,
            default: 0,
            min: 0,
            max: 6
        },
        repetition: {
            type: Number,
            default: 0
        },
        interval: {
            type: Number,
            default: 0
        },
        easeFactor: {
            type: Number,
            default: 2.5,
            min: 1.3
        },
        nextReviewDate: {
            type: Date,
            default: Date.now,
            index: true
        },
        lastReviewedAt: {
            type: Date,
            default: null
        },
        lastConfidenceScore: {
            type: Number,
            min: 1,
            max: 5,
            default: null
        },
        // Review history logs
        reviewHistory: [
            {
                reviewedAt: { type: Date, default: Date.now },
                rating: { type: Number, required: true },
                intervalDays: { type: Number, required: true }
            }
        ],
        // Persisted AI tutor caches so lessons & MCQs survive server restarts
        cachedLesson: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        cachedLessonAt: {
            type: Date,
            default: null
        },
        cachedQuiz: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        cachedQuizAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Compound indexes for fast per-user priority sorting, due-today queries, and course filtering
studyTopicSchema.index({ user: 1, priorityScore: -1 });
studyTopicSchema.index({ user: 1, nextReviewDate: 1 });
studyTopicSchema.index({ user: 1, course: 1 });

// Recalculate priority score automatically before saving
studyTopicSchema.pre('save', function (next) {
    if (
        this.isModified('marks') ||
        this.isModified('difficulty') ||
        this.isModified('isWeakArea') ||
        this.isModified('repetition') ||
        this.isModified('easeFactor') ||
        this.isModified('lastConfidenceScore')
    ) {
        this.priorityScore = computePriorityScore({
            marks: this.marks,
            difficulty: this.difficulty,
            isWeakArea: this.isWeakArea,
            repetition: this.repetition,
            easeFactor: this.easeFactor,
            lastConfidenceScore: this.lastConfidenceScore
        });
    }
    next();
});

module.exports = mongoose.model('StudyTopic', studyTopicSchema);
