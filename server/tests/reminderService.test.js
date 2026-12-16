const test = require('node:test');
const assert = require('node:assert/strict');
const {
    parseSender,
    isEmailConfigured,
    computeDaysRemaining,
    buildReminderHtml,
    buildScheduledDigest,
    sendEmail
} = require('../services/reminderService');

test('computeDaysRemaining returns non-negative day delta for future dates', () => {
    const ref = new Date('2026-12-15T10:00:00Z');
    assert.equal(computeDaysRemaining('2026-12-18', ref), 3);
    assert.equal(computeDaysRemaining('invalid-date', ref), null);
});

test('buildReminderHtml escapes HTML special characters and embeds subject/body', () => {
    const html = buildReminderHtml({
        subject: 'Exam <Alert> & Plan',
        text: 'Line 1 <script>xss</script>\n\nLine 2',
        recipientName: 'Anvi'
    });
    assert.ok(html.includes('Exam &lt;Alert&gt; &amp; Plan'));
    assert.ok(!html.includes('<script>'));
    assert.ok(html.includes('Sent to Anvi'));
});

test('buildScheduledDigest formats top priority topics and counts', () => {
    const user = { name: 'Anvi', email: 'anvi@example.com' };
    const topics = [
        {
            name: 'Normalization',
            course: 'DBMS',
            priorityScore: 7.5,
            marks: 15,
            difficulty: 2,
            reviewLevel: 5,
            repetition: 5,
            nextReviewDate: new Date(Date.now() + 86400000)
        },
        {
            name: 'B+ Trees',
            course: 'DBMS',
            priorityScore: 5,
            marks: 20,
            difficulty: 4,
            reviewLevel: 0,
            repetition: 0,
            nextReviewDate: new Date(Date.now() - 1000)
        }
    ];
    const digest = buildScheduledDigest(user, topics, 'midsem', 2);
    assert.ok(digest.subject.includes('Mid-Semester Exam in 2 Days'));
    assert.ok(digest.text.includes('Total Topics: 2 | Mastered (L5+): 1 | Due Today: 1'));
    assert.ok(digest.text.includes('Normalization'));
    assert.ok(digest.html.includes('<!DOCTYPE html>'));
});

test('parseSender extracts display name and email address cleanly', () => {
    assert.deepEqual(parseSender('Study Matrix <user@gmail.com>'), {
        name: 'Study Matrix',
        email: 'user@gmail.com'
    });
    assert.deepEqual(parseSender('user@gmail.com'), {
        name: 'Study Matrix',
        email: 'user@gmail.com'
    });
});

test('isEmailConfigured and sendEmail report missing provider cleanly when unset', async () => {
    const prevBrevo = process.env.BREVO_API_KEY;
    const prevResend = process.env.RESEND_API_KEY;
    delete process.env.BREVO_API_KEY;
    delete process.env.RESEND_API_KEY;
    try {
        assert.equal(isEmailConfigured(), false);
        await assert.rejects(
            () => sendEmail({ to: 'student@example.com', subject: 'Test', text: 'Hello' }),
            (err) => err.statusCode === 503
        );
    } finally {
        if (prevBrevo !== undefined) process.env.BREVO_API_KEY = prevBrevo;
        if (prevResend !== undefined) process.env.RESEND_API_KEY = prevResend;
    }
});
