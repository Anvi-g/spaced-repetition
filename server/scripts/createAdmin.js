#!/usr/bin/env node
require('dotenv').config({ path: __dirname + '/../.env' });
const mongoose = require('mongoose');
const User = require('../models/User');

async function createAdmin() {
    const email = (process.argv[2] || 'admin@studymatrix.com').trim().toLowerCase();
    const password = process.argv[3] || 'admin123456';
    const name = process.argv[4] || 'System Administrator';

    if (!email || !password) {
        console.error('Usage: node scripts/createAdmin.js [email] [password] [name]');
        process.exit(1);
    }

    if (password.length < 6) {
        console.error('Password must be at least 6 characters long.');
        process.exit(1);
    }

    const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/study_matrix';

    try {
        await mongoose.connect(mongoUri);
        console.log(`Connected to MongoDB at ${mongoUri}`);

        let user = await User.findOne({ email });

        if (user) {
            console.log(`User found with email "${email}". Updating role to 'admin' and updating password...`);
            user.role = 'admin';
            user.password = password; // pre-save hook will re-hash it
            if (name) user.name = name;
            await user.save();
            console.log(`✅ Admin user updated successfully!`);
        } else {
            console.log(`Creating new administrator account for "${email}"...`);
            user = await User.create({
                name,
                email,
                password,
                role: 'admin'
            });
            console.log(`✅ Admin user created successfully!`);
        }

        console.log('\n--- Admin Credentials ---');
        console.log(`Email:    ${user.email}`);
        console.log(`Password: ${password}`);
        console.log(`Name:     ${user.name}`);
        console.log(`Role:     ${user.role}`);
        console.log('-------------------------\n');

        await mongoose.disconnect();
        process.exit(0);
    } catch (err) {
        console.error('❌ Failed to create/update admin user:', err.message);
        process.exit(1);
    }
}

createAdmin();
