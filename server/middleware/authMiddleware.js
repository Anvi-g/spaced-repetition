const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
    let token;

    // Check for "Bearer <token>" in the Authorization header OR in cookies
    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies && req.cookies.token) {
        token = req.cookies.token;
    }

    if (token) {
        try {
            // Verify token signature against JWT_SECRET in .env
            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            // Find user by decoded ID, excluding the password field
            req.user = await User.findById(decoded.id).select('-password');

            if (!req.user) {
                return res.status(401).json({ message: 'User not found. Authorization denied.' });
            }

            return next(); // Token valid, proceed to next handler
        } catch (error) {
            console.error('JWT Verification Error:', error.message);
            return res.status(401).json({ message: 'Not authorized. Token invalid or expired.' });
        }
    }

    return res.status(401).json({ message: 'Authorization token missing. Access denied.' });
};

// Role-based authorization middleware
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Not authorized. Please log in first.' });
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                message: `Access denied. Role '${req.user.role || 'student'}' is not authorized to access this restricted route.`
            });
        }
        next();
    };
};

module.exports = { protect, authorize };
