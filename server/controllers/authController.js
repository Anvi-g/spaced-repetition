const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendEmailViaResend, buildReminderHtml } = require('../services/reminderService');

// Helper function to sign JWT tokens
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    });
};

// Helper function to build consistent cookie options for JWT
const getTokenCookieOptions = () => {
    const isProd = process.env.NODE_ENV === 'production';
    const sameSite = isProd && process.env.COOKIE_SAMESITE === 'none' ? 'none' : 'lax';
    return {
        httpOnly: true,
        sameSite,
        secure: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1000
    };
};

const serializeUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    academicCalendar: user.academicCalendar || null
});

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
    try {
        const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
        const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body?.password === 'string' ? req.body.password : '';

        if (!name || !email || !password) {
            return res.status(400).json({ message: 'Please provide all required fields: name, email, password.' });
        }

        // Check if user already exists
        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({ message: 'An account with this email already exists.' });
        }

        // Create user (User pre-save hook automatically hashes the password)
        const user = await User.create({
            name,
            email,
            password
        });

        const token = generateToken(user._id);
        res.cookie('token', token, getTokenCookieOptions());

        res.status(201).json({
            message: 'User registered successfully',
            user: serializeUser(user),
            token
        });
    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({ message: error.message });
        }
        res.status(500).json({ message: 'Server error during registration', error: error.message });
    }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
    try {
        const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body?.password === 'string' ? req.body.password : '';

        if (!email || !password) {
            return res.status(400).json({ message: 'Please provide email and password.' });
        }

        // Find user by email and explicitly include the password field for verification
        const user = await User.findOne({ email }).select('+password');

        if (!user || !(await user.matchPassword(password))) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const token = generateToken(user._id);
        res.cookie('token', token, getTokenCookieOptions());

        res.status(200).json({
            message: 'Login successful',
            user: serializeUser(user),
            token
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error during login', error: error.message });
    }
};

// @desc    Get current logged in user profile
// @route   GET /api/auth/me
// @access  Private (Protected by JWT)
const getMe = async (req, res) => {
    try {
        res.status(200).json({
            user: req.user
        });
    } catch (error) {
        res.status(500).json({ message: 'Server error retrieving profile', error: error.message });
    }
};

// @desc    Get saved Academic Calendar milestone dates for logged-in user
// @route   GET /api/auth/calendar
// @access  Private
const getAcademicCalendar = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('academicCalendar').lean();
        res.status(200).json({
            academicCalendar: user?.academicCalendar || null
        });
    } catch (error) {
        res.status(500).json({ message: 'Error loading academic calendar', error: error.message });
    }
};

// @desc    Persist Academic Calendar milestone dates on user profile
// @route   PUT /api/auth/calendar
// @access  Private
const updateAcademicCalendar = async (req, res) => {
    try {
        const { fa, midsem, compre, reminderDays, selectedMilestone } = req.body;
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const current = user.academicCalendar ? user.academicCalendar.toObject() : {};
        const nextFa = typeof fa === 'string' ? fa : current.fa || '';
        const nextMidsem = typeof midsem === 'string' ? midsem : current.midsem || '';
        const nextCompre = typeof compre === 'string' ? compre : current.compre || '';
        const nextMilestone = ['fa', 'midsem', 'compre'].includes(selectedMilestone)
            ? selectedMilestone
            : current.selectedMilestone || 'fa';
        const nextReminderDays = reminderDays !== undefined
            ? Math.min(30, Math.max(1, Number(reminderDays) || 3))
            : current.reminderDays || 3;

        // Reset dedupe key if the active target date changed so new date reminders can fire
        const oldActiveDate = current[current.selectedMilestone || 'fa'];
        const newActiveDate = { fa: nextFa, midsem: nextMidsem, compre: nextCompre }[nextMilestone];
        const resetSent =
            nextMilestone !== current.selectedMilestone || newActiveDate !== oldActiveDate;

        user.academicCalendar = {
            fa: nextFa,
            midsem: nextMidsem,
            compre: nextCompre,
            reminderDays: nextReminderDays,
            selectedMilestone: nextMilestone,
            lastReminderSentKey: resetSent ? null : current.lastReminderSentKey || null,
            lastReminderSentAt: resetSent ? null : current.lastReminderSentAt || null
        };

        await user.save();

        res.status(200).json({
            message: 'Academic calendar updated',
            academicCalendar: user.academicCalendar
        });
    } catch (error) {
        res.status(500).json({ message: 'Error updating academic calendar', error: error.message });
    }
};

