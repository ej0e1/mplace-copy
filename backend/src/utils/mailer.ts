import axios from 'axios';

/**
 * Parses a "Name <email@example.com>" or "email@example.com" string.
 */
const parseMailFrom = (mailFrom: string) => {
    const match = mailFrom.match(/^(?:"?([^"]*)"?\s)?(?:<?(.+@[^>]+)>?)$/);
    if (match) {
        return {
            name: match[1] || 'Marketplace',
            email: match[2],
        };
    }
    return {
        name: 'Marketplace',
        email: mailFrom,
    };
};

export const sendEmail = async (to: string, subject: string, text: string, html: string) => {
    try {
        const token = process.env.MAILTRAP_API_TOKEN;
        const inboxId = process.env.MAILTRAP_INBOX_ID;
        const mailFrom = process.env.MAIL_FROM || 'no-reply@marketplace.test';

        if (!token || !inboxId) {
            console.error('MAILTRAP_API_TOKEN or MAILTRAP_INBOX_ID is missing');
            throw new Error('Email configuration missing');
        }

        const sender = parseMailFrom(mailFrom);

        const payload = {
            from: sender,
            to: [{ email: to }],
            subject,
            text,
            html,
            category: 'System Notification',
        };

        const response = await axios.post(
            `https://sandbox.api.mailtrap.io/api/send/${inboxId}`,
            payload,
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Api-Token': token,
                },
            }
        );

        console.log(`Email sent via Mailtrap API. Success: ${response.data.success}`);
        return { messageId: response.data.message_ids?.[0] || 'sent' };
    } catch (error: any) {
        console.error('Error sending email via Mailtrap API:', error.response?.data || error.message);
        throw error;
    }
};
