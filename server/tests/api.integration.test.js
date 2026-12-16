const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });

const { app } = require('../server');

let server;
let baseUrl;
let createdUserId = null;

async function apiFetch(route, options = {}) {
    const res = await fetch(`${baseUrl}${route}`, options);
    const text = await res.text();
    let json = null;
    try {
        json = JSON.parse(text);
    } catch {
        json = text;
    }
    return { status: res.status, headers: res.headers, data: json };
}

test.before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', () => {
            const addr = server.address();
            baseUrl = `http://127.0.0.1:${addr.port}/api`;
            resolve();
        });
    });
});

test.after(async () => {
    if (createdUserId) {
        const oid = new mongoose.Types.ObjectId(createdUserId);
        await mongoose.connection.db.collection('studytopics').deleteMany({ user: oid });
        await mongoose.connection.db.collection('users').deleteOne({ _id: oid });
    }
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
});

test('API integration: security headers, auth, calendar, topics pagination, SM-2, CSRF & RBAC', async () => {
    // 1. Health check & security headers
    const health = await apiFetch('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'online');
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    assert.equal(health.headers.get('x-powered-by'), null);

    // 2. Register validation catches short password cleanly
    const badReg = await apiFetch('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Bad', email: 'bad@example.com', password: '123' })
    });
    assert.equal(badReg.status, 400);

    // 3. Register with modern TLD + plus-addressing & verify HttpOnly cookie
    const email = `integration+test_${Date.now()}@example.tech`;
    const password = 'strongpassword123';
    const reg = await apiFetch('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Integration Tester', email, password })
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.email, email);
    createdUserId = reg.data.user.id;

    const setCookieHeader = reg.headers.get('set-cookie') || '';
    assert.ok(setCookieHeader.includes('token='));
    assert.ok(/httponly/i.test(setCookieHeader));

    const cookiePair = setCookieHeader.split(';')[0];
    const authHeaders = {
        'Content-Type': 'application/json',
        Cookie: cookiePair
    };

    // 4. Cookie-based /auth/me & academic calendar persistence
    const me = await apiFetch('/auth/me', { headers: { Cookie: cookiePair } });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, email);

    const calPut = await apiFetch('/auth/calendar', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
            fa: '2026-12-20',
            midsem: '2027-01-10',
            compre: '2027-02-01',
            reminderDays: 5,
            selectedMilestone: 'midsem'
        })
    });
    assert.equal(calPut.status, 200);
    assert.equal(calPut.data.academicCalendar.selectedMilestone, 'midsem');
    assert.equal(calPut.data.academicCalendar.reminderDays, 5);

    const calGet = await apiFetch('/auth/calendar', { headers: { Cookie: cookiePair } });
    assert.equal(calGet.status, 200);
    assert.equal(calGet.data.academicCalendar.midsem, '2027-01-10');

    // 5. CSRF Origin check blocks disallowed origin on cookie-authenticated mutation
    const csrfBlocked = await apiFetch('/auth/calendar', {
        method: 'PUT',
        headers: {
            ...authHeaders,
            Origin: 'https://evil.example.com'
        },
        body: JSON.stringify({ selectedMilestone: 'fa' })
    });
    assert.equal(csrfBlocked.status, 500); // CORS rejects disallowed Origin before handler

    // 6. Create topic with regex metacharacters (C++) + another topic for pagination
    const cpp = await apiFetch('/topics', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: 'C++', marks: 20, difficulty: 4, course: 'Languages' })
    });
    assert.equal(cpp.status, 201);
    assert.equal(cpp.data.topic.priorityScore, 31.9);
    const topicId = cpp.data.topic._id;

    const rust = await apiFetch('/topics', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: 'Rust Lifetimes', marks: 10, difficulty: 2, course: 'Languages' })
    });
    assert.equal(rust.status, 201);
    const rustId = rust.data.topic._id;

    // Pagination check (?page=1&limit=1)
    const paged = await apiFetch('/topics?page=1&limit=1', { headers: { Cookie: cookiePair } });
    assert.equal(paged.status, 200);
    assert.equal(paged.data.count, 1);
    assert.equal(paged.data.total, 2);
    assert.equal(paged.data.totalPages, 2);

    // Duplicate check for C++ returns 400 cleanly
    const cppDup = await apiFetch('/topics', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: 'c++', marks: 10, difficulty: 2 })
    });
    assert.equal(cppDup.status, 400);

    // 7. Invalid ObjectId returns 400 instead of 500
    const badId = await apiFetch('/topics/not-a-valid-id/review', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ rating: 4 })
    });
    assert.equal(badId.status, 400);

    // 8. Toggle weak area + update difficulty + batch weak-area sync
    const weak = await apiFetch(`/topics/${topicId}/weak`, {
        method: 'PUT',
        headers: authHeaders
    });
    assert.equal(weak.status, 200);
    assert.equal(weak.data.topic.isWeakArea, true);
    assert.equal(weak.data.topic.priorityScore, 47.85);

    const diff = await apiFetch(`/topics/${topicId}/difficulty`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ difficulty: 2 })
    });
    assert.equal(diff.status, 200);
    assert.equal(diff.data.topic.priorityScore, 37.95);

    const batchWeak = await apiFetch('/topics/weak-batch', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ weakTopicIds: [rustId] })
    });
    assert.equal(batchWeak.status, 200);
    assert.equal(batchWeak.data.weakCount, 1);

    // 9. SM-2 review endpoint updates interval and reviewLevel
    const review = await apiFetch(`/topics/${topicId}/review`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ rating: 5 })
    });
    assert.equal(review.status, 200);
    assert.equal(review.data.intervalDays, 1);
    assert.equal(review.data.reviewLevel, 1);

    // 10. Admin route rejects student with 403
    const adminRes = await apiFetch('/admin/stats', { headers: authHeaders });
    assert.equal(adminRes.status, 403);

    // 11. Reminder validation
    const reminderInvalid = await apiFetch('/reminders/send', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ subject: '', text: '' })
    });
    assert.equal(reminderInvalid.status, 400);

    // 12. Forgot-password & reset-password flow
    const forgotUnknown = await apiFetch('/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nobody_missing@example.com' })
    });
    assert.equal(forgotUnknown.status, 200);
    assert.equal(forgotUnknown.data.devResetToken, undefined);

    const forgotRes = await apiFetch('/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
    });
    assert.equal(forgotRes.status, 200);
    assert.ok(forgotRes.data.devResetToken);

    const resetBad = await apiFetch('/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: 'invalid-token-123', password: 'newpassword123' })
    });
    assert.equal(resetBad.status, 400);

    const newPass = 'brandnewpass123';
    const resetOk = await apiFetch('/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: forgotRes.data.devResetToken, password: newPass })
    });
    assert.equal(resetOk.status, 200);

    // Token cannot be reused after reset
    const resetReuse = await apiFetch('/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: forgotRes.data.devResetToken, password: 'anotherpass123' })
    });
    assert.equal(resetReuse.status, 400);

    // Login succeeds with the new password
    const loginNew = await apiFetch('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: newPass })
    });
    assert.equal(loginNew.status, 200);

    // 13. Unknown API route returns JSON 404
    const notFound = await apiFetch('/unknown-route', { headers: authHeaders });
    assert.equal(notFound.status, 404);
});
