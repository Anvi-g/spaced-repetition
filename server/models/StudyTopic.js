const mongoose = require('mongoose');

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
        // Priority Score = marks / difficulty (higher = study first)
        priorityScore: {
            type: Number,
            default: function () {
                return parseFloat((this.marks / this.difficulty).toFixed(2));
            }
        },
        // --- Spaced Repetition (SM-2) Parameters ---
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
            default: 0 // Interval in days (0 = review today)
        },
        easeFactor: {
            type: Number,
            default: 2.5,
            min: 1.3
        },
        nextReviewDate: {
            type: Date,
            default: Date.now,
            index: true // Indexed for quick "today's pending reviews" queries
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
        // Tracks past quiz attempts & reviews
        reviewHistory: [
            {
                reviewedAt: { type: Date, default: Date.now },
                rating: { type: Number, required: true }, // 1 to 5
                intervalDays: { type: Number, required: true }
            }
        ]
    },
    {
        timestamps: true
    }
);

// Pre-save hook: auto-recalculate priorityScore whenever marks or difficulty changes
studyTopicSchema.pre('save', function (next) {
    if (this.isModified('marks') || this.isModified('difficulty')) {
        this.priorityScore = parseFloat((this.marks / this.difficulty).toFixed(2));
    }
    next();
});

module.exports = mongoose.model('StudyTopic', studyTopicSchema);
