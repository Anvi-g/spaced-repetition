/**
 * Lightweight in-memory sliding-window rate limiter middleware.
 * Automatically bypassed during automated test runs unless explicitly enabled.
 */
function createRateLimiter({
    windowMs = 15 * 60 * 1000,
    max = 30,
    message = 'Too many requests, please try again later.',
    keyGenerator = (req) => req.ip || 'unknown',
    skipInTest = true
} = {}) {
    const hits = new Map();

    // Periodically prune expired entries to prevent unbounded memory growth
    const cleanupTimer = setInterval(() => {
        const now = Date.now();
        for (const [key, timestamps] of hits.entries()) {
            const recent = timestamps.filter((ts) => now - ts < windowMs);
            if (recent.length === 0) {
                hits.delete(key);
            } else {
                hits.set(key, recent);
            }
        }
    }, Math.max(60000, windowMs));
    if (cleanupTimer.unref) cleanupTimer.unref();

    return (req, res, next) => {
        if (skipInTest && process.env.NODE_ENV === 'test' && req.headers['x-enable-rate-limit'] !== 'true') {
            return next();
        }

        const key = keyGenerator(req);
        const now = Date.now();
        const recent = (hits.get(key) || []).filter((ts) => now - ts < windowMs);

        if (recent.length >= max) {
            const retryAfterSec = Math.ceil((recent[0] + windowMs - now) / 1000);
            res.set('Retry-After', String(Math.max(1, retryAfterSec)));
            return res.status(429).json({ message });
        }

        recent.push(now);
        hits.set(key, recent);
        next();
    };
}

module.exports = { createRateLimiter };