// @desc    Request a password reset token/email
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
    try {
        const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        if (!email) {
            return res.status(400).json({ message: 'Please provide your email address.' });
        }

        const user = await User.findOne({ email });
        const genericMessage = 'If an account exists for that email, password reset instructions have been prepared.';

        if (!user) {
            return res.status(200).json({ message: genericMessage });
        }

        const rawToken = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

        user.resetPasswordToken = hashedToken;
        user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
        await user.save({ validateBeforeSave: false });

        const clientOrigin =
            (process.env.CLIENT_URL || '').split(',')[0].trim() ||
            (typeof req.headers.origin === 'string' && req.headers.origin) ||
            'http://localhost:3000';
        const resetUrl = `${clientOrigin.replace(/\/$/, '')}/reset-password?token=${rawToken}`;

        const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
        if (hasResend) {
            const subject = '[Study Matrix] Password Reset Request';
            const text = `Hi ${user.name || 'Student'},\n\nYou requested a password reset for your Study Matrix account.\n\nOpen this link within 15 minutes to set a new password:\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`;
            try {
                await sendEmailViaResend({
                    to: user.email,
                    subject,
                    text,
                    html: buildReminderHtml({ subject, text, recipientName: user.name || 'Student' })
                });
                return res.status(200).json({
                    message: 'Password reset email sent! Check your inbox for the reset link (valid for 15 minutes).',
                    delivery: 'email'
                });
            } catch (emailErr) {
                console.warn('Password reset email failed:', emailErr.message);
                if (process.env.NODE_ENV === 'production') {
                    return res.status(502).json({ message: 'Unable to send password reset email right now. Please try again later.' });
                }
            }
        }

        // Local development fallback when RESEND_API_KEY is not configured
        if (process.env.NODE_ENV !== 'production') {
            console.log(`🔑 Password reset link for ${user.email}: ${resetUrl}`);
            return res.status(200).json({
                message: 'Local mode: email delivery is not configured, so your 15-minute reset link is ready below.',
                delivery: 'local',
                devResetUrl: `/reset-password?token=${rawToken}`,
                devResetToken: rawToken
            });
        }

        return res.status(200).json({ message: genericMessage });
    } catch (error) {
        res.status(500).json({ message: 'Error initiating password reset', error: error.message });
    }
};

// @desc    Reset password using a valid reset token
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res) => {
    try {
        const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
        const password = typeof req.body?.password === 'string' ? req.body.password : '';

        if (!token || !password) {
            return res.status(400).json({ message: 'Reset token and new password are required.' });
        }

        if (password.length < 6) {
            return res.status(400).json({ message: 'New password must be at least 6 characters long.' });
        }

        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: new Date() }
        }).select('+resetPasswordToken +resetPasswordExpires');

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired password reset token. Please request a new reset link.' });
        }

        user.password = password; // Pre-save hook hashes with bcrypt
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        res.status(200).json({
            message: 'Password reset successful! You can now sign in with your new password.'
        });
    } catch (error) {
        res.status(500).json({ message: 'Error resetting password', error: error.message });
    }
};

// @desc    Logout user & clear cookie
// @route   POST /api/auth/logout
// @access  Public
const logoutUser = async (req, res) => {
    const isProd = process.env.NODE_ENV === 'production';
    const sameSite = isProd && process.env.COOKIE_SAMESITE === 'none' ? 'none' : 'lax';
    const cookieOpts = {
        httpOnly: true,
        sameSite,
        secure: isProd
    };
    res.clearCookie('token', cookieOpts);
    res.clearCookie('user', { sameSite });
    res.status(200).json({ message: 'Logged out successfully' });
};

module.exports = {
    registerUser,
    loginUser,
    getMe,
    getAcademicCalendar,
    updateAcademicCalendar,
    forgotPassword,
    resetPassword,
    logoutUser
};
