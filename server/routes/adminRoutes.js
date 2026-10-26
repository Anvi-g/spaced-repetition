const express = require('express');
const router = express.Router();
const { getAdminStats, getAdminUsers, updateUserRole } = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');

// All routes in this module are strictly restricted to authenticated Administrators
router.use(protect);
router.use(authorize('admin'));

// @route   GET /api/admin/stats
// @desc    System metrics, active student counts, AI tutor status
router.get('/stats', getAdminStats);

// @route   GET /api/admin/users
// @desc    List all registered users with activity metrics
router.get('/users', getAdminUsers);

// @route   PATCH /api/admin/users/:id/role
// @desc    Promote or demote user role ('student' or 'admin')
router.patch('/users/:id/role', updateUserRole);

module.exports = router;
