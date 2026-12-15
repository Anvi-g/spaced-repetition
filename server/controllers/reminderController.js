/**
 * @desc    Send academic calendar study reminder email via Resend API
 *          Strictly sends only to the logged-in user's own email (req.user.email).
 * @route   POST /api/reminders/send
 * @access  Private
 */
const sendReminderEmail = async (req, res) => {
    try {
        const toEmail = req.user?.email?.trim();
        if (!toEmail) {
            return res.status(400).json({ message: 'No email address is associated with the logged-in account.' });
        }

        const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
        const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';

        if (!subject || !text) {
            return res.status(400).json({ message: 'Email subject and message body are required.' });
        }

        const apiKey = process.env.RESEND_API_KEY?.trim();
        if (!apiKey) {
            return res.status(503).json({
                message: 'Email service is not configured. Please set RESEND_API_KEY in server/.env.'
            });
        }

        const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || 'Study Matrix <onboarding@resend.dev>';

        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                from: fromEmail,
                to: [toEmail],
                subject,
                text
            })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            console.error('Resend API Error:', response.status, data);
            return res.status(response.status >= 400 && response.status < 600 ? response.status : 502).json({
                message: data?.message || 'Failed to send reminder email via Resend.'
            });
        }

        return res.status(200).json({
            message: `Reminder email sent to ${toEmail}!`,
            to: toEmail,
            id: data?.id || null
        });
    } catch (error) {
        console.error('Send Reminder Email Error:', error);
        return res.status(500).json({ message: 'Server error while sending reminder email.' });
    }
};

module.exports = { sendReminderEmail };
