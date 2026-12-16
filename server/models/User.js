const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Please provide a name'],
            trim: true,
            maxlength: [50, 'Name cannot exceed 50 characters']
        },
        email: {
            type: String,
            required: [true, 'Please provide an email address'],
            unique: true,
            trim: true,
            lowercase: true,
            match: [
                /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
                'Please provide a valid email address'
            ]
        },
        password: {
            type: String,
            required: [true, 'Please provide a password'],
            minlength: [6, 'Password must be at least 6 characters'],
            select: false // Exclude password from query results by default
        },
        role: {
            type: String,
            enum: ['student', 'admin'],
            default: 'student'
        },
        resetPasswordToken: {
            type: String,
            select: false
        },
        resetPasswordExpires: {
            type: Date,
            select: false
        },
        academicCalendar: {
            fa: { type: String, default: '' },
            midsem: { type: String, default: '' },
            compre: { type: String, default: '' },
            reminderDays: { type: Number, min: 1, max: 30, default: 3 },
            selectedMilestone: {
                type: String,
                enum: ['fa', 'midsem', 'compre'],
                default: 'fa'
            },
            lastReminderSentKey: { type: String, default: null },
            lastReminderSentAt: { type: Date, default: null }
        }
    },
    {
        timestamps: true
    }
);

// Mongoose Pre-Save Hook: Automatically hash password if modified
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        return next();
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// compare entered password with hashed password in DB
userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
