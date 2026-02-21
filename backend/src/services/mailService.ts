import FormData from 'form-data';
import Mailgun from 'mailgun.js';

const mailgun = new Mailgun(FormData);
let mg: any = null;

// Initialize mailgun client lazily to avoid crashing if env vars are missing during build/startup
const getMailgunClient = () => {
    if (mg) return mg;

    const key = process.env.MAILGUN_API_KEY;
    if (!key) {
        console.warn('MAILGUN_API_KEY is missing. Email features will not work.');
        return null; // Return null gracefully instead of crashing
    }

    mg = mailgun.client({ username: 'api', key });
    return mg;
};

// Define parseMailFrom internally (similar to what was in mailer.ts)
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

/**
 * Sends an email using Mailgun API.
 * Designed to not crash the server if Mailgun fails.
 */
export const sendEmail = async (to: string, subject: string, html: string, text?: string) => {
    try {
        const client = getMailgunClient();
        if (!client) {
            console.error('Mailgun client not initialized. Cannot send email to:', to);
            return { error: 'Mailgun not configured' };
        }

        const domain = process.env.MAILGUN_DOMAIN;
        const mailFrom = process.env.MAIL_FROM || 'noreply@yonko.my';

        if (!domain) {
            console.error('MAILGUN_DOMAIN is missing in environment variables.');
            return { error: 'Mailgun domain missing' };
        }

        // Just directly construct the from string "Name <email>"
        const sender = parseMailFrom(mailFrom);
        const fromString = `${sender.name} <${sender.email}>`;

        const messageData = {
            from: fromString,
            to: [to],
            subject: subject,
            html: html,
            text: text || html.replace(/<[^>]*>?/gm, ''), // Basic fallback
        };

        const response = await client.messages.create(domain, messageData);
        console.log(`Email sent via Mailgun to ${to}. Message ID: ${response.id}`);
        return { messageId: response.id };
    } catch (error: any) {
        console.error('Error sending email via Mailgun:', error?.message || error);
        // Do not throw the error here to avoid crashing calling functions
        return { error: error?.message || 'Failed to send email' };
    }
};
