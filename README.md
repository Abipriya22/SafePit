# ⛏️ SafePit — Full Stack Mining Safety App
### Node.js + MySQL + React Native (Expo)

---

## 📁 Folder Structure

```
SafePit_Full/
├── backend/                        ← Node.js API Server
│   ├── .env                        ← ✏️ Set your MySQL password here
│   ├── package.json
│   ├── database/
│   │   └── schema.sql              ← All 6 tables from your ER diagram
│   └── src/
│       ├── index.js                ← Express + Socket.IO server
│       ├── config/
│       │   ├── db.js               ← MySQL connection pool
│       │   └── setup.js            ← One-time DB setup script
│       ├── middleware/
│       │   └── auth.js             ← JWT verification
│       ├── controllers/
│       │   ├── authController.js   ← Login, me, language update
│       │   ├── checklistController.js ← Role-based tasks, toggle
│       │   ├── sosController.js    ← SOS trigger + Socket.IO
│       │   ├── reportController.js ← Hazard reports
│       │   └── contentController.js ← Tips, statements, guidelines
│       └── routes/
│           ├── auth.js
│           ├── checklist.js
│           ├── sos.js
│           ├── report.js
│           └── content.js
│
└── frontend/                       ← React Native (Expo Router)
    ├── i18n/
    │   └── translations.ts         ← 5 languages: EN/HI/TA/TE/OD
    ├── services/
    │   └── api.ts                  ← ✏️ Set BASE URL here
    └── app/
        ├── _layout.tsx             ← Auth guard + navigation
        ├── index.tsx
        ├── login.tsx               ← Role select + language picker
        ├── worker.tsx              ← Dashboard: SOS + tips + progress
        ├── checklist.tsx           ← Role-based tasks with toggle
        ├── report.tsx              ← Hazard report submission
        ├── profile.tsx             ← Language change (saves to DB)
        ├── supervisor.tsx          ← Workers, alerts, reports
        ├── supervisor_profile.tsx
        ├── admin.tsx               ← Upload content, manage tasks
        └── admin_profile.tsx
```

---

## 🚀 Step-by-Step Setup

### STEP 1 — Backend Setup

```bash
cd SafePit_Full/backend
```

**Edit `.env` — set your MySQL password:**
```
DB_PASSWORD=your_actual_mysql_password
```

**Install dependencies:**
```bash
npm install
```

**Create database + tables + seed data (run once):**
```bash
npm run setup
```

**Start server:**
```bash
npm run dev        # development (auto-restart)
npm start          # production
```

Server → http://localhost:5000
Health → http://localhost:5000/api/health

---

### STEP 2 — Frontend Setup

```bash
cd SafePit_Full/frontend
```

**Install Expo packages:**
```bash
npm install
npx expo install @react-native-async-storage/async-storage
```

**Edit `services/api.ts` line 6 — set BASE URL:**

| Your Device       | BASE URL                          |
|-------------------|-----------------------------------|
| Android Emulator  | `http://10.0.2.2:5000/api`       |
| iOS Simulator     | `http://localhost:5000/api`       |
| Physical Phone    | `http://YOUR_PC_IP:5000/api`     |

> To find your PC IP: run `ipconfig` (Windows) or `ifconfig` (Mac)

**Run the app:**
```bash
npx expo start
```

---

## 🔑 Default Login Credentials

| Role       | Email                    | Password   |
|------------|--------------------------|------------|
| Worker     | rajesh@safepit.com       | abipriya   |
| Supervisor | suresh@safepit.com       | dharshini  |
| Admin      | xyz.admin@gmail.com      | 1234567    |

---

## ✨ Features Implemented

### 1. Multilanguage Support ✅
- **5 languages**: English, Hindi, Tamil, Telugu, Odia
- Worker/Supervisor can change language from Profile screen
- Admin can change from Admin Profile screen
- Language preference is **saved to MySQL** and loaded on login
- All UI text uses the translation system (`translations.ts`)
- Content (tips, statements, guidelines) fetched in preferred language

### 2. Role-Based Checklist ✅
- Admin uploads tasks via Admin → CHECKLIST tab
- Tasks stored in `checklist` table with `role_target` field
- Workers see only their role's tasks (`GET /api/checklist`)
- Workers can toggle tasks done/undone (saved to MySQL by date)
- Supervisor sees all workers' progress today
- Progress percentage shown with animated bar

### 3. SOS Alert Button ✅
- Red SOS button on Worker Dashboard
- Confirmation dialog before sending (prevents accidents)
- Triggers `POST /api/sos` → creates `sos_alert` record
- Creates `notification` record for supervisor
- **Real-time Socket.IO event** emitted to supervisor room
- Supervisor sees active SOS with badge count on Alerts tab
- Supervisor can Acknowledge / Resolve alerts

### 4. Positive Safety Prompts ✅
- Admin uploads positive statements and safety tips via Admin panel
- Stored with language tag in `reports` table
- Worker Dashboard fetches content in user's preferred language
- Random tip/statement shown each time worker opens app
- Falls back to English if preferred language content not available

---

## 🗄️ Database Tables (from your ER Diagram)

| Table            | Purpose                                    |
|------------------|--------------------------------------------|
| `user`           | Workers, supervisors, admins               |
| `incident_report`| Hazard reports submitted by workers        |
| `checklist`      | Role-based tasks uploaded by admin         |
| `sos_alert`      | Emergency SOS events with status           |
| `notification`   | Auto-generated for supervisor on SOS/report|
| `reports`        | Tips, statements, DGMS guidelines          |

---

## 🌐 API Endpoints

| Method | Endpoint                        | Access         |
|--------|---------------------------------|----------------|
| POST   | `/api/auth/login`               | Public         |
| GET    | `/api/auth/me`                  | All            |
| PUT    | `/api/auth/language`            | All            |
| GET    | `/api/checklist`                | Worker         |
| POST   | `/api/checklist/:id/complete`   | Worker         |
| POST   | `/api/checklist`                | Admin          |
| DELETE | `/api/checklist/:id`            | Admin          |
| GET    | `/api/checklist/workers-progress` | Sup/Admin    |
| POST   | `/api/sos`                      | Worker         |
| GET    | `/api/sos`                      | Sup/Admin      |
| PATCH  | `/api/sos/:id/acknowledge`      | Sup/Admin      |
| POST   | `/api/reports`                  | Worker         |
| GET    | `/api/reports`                  | All            |
| PATCH  | `/api/reports/:id/status`       | Sup/Admin      |
| GET    | `/api/content`                  | All            |
| POST   | `/api/content`                  | Admin          |
| GET    | `/api/content/stats`            | Sup/Admin      |
| GET    | `/api/content/notifications`    | All            |
