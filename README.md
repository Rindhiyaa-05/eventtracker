# College OD / Event Tracker System

A complete hackathon-ready OD (On Duty) tracking system for colleges, built with Node.js, Express, and SQLite.

## Features
- **Role-Based Access**: Student, Class Advisor, HOD, Principal.
- **Workflow**: 
  - Student applies for OD -> 
  - Advisor Approves -> 
  - HOD Approves -> 
  - Principal Approves -> 
  - **Status: Approved**.
- **Status Tracking**: Visual indicators for Pending (Yellow), Approved (Green), and Rejected (Red).
- **Security**: Session-based auth and BCrypt password hashing.

## Tech Stack
- **Backend**: Node.js, Express.js
- **Database**: SQLite
- **Frontend**: EJS, CSS (Vanilla)

## Project Structure
```
event_tracker/
├── server.js          # Main application status
├── database.db        # SQLite Database (Auto-created)
├── schema.sql         # Database Schema
├── routes/            # Route handlers for each role
├── views/             # EJS Templates
├── public/            # Static assets (CSS)
└── package.json       # Dependencies
```

## How to Run Locally

### Prerequisites
- Node.js installed

### Steps
1. Navigate to the project directory:
   ```bash
   cd event_tracker
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   node server.js
   ```
4. Open your browser at: `http://localhost:3000`

## Default Credentials
- **Principal**: 
  - Email: `principal@college.edu`
  - Password: `admin`

## User Registration
- **Students**: Register via the "Student" link on the login page.
- **Advisors/HODs**: Register via their respective links. 
- *Note: Ensure Students apply with a Department/Year that matches the Advisor's Department/Year.*
