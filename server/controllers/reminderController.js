const { sendEmail, buildReminderHtml } = require('../services/reminderService');

/**
 * @desc    Send academic calendar study reminder email (Brevo or Resend)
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

        const html = buildReminderHtml({
            subject,
            text,
            recipientName: req.user?.name || 'Student'
        });

        const data = await sendEmail({
            to: toEmail,
            toName: req.user?.name || 'Student',
            subject,
            text,
            html
        });

        return res.status(200).json({
            message: `Reminder email sent to ${toEmail}!`,
            to: toEmail,
            id: data?.id || null
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        console.error('Send Reminder Email Error:', error);
        return res.status(500).json({ message: 'Server error while sending reminder email.' });
    }
};

module.exports = { sendReminderEmail };
