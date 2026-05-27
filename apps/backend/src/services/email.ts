import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
    service: process.env.SMTP_SERVICE || 'gmail',
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

export const sendWelcomeEmail = async (to: string, username: string) => {
    try {
        if (!process.env.SMTP_PASS) {
            console.warn('[Email Skipped] SMTP_PASS not set. Would have sent to:', to);
            return;
        }

        const mailOptions = {
            from: `"Telly Support" <${process.env.SMTP_USER}>`,
            to,
            subject: 'Welcome to Telly!',
            html: `
                <div style="font-family: sans-serif; padding: 20px;">
                    <h2>Welcome to Telly, ${username}!</h2>
                    <p>We are thrilled to have you onboard.</p>
                    <p>Telly gives you the best VoIP calling experience over ultra-low data rates.</p>
                    <p>Best Regards,</p>
                    <p>The Telly Team</p>
                </div>
            `,
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Welcome email sent: %s', info.messageId);
    } catch (error) {
        console.error('Error sending welcome email:', error);
    }
};

export const sendPaymentReceipt = async (to: string, amount: string, planName: string) => {
    try {
        if (!process.env.SMTP_PASS) {
            return;
        }

        const mailOptions = {
            from: `"Telly Support" <${process.env.SMTP_USER}>`,
            to,
            subject: 'Telly Payment Receipt',
            html: `
                <div style="font-family: sans-serif; padding: 20px;">
                    <h2>Payment Received</h2>
                    <p>Thank you for your business!</p>
                    <p>We have successfully processed your payment of Ksh ${amount} for the <strong>${planName}</strong> plan.</p>
                    <p>Best Regards,</p>
                    <p>The Telly Team</p>
                </div>
            `,
        };

        await transporter.sendMail(mailOptions);
    } catch (error) {
        console.error('Error sending receipt email:', error);
    }
};
