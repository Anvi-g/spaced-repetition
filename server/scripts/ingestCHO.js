#!/usr/bin/env node
require('dotenv').config({ path: __dirname + '/../.env' });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { parsePdfSyllabus } = require('../utils/syllabusParser');
const { computePriorityScore } = require('../utils/priorityEngine');
const StudyTopic = require('../models/StudyTopic');
const User = require('../models/User');

const extractCourseFromFilename = (fileName) => {
    if (!fileName) return 'General Course';
    let clean = fileName.replace(/\.pdf$/i, '').replace(/^CHO[_\s]+/i, '');
    const parts = clean.split('_');
    if (parts.length > 0 && parts[0].trim()) {
        const title = parts[0].trim();
        if (title.toUpperCase() === 'CNDC') return 'Computer Networks & Data Comm (CNDC)';
        if (title.toUpperCase() === 'DNN') return 'Deep Neural Networks (DNN)';
        if (title.toUpperCase() === 'NALR') return 'NALR';
        return title;
    }
    return 'General Course';
};

async function run() {
    const filePath = process.argv[2];
    const userEmail = process.argv[3] || 'gogia.413ana@gmail.com';

    if (!filePath || !fs.existsSync(filePath)) {
        console.error('❌ Usage: node scripts/ingestCHO.js <path-to-pdf> [user-email]');
        process.exit(1);
    }

    const baseName = path.basename(filePath);
    const courseName = extractCourseFromFilename(baseName);

    console.log(`🔌 Connecting to MongoDB at ${process.env.MONGO_URI}...`);
    await mongoose.connect(process.env.MONGO_URI);

    const user = await User.findOne({ email: userEmail.toLowerCase() });
    if (!user) {
        console.error(`❌ User with email "${userEmail}" not found in database.`);
        process.exit(1);
    }

    console.log(`📄 Reading and Parsing PDF: "${baseName}" (${courseName})...`);
    const buffer = fs.readFileSync(filePath);
    const { totalPages, topics } = await parsePdfSyllabus(buffer);
    console.log(`✅ Parsed ${totalPages} pages. Found ${topics.length} topics.`);

    const existing = await StudyTopic.find({ user: user._id });
    const existingSet = new Set(existing.map(t => t.name.toLowerCase()));

    const toInsert = [];
    for (const t of topics) {
        if (!existingSet.has(t.name.toLowerCase())) {
            const marks = t.weightage || 10;
            const diff = t.suggestedDifficulty || 3;
            toInsert.push({
                user: user._id,
                name: t.name,
                course: courseName,
                module: t.unit || t.module || 'Core Syllabus',
                sourceFile: baseName,
                marks,
                difficulty: diff,
                priorityScore: computePriorityScore({ marks, difficulty: diff, isWeakArea: false, repetition: 0 }),
                nextReviewDate: new Date()
            });
            existingSet.add(t.name.toLowerCase());
        }
    }

    if (toInsert.length === 0) {
        console.log(`ℹ️ All topics from "${baseName}" already exist in ${user.name}'s matrix.`);
    } else {
        await StudyTopic.insertMany(toInsert);
        console.log(`🎉 Successfully imported ${toInsert.length} new topics for "${courseName}" into ${user.name}'s study matrix!`);
    }

    await mongoose.disconnect();
    console.log('🏁 Done.');
}

run().catch(err => {
    console.error('❌ Ingestion Error:', err.message);
    process.exit(1);
});
