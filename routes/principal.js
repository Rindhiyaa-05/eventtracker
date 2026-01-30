const express = require('express');
const router = express.Router();
const { sendNotification } = require('../utils/mailer');

const requirePrincipal = (req, res, next) => {
    if (req.session.user && req.session.user.role === 'Principal') {
        next();
    } else {
        res.redirect('/login');
    }
};

router.use(requirePrincipal);

router.get('/dashboard', (req, res) => {
    const db = req.db;

    // View requests where current_level is Principal
    const sql = `SELECT od_requests.*, users.name as student_name, users.roll_no, users.department, users.year
                 FROM od_requests 
                 JOIN users ON od_requests.student_id = users.id
                 WHERE od_requests.current_level = 'Principal'
                 AND od_requests.status = 'Pending'`;

    db.all(sql, [], (err, pendingRequests) => {
        if (err) return res.send("DB Error");
        res.render('principal_dashboard', { user: req.session.user, pendingRequests });
    });
});

router.post('/approve/:id', (req, res) => {
    const db = req.db;
    const requestId = req.params.id;

    // Principal Approve -> Status Approved, Level Completed
    // Fetch request details first
    db.get("SELECT od_requests.*, users.email as student_email, users.name as student_name FROM od_requests JOIN users ON od_requests.student_id = users.id WHERE od_requests.id = ?", [requestId], (err, request) => {
        if (err || !request) return res.send("Error");

        db.run("UPDATE od_requests SET status = 'Approved', current_level = 'Completed' WHERE id = ?", [requestId], (err) => {
            if (err) return res.send("Error");

            // Notify Student (Success)
            if (request.student_email) {
                const subject = `Application Approved: ${request.type || 'OD'}`;
                const html = `<p>Dear ${request.student_name},</p>
                              <p>Your <b>${request.type || 'OD'}</b> application has been <b>APPROVED</b> by the Principal.</p>
                              <p>Enjoy your event!</p>`;
                sendNotification(request.student_email, subject, html);
            }

            res.redirect('/principal/dashboard');
        });
    });
});

router.post('/reject/:id', (req, res) => {
    const db = req.db;
    const requestId = req.params.id;

    // Principal Reject -> Status Rejected, Level Completed
    // Fetch request details first
    db.get("SELECT od_requests.*, users.email as student_email, users.name as student_name FROM od_requests JOIN users ON od_requests.student_id = users.id WHERE od_requests.id = ?", [requestId], (err, request) => {
        if (err || !request) return res.send("Error");

        db.run("UPDATE od_requests SET status = 'Rejected', current_level = 'Completed' WHERE id = ?", [requestId], (err) => {
            if (err) return res.send("Error");

            // Notify Student
            if (request.student_email) {
                const subject = `Application Rejected: ${request.type || 'OD'}`;
                const html = `<p>Dear ${request.student_name},</p>
                              <p>Your <b>${request.type || 'OD'}</b> application has been <b>rejected</b> by the Principal.</p>`;
                sendNotification(request.student_email, subject, html);
            }

            res.redirect('/principal/dashboard');
        });
    });
});

module.exports = router;
