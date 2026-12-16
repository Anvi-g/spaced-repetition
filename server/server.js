const path = require('path');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { securityHeaders, enforceCsrfOrigin } = require('./middleware/securityMiddleware');
const { startReminderScheduler } = require('./services/reminderService');

// Load environment variables relative to server directory regardless of cwd
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
app.set('trust proxy', 1);

const configuredOrigins = (process.env.CLIENT_URL || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
const allowedOrigins = new Set([
    ...configuredOrigins,
    'https://spaced-repetition-tawny.vercel.app',
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL.replace(/^https?:\/\//, '').replace(/\/$/, '')}`] : []),
    ...(process.env.NODE_ENV !== 'production'
        ? ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5173', 'http://127.0.0.1:5173']
        : [])
]);

// Security & Core Middlewares
app.use(securityHeaders);
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
            return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(enforceCsrfOrigin(allowedOrigins));

// API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/topics', require('./routes/topicRoutes'));
app.use('/api/syllabus', require('./routes/syllabusRoutes'));
app.use('/api/tutor', require('./routes/tutorRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/reminders', require('./routes/reminderRoutes'));

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'online',
        message: 'Study Matrix API is operational.',
        timestamp: new Date().toISOString()
    });
});

// Root Route
app.get('/', (req, res) => {
    res.send('Study Matrix Spaced Repetition Backend is running.');
});

// 404 handler for unknown API routes
app.use('/api', (req, res) => {
    res.status(404).json({ message: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Global JSON error handler (e.g., malformed JSON or CORS rejection)
app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }
    const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
    res.status(status).json({ message: err.message || 'Internal server error' });
});

// Start Server only when executed directly
const startServer = async () => {
    await connectDB();
    const schedulerTimer = startReminderScheduler();
    const PORT = process.env.PORT || 5000;
    const server = app.listen(PORT, () => {
        console.log(`🚀 Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
    });

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.error(`⚠️ Port ${PORT} is already in use by another process. Run: npx kill-port ${PORT} or kill the active process.`);
            process.exit(1);
        } else {
            console.error('Server error:', err);
        }
    });

    const gracefulShutdown = () => {
        if (schedulerTimer) clearInterval(schedulerTimer);
        server.close(() => {
            process.exit(0);
        });
    };

    process.on('SIGINT', gracefulShutdown);
    process.on('SIGTERM', gracefulShutdown);
    process.once('SIGUSR2', () => {
        if (schedulerTimer) clearInterval(schedulerTimer);
        server.close(() => {
            process.kill(process.pid, 'SIGUSR2');
        });
    });

    return server;
};

if (require.main === module) {
    startServer();
}

module.exports = { app, startServer };
