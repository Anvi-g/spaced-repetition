#!/usr/bin/env node
require('dotenv').config({ path: __dirname + '/../.env' });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const User = require('../models/User');
const StudyTopic = require('../models/StudyTopic');

async function syncData() {
    const dataDir = path.join(__dirname, '../../data');
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbDir = path.join(dataDir, 'db');
    if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
    }

    const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/study_matrix';
    await mongoose.connect(mongoUri);

    const users = await User.find({}).lean();
    const topics = await StudyTopic.find({}).lean();

    fs.writeFileSync(path.join(dataDir, 'users.json'), JSON.stringify(users, null, 2));
    fs.writeFileSync(path.join(dataDir, 'studytopics.json'), JSON.stringify(topics, null, 2));

    console.log(`✅ Synced ${users.length} users and ${topics.length} study topics to data/`);
    await mongoose.disconnect();
}

syncData().catch((err) => {
    console.error('Error syncing data:', err);
    process.exit(1);
});
