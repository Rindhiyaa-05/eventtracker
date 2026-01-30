CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    roll_no TEXT,
    department TEXT,
    year TEXT,
    phone TEXT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('Student', 'Class Advisor', 'HOD', 'Principal'))
);

CREATE TABLE IF NOT EXISTS od_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    department TEXT NOT NULL,
    year TEXT NOT NULL,
    reason TEXT NOT NULL,
    location TEXT NOT NULL,
    from_datetime TEXT NOT NULL,
    to_datetime TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending',
    current_level TEXT NOT NULL DEFAULT 'Class Advisor',
    applied_on TEXT,
    type TEXT NOT NULL DEFAULT 'OD',
    FOREIGN KEY (student_id) REFERENCES users (id)
);
