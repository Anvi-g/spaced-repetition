const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
    let token;

    // Check for "Bearer <token>" in the Authorization header
    if (
        req.headers.authorization &&
        req.headers.authorization.startsWith('Bearer')
    ) {
        try {
            // Extract token string
            token = req.headers.authorization.split(' ')[1];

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

    if (!token) {
        return res.status(401).json({ message: 'Authorization token missing. Access denied.' });
    }
};

module.exports = { protect };
