const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const { sendNotification } = require('../utils/mailer');

// --- LOGIN ---
router.get('/login', (req, res) => {
    res.render('login', { error: null });
});

router.post('/login', (req, res) => {
    const { email, password } = req.body;
    const db = req.db;

    db.get("SELECT * FROM users WHERE email = ?", [email], async (err, user) => {
        if (err) return res.render('login', { error: "Database error" });
        if (!user) return res.render('login', { error: "User not found" });

        const match = await bcrypt.compare(password, user.password);
        if (match) {
            req.session.user = user;
            // Redirect based on role
            if (user.role === 'Student') return res.redirect('/student/dashboard');
            if (user.role === 'Class Advisor') return res.redirect('/advisor/dashboard');
            if (user.role === 'HOD') return res.redirect('/hod/dashboard');
            if (user.role === 'Principal') return res.redirect('/principal/dashboard');
        } else {
            res.render('login', { error: "Invalid password" });
        }
    });
});

router.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

// --- REGISTRATION ---

// Student
router.get('/register/student', (req, res) => res.render('register_student', { error: null }));
router.post('/register/student', async (req, res) => {
    const { name, roll_no, department, year, phone, email, password } = req.body;

    // Validate Phone Number
    if (!/^\d{10}$/.test(phone)) {
        return res.render('register_student', { error: "Phone number must be exactly 10 digits" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const db = req.db;

    db.run(`INSERT INTO users (name, roll_no, department, year, phone, email, password, role) 
            VALUES (?, ?, ?, ?, ?, ?, ?, 'Student')`,
        [name, roll_no, department, year, phone, email, hashedPassword],
        (err) => {
            if (err) return res.render('register_student', { error: "Email already exists or DB error" });
            res.redirect('/login');
        }
    );
});

// Advisor
router.get('/register/advisor', (req, res) => res.render('register_advisor', { error: null }));
router.post('/register/advisor', async (req, res) => {
    const { name, department, year, email, password } = req.body;
    const db = req.db;

    // Check if an Advisor already exists for this Department and Year
    db.get("SELECT * FROM users WHERE role = 'Class Advisor' AND department = ? AND year = ?", [department, year], async (err, existingAdvisor) => {
        if (existingAdvisor) {
            return res.render('register_advisor', { error: `Class Advisor for ${department} Year ${year} already exists.` });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(`INSERT INTO users (name, department, year, email, password, role) 
                VALUES (?, ?, ?, ?, ?, 'Class Advisor')`,
            [name, department, year, email, hashedPassword],
            (err) => {
                if (err) return res.render('register_advisor', { error: "Email already exists or DB error" });
                res.redirect('/login');
            }
        );
    });
});

// HOD
router.get('/register/hod', (req, res) => res.render('register_hod', { error: null }));
router.post('/register/hod', async (req, res) => {
    const { name, department, email, password } = req.body;
    const db = req.db;

    // Check if an HOD already exists for this Department
    db.get("SELECT * FROM users WHERE role = 'HOD' AND department = ?", [department], async (err, existingHOD) => {
        if (existingHOD) {
            return res.render('register_hod', { error: `HOD for ${department} already exists.` });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(`INSERT INTO users (name, department, email, password, role) 
                VALUES (?, ?, ?, ?, 'HOD')`,
            [name, department, email, hashedPassword],
            (err) => {
                if (err) return res.render('register_hod', { error: "Email already exists or DB error" });
                res.redirect('/login');
            }
        );
    });
});

// Principal
router.get('/register/principal', (req, res) => res.render('register_principal', { error: null }));
router.post('/register/principal', async (req, res) => {
    const { name, email, password } = req.body;
    const db = req.db;

    // Check if a Principal already exists
    db.get("SELECT * FROM users WHERE role = 'Principal'", async (err, existingPrincipal) => {
        if (existingPrincipal) {
            return res.render('register_principal', { error: `A Principal account already exists.` });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(`INSERT INTO users (name, email, password, role) 
                VALUES (?, ?, ?, 'Principal')`,
            [name, email, hashedPassword],
            (err) => {
                if (err) return res.render('register_principal', { error: "Email already exists or DB error" });
                res.redirect('/login');
            }
        );
    });
});


// --- FORGOT PASSWORD ---

router.get('/forgot-password', (req, res) => res.render('forgot_password', { error: null }));

router.post('/forgot-password', (req, res) => {
    const { email } = req.body;
    const db = req.db;

    db.get("SELECT * FROM users WHERE email = ?", [email], (err, user) => {
        if (!user) return res.render('forgot_password', { error: "Email not found" });

        // Generate 4-digit OTP
        const otp = Math.floor(1000 + Math.random() * 9000).toString();

        // Store in session (Hackathon style) - Use user.email from DB to be precise
        req.session.otpContext = { email: user.email, code: otp };

        console.log(`\n[OTP SYSTEM] Password Reset OTP for ${user.email}: ${otp}\n`);

        const subject = 'Password Reset OTP';
        const html = `<p>Your One-Time Password (OTP) for resetting your password is: <b>${otp}</b></p>
                      <p>If you did not request this, please ignore this email.</p>`;

        // Send to the email verified from the database
        sendNotification(user.email, subject, html);

        res.redirect('/verify-otp');
    });
});

router.get('/verify-otp', (req, res) => {
    if (!req.session.otpContext) return res.redirect('/forgot-password');
    res.render('verify_otp', { error: null });
});

router.post('/verify-otp', (req, res) => {
    const { otp } = req.body;
    const context = req.session.otpContext;

    if (!context) return res.redirect('/forgot-password');

    if (context.code === otp) {
        req.session.resetEmail = context.email;
        delete req.session.otpContext; // Clear OTP
        res.redirect('/reset-password');
    } else {
        res.render('verify_otp', { error: "Invalid OTP" });
    }
});

router.get('/reset-password', (req, res) => {
    if (!req.session.resetEmail) return res.redirect('/forgot-password');
    res.render('reset_password', { error: null });
});

router.post('/reset-password', async (req, res) => {
    const { password } = req.body;
    const email = req.session.resetEmail;

    if (!email) return res.redirect('/forgot-password');

    const hashedPassword = await bcrypt.hash(password, 10);
    const db = req.db;

    db.run("UPDATE users SET password = ? WHERE email = ?", [hashedPassword, email], (err) => {
        if (err) return res.render('reset_password', { error: "DB Error" });

        delete req.session.resetEmail;
        res.redirect('/login');
    });
});

module.exports = router;
