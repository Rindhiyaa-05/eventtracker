const nodemailer = require('nodemailer');
require('dotenv').config();

console.log('--- Email Configuration Check ---');
console.log('EMAIL_USER exists:', !!process.env.EMAIL_USER);
console.log('EMAIL_PASS exists:', !!process.env.EMAIL_PASS);

if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.error('ERROR: Missing EMAIL_USER or EMAIL_PASS in .env file');
    process.exit(1);
}

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

console.log('Attempting to verify connection...');

transporter.verify(function (error, success) {
    if (error) {
        console.error('Connection Verification Failed:');
        console.error(error);
        console.log('\nTIP: If using Gmail, make sure you are using an APP PASSWORD, not your login password.');
    } else {
        console.log('Connection Verified Successfully!');
        console.log('Server is ready to take our messages');

        // Try sending a test email to self
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: process.env.EMAIL_USER,
            subject: 'Test Email form Event Tracker',
            text: 'If you see this, email notifications are working!'
        };

        transporter.sendMail(mailOptions, (err, info) => {
            if (err) {
                console.error('Send Mail Failed:', err);
            } else {
                console.log('Test Email Sent Successfully:', info.response);
            }
        });
    }
});
