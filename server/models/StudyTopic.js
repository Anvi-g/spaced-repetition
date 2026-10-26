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
        // Flag for topics student flagged as weak
        isWeakArea: {
            type: Boolean,
            default: false,
            index: true
        },
        // Priority score (marks / difficulty, boosted if weak area)
        priorityScore: {
            type: Number,
            default: function () {
                const base = this.marks / (this.difficulty || 3);
                return parseFloat((this.isWeakArea ? base * 1.5 : base).toFixed(2));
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
        ]
    },
    {
        timestamps: true
    }
);

// Recalculate priority score before saving
studyTopicSchema.pre('save', function (next) {
    if (this.isModified('marks') || this.isModified('difficulty') || this.isModified('isWeakArea')) {
        const base = this.marks / (this.difficulty || 3);
        this.priorityScore = parseFloat((this.isWeakArea ? base * 1.5 : base).toFixed(2));
    }
    next();
});

module.exports = mongoose.model('StudyTopic', studyTopicSchema);
