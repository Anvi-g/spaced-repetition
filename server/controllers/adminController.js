const mongoose = require('mongoose');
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
        const topicsWithReviews = await StudyTopic.countDocuments({ 'reviewHistory.0': { $exists: true } });
        const hardTopics = await StudyTopic.countDocuments({ difficulty: { $gte: 4 } });
        const weakAreaTopics = await StudyTopic.countDocuments({ isWeakArea: true });
        const criticalDueTopics = await StudyTopic.countDocuments({
            nextReviewDate: { $lte: new Date() }
        });

        // Aggregations: average ease factor and total logged reviews
        const easeStats = await StudyTopic.aggregate([
            {
                $group: {
                    _id: null,
                    avgEase: { $avg: '$easeFactor' },
                    totalReviews: { $sum: { $size: { $ifNull: ['$reviewHistory', []] } } }
                }
            }
        ]);

        const avgEaseFactor = easeStats[0] && easeStats[0].avgEase != null ? Number(easeStats[0].avgEase.toFixed(2)) : 2.5;
        const totalReviewsLogged = easeStats[0] ? easeStats[0].totalReviews : 0;

        // Check AI Service Status (Gemini API or Ollama)
        const geminiKey = process.env.GEMINI_API_KEY?.trim();
        const ollamaBaseUrl = process.env.OLLAMA_HOST || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
        let aiStatus = {
            online: false,
            endpoint: ollamaBaseUrl,
            models: [],
            activeModel: process.env.OLLAMA_MODEL || 'qwen2.5:3b'
        };

        if (geminiKey && process.env.AI_PROVIDER !== 'ollama') {
            const rawModel = process.env.GEMINI_MODEL?.trim();
            const geminiModel = (!rawModel || ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'].includes(rawModel))
                ? 'gemini-3.5-flash-lite'
                : rawModel;
            aiStatus = {
                online: true,
                endpoint: 'generativelanguage.googleapis.com (Gemini)',
                models: [geminiModel],
                activeModel: geminiModel
            };
        } else {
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

// @desc    List all registered users with study topic counts (supports optional ?page=&limit=)
// @route   GET /api/admin/users
// @access  Private (Admin only)
const getAdminUsers = async (req, res) => {
    try {
        const { page, limit } = req.query;
        const hasPagination = page !== undefined || limit !== undefined;
        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));

        const userQuery = User.find({}).select('-password').sort({ createdAt: -1 }).lean();
        if (hasPagination) {
            userQuery.skip((pageNum - 1) * limitNum).limit(limitNum);
        }

        const [users, totalUsers, topicStats] = await Promise.all([
            userQuery,
            hasPagination ? User.countDocuments() : Promise.resolve(null),
            StudyTopic.aggregate([
                {
                    $group: {
                        _id: '$user',
                        topicCount: { $sum: 1 },
                        reviewsCount: { $sum: { $size: { $ifNull: ['$reviewHistory', []] } } }
                    }
                }
            ])
        ]);

        const statsByUser = new Map(
            topicStats.map((entry) => [String(entry._id), entry])
        );

        const enrichedUsers = users.map((u) => {
            const stats = statsByUser.get(String(u._id));
            return {
                id: u._id,
                name: u.name,
                email: u.email,
                role: u.role || 'student',
                createdAt: u.createdAt,
                topicCount: stats ? stats.topicCount : 0,
                reviewsCount: stats ? stats.reviewsCount : 0
            };
        });

        const responsePayload = {
            count: enrichedUsers.length,
            users: enrichedUsers
        };
        if (hasPagination) {
            responsePayload.total = totalUsers;
            responsePayload.page = pageNum;
            responsePayload.totalPages = Math.max(1, Math.ceil(totalUsers / limitNum));
        }

        res.status(200).json(responsePayload);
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
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid user ID.' });
        }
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
