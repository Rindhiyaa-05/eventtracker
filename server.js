const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const session = require('express-session');
const bcrypt = require('bcrypt');
const path = require('path');
const fs = require('fs');

const app = express();
const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath);

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));
app.use(session({
    secret: 'hackathon-secret-key',
    resave: false,
    saveUninitialized: false
}));

// View Engine
app.set('view engine', 'ejs');

// Global Date Formatter Helper
app.locals.formatDate = (isoString) => {
    if (!isoString) return '';

    // Check if it looks like a date only (YYYY-MM-DD -> 10 chars)
    if (isoString.length === 10 && isoString.includes('-')) {
        const date = new Date(isoString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric', month: 'short', day: 'numeric',
            // Use UTC to prevent local timezone adjustments for date-only strings
            timeZone: 'UTC'
        });
    }

    const date = new Date(isoString);
    return date.toLocaleString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric',
        hour: 'numeric', minute: 'numeric', hour12: true
    });
};

// Database Initialization
const schemaPath = path.join(__dirname, 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');

db.serialize(() => {
    db.exec(schema, (err) => {
        if (err) {
            console.error("Database schema init error:", err);
        } else {
            console.log("Database initialized.");

        }
    });

    // Migration: Add applied_on column if not exists (for existing databases)
    db.run("ALTER TABLE od_requests ADD COLUMN applied_on TEXT", (err) => {
        // If error, it likely means column exists, which is fine.
        if (!err) {
            console.log("Migration: Added 'applied_on' column to od_requests.");
        }

        // Backfill existing NULL records with current time - Run always to fix missing data
        db.run("UPDATE od_requests SET applied_on = datetime('now') WHERE applied_on IS NULL", (err) => {
            if (!err) console.log("Migration: Backfilled 'applied_on' data.");
        });
    });

    // Migration: Add type column if not exists
    db.run("ALTER TABLE od_requests ADD COLUMN type TEXT DEFAULT 'OD'", (err) => {
        if (!err) {
            console.log("Migration: Added 'type' column to od_requests.");
        }
        // Backfill existing NULL records with 'OD'
        db.run("UPDATE od_requests SET type = 'OD' WHERE type IS NULL", (err) => {
            if (!err) console.log("Migration: Backfilled 'type' data.");
        });
    });

    // Migration: Add message column if not exists
    db.run("ALTER TABLE od_requests ADD COLUMN message TEXT", (err) => {
        if (!err) {
            console.log("Migration: Added 'message' column to od_requests.");
        }
    });
});

// Make DB accessible to routes
app.use((req, res, next) => {
    req.db = db;
    next();
});

// Routes
const authRoutes = require('./routes/auth');
const studentRoutes = require('./routes/student');
const advisorRoutes = require('./routes/advisor');
const hodRoutes = require('./routes/hod');
const principalRoutes = require('./routes/principal');

app.use('/', authRoutes);
app.use('/student', studentRoutes);
app.use('/advisor', advisorRoutes);
app.use('/hod', hodRoutes);
app.use('/principal', principalRoutes);

// Home Redirect
// Home Redirect
app.get('/', (req, res) => {
    // If logged in, go to dashboard
    if (req.session.user) {
        if (req.session.user.role === 'Student') return res.redirect('/student/dashboard');
        if (req.session.user.role === 'Class Advisor') return res.redirect('/advisor/dashboard');
        if (req.session.user.role === 'HOD') return res.redirect('/hod/dashboard');
        if (req.session.user.role === 'Principal') return res.redirect('/principal/dashboard');
    }
    // If not logged in, show Welcome Page
    res.render('welcome');
});

// Register Choice Page
app.get('/register', (req, res) => {
    res.render('choose_register');
});

const { verifyConnection } = require('./utils/mailer');

const PORT = 3000;
app.listen(PORT, async () => {
    console.log(`Server running at http://localhost:${PORT}`);
    // Check Email Connection on Startup
    await verifyConnection();
});
