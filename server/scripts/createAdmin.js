#!/usr/bin/env node
/**
 * Admin Account Generator / Promoter Script for Study Matrix
 * Usage:
 *   node scripts/createAdmin.js
 *   node scripts/createAdmin.js <email> <password> <name>
 */

require('dotenv').config({ path: __dirname + '/../.env' });
const mongoose = require('mongoose');
const User = require('../models/User');

async function createOrPromoteAdmin() {
    const email = (process.argv[2] || 'admin@studymatrix.com').trim().toLowerCase();
    const password = process.argv[3] || 'Admin@123456';
    const name = process.argv[4] || 'System Administrator';

    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log(' Connected to MongoDB:', process.env.MONGO_URI);

        let user = await User.findOne({ email }).select('+password');

        if (user) {
            console.log(` Found existing user with email: ${email}`);
            user.role = 'admin';
            user.name = name || user.name;
            if (process.argv[3]) {
                user.password = password; // Will be hashed by pre('save') hook
            }
            await user.save();
            console.log(` Successfully promoted "${user.name}" (${user.email}) to Administrator!`);
        } else {
            console.log(` Creating new administrator account...`);
            user = await User.create({
                name,
                email,
                password,
                role: 'admin'
            });
            console.log(` Successfully created new Administrator:`);
            console.log(`   - Name:     ${user.name}`);
            console.log(`   - Email:    ${user.email}`);
            console.log(`   - Password: ${password}`);
            console.log(`   - Role:     ${user.role}`);
        }

        console.log('\nYou can now log in with these credentials at http://localhost:5173/login');
        process.exit(0);
    } catch (err) {
        console.error('❌ Failed to create/promote admin user:', err.message);
        process.exit(1);
    }
}

createOrPromoteAdmin();
