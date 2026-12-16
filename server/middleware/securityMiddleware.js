const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Sets defensive HTTP security headers (Helmet-equivalent without extra dependencies).
 */
function securityHeaders(req, res, next) {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env.NODE_ENV === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
}

/**
 * Enforces Origin/Referer verification on cookie-authenticated mutating requests
 * to defend against cross-site request forgery (CSRF).
 */
function enforceCsrfOrigin(allowedOrigins) {
    return (req, res, next) => {
        if (!MUTATING_METHODS.has(req.method)) {
            return next();
        }

        // Requests using an explicit Bearer header cannot be forged cross-site via HTML forms/cookies
        const hasBearer =
            req.headers.authorization &&
            req.headers.authorization.startsWith('Bearer ');
        const hasSessionCookie = Boolean(req.cookies && req.cookies.token);

        if (!hasSessionCookie || hasBearer) {
            return next();
        }

        const origin = req.headers.origin;
        if (origin) {
            if (allowedOrigins.has(origin)) {
                return next();
            }
            return res.status(403).json({ message: 'Forbidden: cross-site request origin not allowed.' });
        }

        const referer = req.headers.referer;
        if (referer) {
            try {
                const refOrigin = new URL(referer).origin;
                if (allowedOrigins.has(refOrigin)) {
                    return next();
                }
            } catch {
                // Invalid referer URL
            }
            return res.status(403).json({ message: 'Forbidden: invalid request referer.' });
        }

        return next();
    };
}

module.exports = { securityHeaders, enforceCsrfOrigin };
