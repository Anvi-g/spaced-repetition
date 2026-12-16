const User = require('../models/User');
const StudyTopic = require('../models/StudyTopic');

const MILESTONE_LABELS = {
    fa: 'Formative Assessment (FA / Quiz)',
    midsem: 'Mid-Semester Exam',
    compre: 'Comprehensive Exam (Compre)'
};

const escapeHtml = (str = '') =>
    String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

/**
 * Computes whole days remaining until target YYYY-MM-DD date string.
 */
function computeDaysRemaining(dateStr, referenceDate = new Date()) {
    if (!dateStr) return null;
    const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
    const target = ymd
        ? new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]))
        : new Date(dateStr);
    if (Number.isNaN(target.getTime())) return null;
    target.setHours(0, 0, 0, 0);
    const today = new Date(referenceDate);
    today.setHours(0, 0, 0, 0);
    return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

/**
 * Builds branded plain-text and HTML reminder email bodies from a plain text message or user study data.
 */
function buildReminderHtml({ subject, text, recipientName = 'Student' }) {
    const paragraphs = String(text || '')
        .split(/\n{2,}/)
        .map((block) => `<p style="margin:0 0 12px 0;white-space:pre-line;">${escapeHtml(block)}</p>`)
        .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px;background:#FAF7F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2D3A47;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #E8DFD5;border-radius:20px;overflow:hidden;box-shadow:0 8px 24px rgba(45,58,71,0.08);">
    <div style="background:linear-gradient(135deg,#B46A72,#8B2C35);padding:20px 24px;color:#FFF7E6;">
      <div style="font-size:12px;text-transform:uppercase;letter-spacing:1.2px;opacity:0.9;font-weight:700;">Study Matrix · SuperMemo SM-2</div>
      <h1 style="margin:6px 0 0 0;font-size:18px;line-height:1.35;">${escapeHtml(subject)}</h1>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.6;color:#2D3A47;">
      ${paragraphs}
    </div>
    <div style="padding:14px 24px;background:#FAF7F2;border-top:1px solid #E8DFD5;font-size:12px;color:#6E7C8A;">
      Sent to ${escapeHtml(recipientName)} via Study Matrix Academic Calendar Planner.
    </div>
  </div>
</body>
</html>`;
}

/**
 * Builds milestone subject + plain-text + HTML digest for automated scheduled reminders.
 */
function buildScheduledDigest(user, topics, milestoneKey, daysRemaining) {
    const milestoneName = MILESTONE_LABELS[milestoneKey] || MILESTONE_LABELS.fa;
    const total = topics.length;
    const mastered = topics.filter((t) => (t.reviewLevel || 0) >= 5).length;
    const now = new Date();
    const dueToday = topics.filter((t) => !t.nextReviewDate || new Date(t.nextReviewDate) <= now).length;
    const topTopics = topics.slice(0, 7);

    const listStr = topTopics.length > 0
        ? topTopics
            .map(
                (t, i) =>
                    `${i + 1}. [${t.course || 'General'}] ${t.name}\n   - Priority: ${Number(t.priorityScore || 0).toFixed(2)} (Marks: ${t.marks}m, Diff: ${t.difficulty}/5)\n   - SM-2 Level: L${t.reviewLevel || 0} (${t.repetition || 0} reviews completed)`
            )
            .join('\n\n')
        : 'No syllabus topics currently queued.';

    const subject = `[Study Matrix] Reminder: ${milestoneName} in ${daysRemaining} Day${daysRemaining === 1 ? '' : 's'}`;
    const text = `Hi ${user.name || 'Student'},

Your upcoming exam milestone (${milestoneName}) is in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}.

Total Topics: ${total} | Mastered (L5+): ${mastered} | Due Today: ${dueToday}

TOP HIGH-YIELD TOPICS TO REVISE FIRST:
${listStr}

