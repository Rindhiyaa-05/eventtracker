const express = require('express');
const router = express.Router();
const { sendNotification } = require('../utils/mailer');

// Middleware to ensure user is Student
const requireStudent = (req, res, next) => {
    if (req.session.user && req.session.user.role === 'Student') {
        next();
    } else {
        res.redirect('/login');
    }
};

router.use(requireStudent);

router.get('/dashboard', (req, res) => {
    const db = req.db;
    const studentId = req.session.user.id;

    db.all(`SELECT r.*, u.name as student_name, u.roll_no 
            FROM od_requests r 
            JOIN users u ON r.student_id = u.id 
            WHERE r.student_id = ? 
            ORDER BY r.id DESC`, [studentId], (err, requests) => {
        if (err) return res.send("DB Error");
        res.render('student_dashboard', { user: req.session.user, requests });
    });
});

router.get('/apply', (req, res) => {
    res.render('apply_od', { user: req.session.user });
});

router.post('/apply', (req, res) => {
    const { reason, location, from_datetime, to_datetime, type, message } = req.body;
    const { id, department, year } = req.session.user;
    const db = req.db;

    // Default status: Pending, Level: Class Advisor
    const status = 'Pending';
    const current_level = 'Class Advisor';
    const applied_on = new Date().toISOString();

    db.run(`INSERT INTO od_requests (student_id, department, year, reason, location, from_datetime, to_datetime, status, current_level, applied_on, type, message)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, department, year, reason, location, from_datetime, to_datetime, status, current_level, applied_on, type || 'OD', message || ''],
        (err) => {
            if (err) {
                console.log(err);
                return res.send("Error applying for OD");
            }

            // Notify Class Advisor
            db.get("SELECT email FROM users WHERE role = 'Class Advisor' AND department = ? AND year = ?", [department, year], (err, row) => {
                if (row && row.email) {
                    const subject = `New ${type || 'OD'} Request from ${req.session.user.name}`;
                    const html = `
                    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                        <p>Respected Class Advisor,</p>
                        <p>Student <b>${req.session.user.name}</b> (${req.session.user.roll_no}) of <b>${department} - ${year} Year</b> has submitted a new <b>${type || 'OD'}</b> request.</p>
                        
                        <div style="background: #f9f9f9; padding: 15px; border-radius: 5px; margin: 20px 0;">
                            <p style="margin: 5px 0;"><b>Reason:</b> ${reason}</p>
                            <p style="margin: 5px 0;"><b>Location/Details:</b> ${location}</p>
                            <p style="margin: 5px 0;"><b>From:</b> ${from_datetime}</p>
                            <p style="margin: 5px 0;"><b>To:</b> ${to_datetime}</p>
                            ${message ? `<p style="margin: 15px 0 5px 0; border-top: 1px solid #ddd; padding-top: 10px;"><b>Student Message:</b><br><i>"${message}"</i></p>` : ''}
                        </div>
                        
                        <p>Please login to the portal to review and take action.</p>
                        <p><a href="http://localhost:3000/login" style="background: #007bff; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Login to Dashboard</a></p>
                    </div>`;
                    sendNotification(row.email, subject, html);
                }
            });

            res.redirect('/student/dashboard');
        }
    );
});

router.post('/delete/:id', (req, res) => {
    const db = req.db;
    const studentId = req.session.user.id;
    const requestId = req.params.id;

    // Students can only delete their own requests that are NOT pending
    db.run("DELETE FROM od_requests WHERE id = ? AND student_id = ? AND status != 'Pending'", [requestId, studentId], (err) => {
        if (err) return res.send("Error deleting request");
        res.redirect('/student/dashboard');
    });
});

router.post('/clear-history', (req, res) => {
    const db = req.db;
    const studentId = req.session.user.id;
    const { status } = req.body;

    if (status !== 'Approved' && status !== 'Rejected') {
        return res.send("Invalid status");
    }

    db.run("DELETE FROM od_requests WHERE student_id = ? AND status = ?", [studentId, status], (err) => {
        if (err) return res.send("Error clearing history");
        res.redirect('/student/dashboard');
    });
});

module.exports = router;
