const express = require('express');
const router = express.Router();
const { sendNotification } = require('../utils/mailer');

const requireAdvisor = (req, res, next) => {
    if (req.session.user && req.session.user.role === 'Class Advisor') {
        next();
    } else {
        res.redirect('/login');
    }
};

router.use(requireAdvisor);

router.get('/dashboard', (req, res) => {
    const db = req.db;
    const { department, year } = req.session.user;

    // View requests where dept & year match AND current_level is Class Advisor
    // Also showing history if needed, but primarily pending actions

    const sql = `SELECT od_requests.*, users.name as student_name, users.roll_no 
                 FROM od_requests 
                 JOIN users ON od_requests.student_id = users.id
                 WHERE od_requests.department = ? 
                 AND od_requests.year = ?
                 AND od_requests.current_level = 'Class Advisor'
                 AND od_requests.status = 'Pending'`;

    db.all(sql, [department, year], (err, pendingRequests) => {
        if (err) return res.send("DB Error");
        res.render('advisor_dashboard', { user: req.session.user, pendingRequests });
    });
});

router.post('/approve/:id', (req, res) => {
    const db = req.db;
    const requestId = req.params.id;

    // Advisor Approve Final -> Status Approved, Level Completed
    db.get("SELECT od_requests.*, users.email as student_email, users.name as student_name FROM od_requests JOIN users ON od_requests.student_id = users.id WHERE od_requests.id = ?", [requestId], (err, request) => {
        if (err || !request) return res.send("Error");

        db.run("UPDATE od_requests SET status = 'Approved', current_level = 'Completed' WHERE id = ?", [requestId], (err) => {
            if (err) return res.send("Error");

            // Notify Student
            if (request.student_email) {
                const subject = `Application Approved: ${request.type || 'OD'}`;
                const html = `<p>Dear ${request.student_name},</p>
                              <p>Your <b>${request.type || 'OD'}</b> application has been <b>APPROVED</b> by the Class Advisor.</p>`;
                sendNotification(request.student_email, subject, html);
            }

            // Notify HOD about the final approval
            db.get("SELECT email FROM users WHERE role = 'HOD' AND department = ?", [request.department], (err, row) => {
                if (row && row.email) {
                    const subject = `Approved ${request.type || 'OD'} Request: ${request.student_name}`;
                    const html = `<p>Class Advisor has <b>APPROVED</b> a <b>${request.type || 'OD'}</b> request from <b>${request.student_name}</b>.</p>
                                  <p><b>Reason:</b> ${request.reason}</p>
                                  <p><b>Location/Details:</b> ${request.location}</p>
                                  <p><b>From:</b> ${request.from_datetime}</p>
                                  <p><b>To:</b> ${request.to_datetime}</p>
                                  <p>This is for your information.</p>`;
                    sendNotification(row.email, subject, html);
                }
            });

            res.redirect('/advisor/dashboard');
        });
    });
});

router.post('/forward/:id', (req, res) => {
    const db = req.db;
    const requestId = req.params.id;

    // Advisor Forward -> Forward to HOD
    db.get("SELECT od_requests.*, users.email as student_email, users.name as student_name FROM od_requests JOIN users ON od_requests.student_id = users.id WHERE od_requests.id = ?", [requestId], (err, request) => {
        if (err || !request) return res.send("Error");

        db.run("UPDATE od_requests SET current_level = 'HOD' WHERE id = ?", [requestId], (err) => {
            if (err) return res.send("Error");

            // Notify Student
            if (request.student_email) {
                const studentSubject = `Application Update: ${request.type || 'OD'} Forwarded to HOD`;
                const studentHtml = `<p>Dear ${request.student_name},</p>
                              <p>Your <b>${request.type || 'OD'}</b> application has been <b>forwarded</b> by the Class Advisor to the HOD for further review.</p>`;
                sendNotification(request.student_email, studentSubject, studentHtml);
            }

            // Notify HOD
            db.get("SELECT email FROM users WHERE role = 'HOD' AND department = ?", [request.department], (err, row) => {
                if (row && row.email) {
                    const subject = `Forwarded ${request.type || 'OD'} Request: ${request.student_name}`;
                    const html = `<p>Class Advisor has forwarded a <b>${request.type || 'OD'}</b> request from <b>${request.student_name}</b>.</p>
                                  <p><b>Reason:</b> ${request.reason}</p>
                                  <p><b>Location/Details:</b> ${request.location}</p>
                                  <p><b>From:</b> ${request.from_datetime}</p>
                                  <p><b>To:</b> ${request.to_datetime}</p>
                                  <p>Please login to review.</p>`;
                    sendNotification(row.email, subject, html);
                }
            });

            res.redirect('/advisor/dashboard');
        });
    });
});

router.post('/reject/:id', (req, res) => {
    const db = req.db;
    const requestId = req.params.id;

    // Advisor Reject -> Status Rejected, Level Completed
    // Fetch request details first to notify student
    db.get("SELECT od_requests.*, users.email as student_email, users.name as student_name FROM od_requests JOIN users ON od_requests.student_id = users.id WHERE od_requests.id = ?", [requestId], (err, request) => {
        if (err || !request) return res.send("Error");

        db.run("UPDATE od_requests SET status = 'Rejected', current_level = 'Completed' WHERE id = ?", [requestId], (err) => {
            if (err) return res.send("Error");

            // Notify Student
            if (request.student_email) {
                const subject = `Application Rejected: ${request.type || 'OD'}`;
                const html = `<p>Dear ${request.student_name},</p>
                              <p>Your <b>${request.type || 'OD'}</b> application has been <b>rejected</b> by Class Advisor.</p>`;
                sendNotification(request.student_email, subject, html);
            }

            res.redirect('/advisor/dashboard');
        });
    });
});

module.exports = router;