Best of luck with your revision!
— Study Matrix Academic Calendar Planner`;

    return {
        subject,
        text,
        html: buildReminderHtml({ subject, text, recipientName: user.name || 'Student' })
    };
}

/**
 * Parses "Display Name <email@domain>" or "email@domain" into { name, email }.
 */
function parseSender(rawFrom = '', defaultName = 'Study Matrix') {
    const trimmed = String(rawFrom || '').trim();
    const match = /^(.*?)\s*<([^<>]+)>$/.exec(trimmed);
    if (match) {
        return {
            name: match[1].trim().replace(/^["']|["']$/g, '') || defaultName,
            email: match[2].trim()
        };
    }
    return {
        name: defaultName,
        email: trimmed
    };
}

function isEmailConfigured() {
    return Boolean(process.env.BREVO_API_KEY?.trim() || process.env.RESEND_API_KEY?.trim());
}

/**
 * Dispatches an email via the Brevo Transactional Email REST API (HTTPS port 443, works on Render Free tier).
 */
async function sendEmailViaBrevo({ to, toName, subject, text, html }) {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    if (!apiKey) {
        const err = new Error('Brevo API key is not configured. Please set BREVO_API_KEY.');
        err.statusCode = 503;
        throw err;
    }

    const rawSender =
        process.env.BREVO_SENDER_EMAIL?.trim() ||
        process.env.EMAIL_FROM?.trim() ||
        '';
    const sender = parseSender(rawSender);

    if (!sender.email || !sender.email.includes('@')) {
        const err = new Error('BREVO_SENDER_EMAIL is required (use your verified sender email in Brevo).');
        err.statusCode = 503;
        throw err;
    }

    const payload = {
        sender,
        to: [{ email: to, name: toName || to }],
        subject,
        textContent: text,
        htmlContent: html || buildReminderHtml({ subject, text, recipientName: toName || 'Student' })
    };

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'application/json'
        },
        body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const err = new Error(data?.message || 'Failed to send email via Brevo.');
        err.statusCode = response.status >= 400 && response.status < 600 ? response.status : 502;
        err.details = data;
        throw err;
    }

    return {
        ...data,
        id: data?.messageId || null,
        provider: 'brevo'
    };
}

/**
 * Dispatches an email via the Resend REST API.
 */
async function sendEmailViaResend({ to, subject, text, html }) {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
        const err = new Error('Email service is not configured. Please set BREVO_API_KEY or RESEND_API_KEY.');
        err.statusCode = 503;
        throw err;
    }

    const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || 'Study Matrix <onboarding@resend.dev>';
    const payload = {
        from: fromEmail,
        to: [to],
        subject,
        text,
        html: html || buildReminderHtml({ subject, text })
    };

    const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const err = new Error(data?.message || 'Failed to send reminder email via Resend.');
        err.statusCode = response.status >= 400 && response.status < 600 ? response.status : 502;
        err.details = data;
        throw err;
    }

    return {
        ...data,
        provider: 'resend'
    };
}

/**
 * Sends an email using Brevo (preferred when configured, works without a custom domain) or Resend fallback.
 */
async function sendEmail(options) {
    if (process.env.BREVO_API_KEY?.trim()) {
        return sendEmailViaBrevo(options);
    }
    if (process.env.RESEND_API_KEY?.trim()) {
        return sendEmailViaResend(options);
    }
    const err = new Error('Email service is not configured. Set BREVO_API_KEY (+ BREVO_SENDER_EMAIL) or RESEND_API_KEY.');
    err.statusCode = 503;
    throw err;
}

/**
 * Checks users with saved Academic Calendar dates and emails reminders when a milestone enters reminderDays.
 */
async function processDueCalendarReminders() {
    if (!isEmailConfigured()) {
        return { checked: 0, sent: 0, skipped: 'EMAIL_PROVIDER_MISSING' };
    }

    const users = await User.find({ 'academicCalendar.selectedMilestone': { $exists: true } });
    let sent = 0;

    for (const user of users) {
        const cal = user.academicCalendar;
        if (!cal || !user.email) continue;

        const milestone = cal.selectedMilestone || 'fa';
        const targetDate = cal[milestone];
        const daysRemaining = computeDaysRemaining(targetDate);
        const leadDays = Number(cal.reminderDays) || 3;

        if (daysRemaining === null || daysRemaining < 0 || daysRemaining > leadDays) {
            continue;
        }

        const dedupeKey = `${milestone}:${targetDate}`;
        if (cal.lastReminderSentKey === dedupeKey) {
            continue;
        }

        const topics = await StudyTopic.find({ user: user._id }).sort({ priorityScore: -1 }).lean();
        const digest = buildScheduledDigest(user, topics, milestone, daysRemaining);

        try {
            await sendEmail({
                to: user.email,
                toName: user.name || 'Student',
                subject: digest.subject,
                text: digest.text,
                html: digest.html
            });
            user.academicCalendar.lastReminderSentKey = dedupeKey;
            user.academicCalendar.lastReminderSentAt = new Date();
            await user.save();
            sent += 1;
        } catch (err) {
            console.warn(`Scheduled reminder failed for ${user.email}: ${err.message}`);
        }
    }

    return { checked: users.length, sent };
}

/**
 * Starts hourly background scheduler for Academic Calendar reminders when enabled.
 */
function startReminderScheduler(intervalMs = 60 * 60 * 1000) {
    if (process.env.NODE_ENV === 'test') {
        return null;
    }
    const timer = setInterval(() => {
        processDueCalendarReminders().catch((err) => {
            console.warn('Reminder scheduler error:', err.message);
        });
    }, intervalMs);
    if (timer.unref) timer.unref();
    return timer;
}

module.exports = {
    parseSender,
    isEmailConfigured,
    computeDaysRemaining,
    buildReminderHtml,
    buildScheduledDigest,
    sendEmail,
    sendEmailViaBrevo,
    sendEmailViaResend,
    processDueCalendarReminders,
    startReminderScheduler
};
