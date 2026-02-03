import nodemailer from 'nodemailer';

const getTransporter = () => {
    if (!process.env.MAIL_HOST) {
        console.error('MAIL_HOST not set. Env:', process.env);
        throw new Error('MAIL_HOST environment variable is missing');
    }

    return nodemailer.createTransport({
        host: process.env.MAIL_HOST,
        port: parseInt(process.env.MAIL_PORT || '587'),
        auth: {
            user: process.env.MAIL_USER,
            pass: process.env.MAIL_PASS,
        },
    });
};

export const sendEmail = async (to: string, subject: string, text: string, html: string) => {
    try {
        const transporter = getTransporter();

        const info = await transporter.sendMail({
            from: process.env.MAIL_FROM,
            to,
            subject,
            text,
            html,
        });
        console.log(`Message sent: ${info.messageId}`);
        return info;
    } catch (error) {
        console.error('Error sending email:', error);
        throw error;
    }
};
