const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true, // true for 465, false for other ports
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

const sendNotification = (to, subject, htmlContent) => {
    const mailOptions = {
        from: process.env.EMAIL_USER,
        to: to,
        subject: subject,
        html: htmlContent
    };

    console.log('--- Mailer Debug ---');
    console.log('From:', process.env.EMAIL_USER);
    console.log('To:', to);
    console.log('Subject:', subject);
    console.log('--------------------');

    transporter.sendMail(mailOptions, (error, info) => {
        if (error) {
            console.log('Error sending email:', error);
        } else {
            console.log('Email sent: ' + info.response);
        }
    });
};

const verifyConnection = () => {
    return new Promise((resolve, reject) => {
        transporter.verify((error, success) => {
            if (error) {
                console.error('❌ Email Service Error:', error.message);
                if (error.code === 'EAUTH') {
                    console.error('   -> HINT: Check your .env file. EMAIL_USER must be correct, and EMAIL_PASS must be a Google App Password (not your login password).');
                }
                resolve(false);
            } else {
                console.log('✅ Email Service is Ready');
                resolve(true);
            }
        });
    });
};

module.exports = { sendNotification, verifyConnection };
