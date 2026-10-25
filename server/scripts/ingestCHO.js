#!/usr/bin/env node
require('dotenv').config({ path: __dirname + '/../.env' });
const fs = require('fs');
const mongoose = require('mongoose');
const { parsePdfSyllabus } = require('../utils/syllabusParser');
const StudyTopic = require('../models/StudyTopic');
const User = require('../models/User');

async function run() {
    const filePath = process.argv[2];
    const userEmail = process.argv[3] || 'anvi@study.dev';

    if (!filePath || !fs.existsSync(filePath)) {
        console.error('❌ Usage: node scripts/ingestCHO.js <path-to-pdf> [user-email]');
        process.exit(1);
    }

    console.log(`🔌 Connecting to MongoDB at ${process.env.MONGO_URI}...`);
    await mongoose.connect(process.env.MONGO_URI);

    const user = await User.findOne({ email: userEmail.toLowerCase() });
    if (!user) {
        console.error(`❌ User with email "${userEmail}" not found in database.`);
        process.exit(1);
    }

    console.log(`📄 Reading and Parsing PDF: "${filePath}"...`);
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
                marks,
                difficulty: diff,
                priorityScore: parseFloat((marks / diff).toFixed(2)),
                nextReviewDate: new Date()
            });
            existingSet.add(t.name.toLowerCase());
        }
    }

    if (toInsert.length === 0) {
        console.log('ℹ️ All topics from this CHO already exist in your matrix.');
    } else {
        await StudyTopic.insertMany(toInsert);
        console.log(`🎉 Successfully imported ${toInsert.length} new topics into ${user.name}'s study matrix!`);
    }

    await mongoose.disconnect();
    console.log('🏁 Done.');
}

run().catch(err => {
    console.error('❌ Ingestion Error:', err.message);
    process.exit(1);
});
