const express = require('express');
const router = express.Router();
const { sendNotification } = require('../utils/mailer');

const requireHOD = (req, res, next) => {
    if (req.session.user && req.session.user.role === 'HOD') {
        next();
    } else {
        res.redirect('/login');
    }
};

router.use(requireHOD);

router.get('/dashboard', (req, res) => {
    const db = req.db;
    const { department } = req.session.user;

    // View requests where dept matches AND current_level is HOD
    const sql = `SELECT od_requests.*, users.name as student_name, users.roll_no 
                 FROM od_requests 
                 JOIN users ON od_requests.student_id = users.id
                 WHERE od_requests.department = ? 
                 AND od_requests.current_level = 'HOD'
                 AND od_requests.status = 'Pending'`;

    db.all(sql, [department], (err, pendingRequests) => {
        if (err) return res.send("DB Error");
        res.render('hod_dashboard', { user: req.session.user, pendingRequests });
    });
});

router.post('/approve/:id', (req, res) => {
    const db = req.db;
    const requestId = req.params.id;

    // HOD Approve Final -> Status Approved, Level Completed
    db.get("SELECT od_requests.*, users.email as student_email, users.name as student_name FROM od_requests JOIN users ON od_requests.student_id = users.id WHERE od_requests.id = ?", [requestId], (err, request) => {
        if (err || !request) return res.send("Error");

        db.run("UPDATE od_requests SET status = 'Approved', current_level = 'Completed' WHERE id = ?", [requestId], (err) => {
            if (err) return res.send("Error");

            // Notify Student
            if (request.student_email) {
                const subject = `Application Approved: ${request.type || 'OD'}`;
                const html = `<p>Dear ${request.student_name},</p>
                              <p>Your <b>${request.type || 'OD'}</b> application has been <b>APPROVED</b> by the HOD.</p>`;
                sendNotification(request.student_email, subject, html);
            }

            res.redirect('/hod/dashboard');
        });
    });
});

router.post('/forward/:id', (req, res) => {
    const db = req.db;
    const requestId = req.params.id;

    // HOD Forward -> Forward to Principal
    db.get("SELECT od_requests.*, users.email as student_email, users.name as student_name FROM od_requests JOIN users ON od_requests.student_id = users.id WHERE od_requests.id = ?", [requestId], (err, request) => {
        if (err || !request) return res.send("Error");

        db.run("UPDATE od_requests SET current_level = 'Principal' WHERE id = ?", [requestId], (err) => {
            if (err) return res.send("Error");

            // Notify Student
            if (request.student_email) {
                const studentSubject = `Application Update: ${request.type || 'OD'} Forwarded to Principal`;
                const studentHtml = `<p>Dear ${request.student_name},</p>
                              <p>Your <b>${request.type || 'OD'}</b> application has been <b>forwarded</b> by the HOD to the Principal for final approval.</p>`;
                sendNotification(request.student_email, studentSubject, studentHtml);
            }

            // Notify Principal
            db.get("SELECT email FROM users WHERE role = 'Principal'", (err, row) => {
                if (row && row.email) {
                    const subject = `Forwarded ${request.type || 'OD'} Request: ${request.student_name}`;
                    const html = `<p>HOD has forwarded a <b>${request.type || 'OD'}</b> request from <b>${request.student_name}</b>.</p>
                                  <p><b>Reason:</b> ${request.reason}</p>
                                  <p><b>Location/Details:</b> ${request.location}</p>
                                  <p><b>From:</b> ${request.from_datetime}</p>
                                  <p><b>To:</b> ${request.to_datetime}</p>
                                  <p>Please login to review.</p>`;
                    sendNotification(row.email, subject, html);
                }
            });

            res.redirect('/hod/dashboard');
        });
    });
});

router.post('/reject/:id', (req, res) => {
    const db = req.db;
    const requestId = req.params.id;

    // HOD Reject -> Status Rejected, Level Completed
    // Fetch request first
    db.get("SELECT od_requests.*, users.email as student_email, users.name as student_name FROM od_requests JOIN users ON od_requests.student_id = users.id WHERE od_requests.id = ?", [requestId], (err, request) => {
        if (err || !request) return res.send("Error");

        db.run("UPDATE od_requests SET status = 'Rejected', current_level = 'Completed' WHERE id = ?", [requestId], (err) => {
            if (err) return res.send("Error");

            // Notify Student
            if (request.student_email) {
                const subject = `Application Rejected: ${request.type || 'OD'}`;
                const html = `<p>Dear ${request.student_name},</p>
                              <p>Your <b>${request.type || 'OD'}</b> application has been <b>rejected</b> by the HOD.</p>`;
                sendNotification(request.student_email, subject, html);
            }

            res.redirect('/hod/dashboard');
        });
    });
});

module.exports = router;
