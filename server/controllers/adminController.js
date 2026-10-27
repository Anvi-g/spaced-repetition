const User = require('../models/User');
const StudyTopic = require('../models/StudyTopic');

// @desc    Get system-wide metrics and stats for Admin dashboard
// @route   GET /api/admin/stats
// @access  Private (Admin only)
const getAdminStats = async (req, res) => {
    try {
        const totalUsers = await User.countDocuments();
        const studentCount = await User.countDocuments({ role: 'student' });
        const adminCount = await User.countDocuments({ role: 'admin' });

        const totalTopics = await StudyTopic.countDocuments();
        const topicsWithReviews = await StudyTopic.countDocuments({ reviewCount: { $gt: 0 } });
        const hardTopics = await StudyTopic.countDocuments({ difficulty: { $gte: 4 } });
        const weakAreaTopics = await StudyTopic.countDocuments({ isWeakArea: true });
        const criticalDueTopics = await StudyTopic.countDocuments({
            nextReviewDate: { $lte: new Date() }
        });

        // Aggregations: average ease factor
        const easeStats = await StudyTopic.aggregate([
            {
                $group: {
                    _id: null,
                    avgEase: { $avg: '$easeFactor' },
                    totalReviews: { $sum: '$reviewCount' }
                }
            }
        ]);

        const avgEaseFactor = easeStats[0] ? Number(easeStats[0].avgEase.toFixed(2)) : 2.5;
        const totalReviewsLogged = easeStats[0] ? easeStats[0].totalReviews : 0;

        // Check Ollama AI Service Status
        const ollamaBaseUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
        let aiStatus = {
            online: false,
            endpoint: ollamaBaseUrl,
            models: [],
            activeModel: process.env.OLLAMA_MODEL || 'qwen2.5:3b'
        };

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2500);
            const ollamaRes = await fetch(`${ollamaBaseUrl}/api/tags`, { signal: controller.signal });
            clearTimeout(timeoutId);
            if (ollamaRes.ok) {
                const ollamaData = await ollamaRes.json();
                if (ollamaData && ollamaData.models) {
                    aiStatus.online = true;
                    aiStatus.models = ollamaData.models.map(m => m.name);
                }
            }
        } catch (ollamaErr) {
            aiStatus.online = false;
            aiStatus.error = ollamaErr.message;
        }

        res.status(200).json({
            status: 'success',
            system: {
                nodeVersion: process.version,
                uptimeSeconds: Math.floor(process.uptime()),
                environment: process.env.NODE_ENV || 'development'
            },
            users: {
                total: totalUsers,
                students: studentCount,
                admins: adminCount
            },
            learning: {
                totalTopics,
                topicsWithReviews,
                hardTopics,
                weakAreaTopics,
                criticalDueTopics,
                avgEaseFactor,
                totalReviewsLogged
            },
            ai: aiStatus,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Admin stats error:', error);
        res.status(500).json({ message: 'Error retrieving admin statistics', error: error.message });
    }
};

// @desc    List all registered users with study topic counts
// @route   GET /api/admin/users
// @access  Private (Admin only)
const getAdminUsers = async (req, res) => {
    try {
        const users = await User.find({}).select('-password').sort({ createdAt: -1 }).lean();

        // Count topics and reviews for each user
        const enrichedUsers = await Promise.all(
            users.map(async (u) => {
                const topicCount = await StudyTopic.countDocuments({ user: u._id });
                const reviewsCount = await StudyTopic.aggregate([
                    { $match: { user: u._id } },
                    { $group: { _id: null, total: { $sum: '$reviewCount' } } }
                ]);
                return {
                    id: u._id,
                    name: u.name,
                    email: u.email,
                    role: u.role || 'student',
                    createdAt: u.createdAt,
                    topicCount,
                    reviewsCount: reviewsCount[0] ? reviewsCount[0].total : 0
                };
            })
        );

        res.status(200).json({
            count: enrichedUsers.length,
            users: enrichedUsers
        });
    } catch (error) {
        console.error('Admin users error:', error);
        res.status(500).json({ message: 'Error retrieving user roster', error: error.message });
    }
};

// @desc    Update a user's role (promote/demote)
// @route   PATCH /api/admin/users/:id/role
// @access  Private (Admin only)
const updateUserRole = async (req, res) => {
    try {
        const { id } = req.params;
        const { role } = req.body;

        if (!['student', 'admin'].includes(role)) {
            return res.status(400).json({ message: "Invalid role. Role must be 'student' or 'admin'." });
        }

        // Prevent self-demotion to avoid accidental admin lockout
        if (req.user._id.toString() === id && role !== 'admin') {
            return res.status(400).json({ message: 'Self-demotion is prevented to ensure system has an active administrator.' });
        }

        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        user.role = role;
        await user.save();

        res.status(200).json({
            message: `User ${user.email} role updated to ${role} successfully.`,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Update user role error:', error);
        res.status(500).json({ message: 'Error updating user role', error: error.message });
    }
};

module.exports = {
    getAdminStats,
    getAdminUsers,
    updateUserRole
};
