# TrafficGuard — Traffic Violation Registration, Fine & Challan Management System

TrafficGuard is a full-stack **MERN (MongoDB, Express.js, React.js, Node.js)** civic enforcement platform supporting citizen violation reporting, OpenStreetMap incident geolocation, native Node.js ANPR & advisory decision support, regional officer verification, administrator-governed fine schedules, Razorpay Test Mode e-challan payments, PDF challan/receipt generation, dispute adjudication, financial refunds, staff onboarding, and immutable audit logging.

---

## Technology Stack

- **Database**: MongoDB (MongoDB Atlas / Local MongoDB with Mongoose ODM + automatic `mongodb-memory-server` academic demo fallback)
- **Backend (`backend/`)**: Node.js, Express.js, JWT, bcryptjs, Helmet, `express-rate-limit`, Multer, Cloudinary Node.js SDK, Razorpay Test Mode (HMAC-SHA256 verification), Nodemailer, PDFKit, native Node.js Intelligence & Analytics Services
- **Frontend (`frontend/`)**: React 18, Vite, JavaScript, Tailwind CSS, React Router, Axios, Recharts, Leaflet (OpenStreetMap), Lucide React, React Icons, Sonner

---

## Project Structure

```text
TrafficGuard/
├── frontend/                 # React.js + Vite Client Application
│   ├── src/
│   │   ├── components/       # BrandLogo, ViolationMap (Leaflet), TrafficGuardChatbot, StatCard, FileUploadZone, etc.
│   │   ├── context/          # AuthContext (Email/Mobile/Staff ID + Password, Mobile OTP, JWT session)
│   │   ├── layouts/          # Responsive Role-Based DashboardLayout
│   │   ├── pages/            # Public (separate Citizen/Officer/Admin logins), Citizen, Officer, Supervisor, Finance, Admin (incl. Manage Staff & AuditLogs)
│   │   ├── routes/           # ProtectedRoute RBAC guard
│   │   └── utils/            # Formatters & protected PDF/CSV blob downloader
│   └── .env.example
├── backend/                  # Node.js + Express.js REST API Server
│   ├── config/               # MongoDB Atlas + In-Memory fallback connector
│   ├── controllers/          # Auth, Public, Vehicle, Report, Challan, Payment, Dispute, Refund, Admin, AI Intelligence
│   ├── middleware/           # JWT RBAC, Multer upload validation, Helmet/NoSQL Sanitizer/Rate Limiter
│   ├── models/               # 13 Mongoose schemas (Users, Vehicles, ViolationReports, Challans, Payments, Disputes, Refunds, FineSchedules, Regions, ViolationCategories, Notifications, SystemSettings, AuditLogs)
│   ├── routes/               # Modular Express routers
│   ├── services/             # Cloudinary, Razorpay verify, PDFKit, Nodemailer, Notifications, AuditLog, AI Engine Service (Node.js)
│   ├── tests/                # Automated Node + Supertest integration & security test suite
│   └── .env.example
├── docs/                     # Architecture, UML/ER/DFD diagrams, API docs, Deployment & Project Report
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_DOCUMENTATION.md
│   ├── INSTALLATION_AND_DEPLOYMENT.md
│   ├── TESTING_AND_DEMO_GUIDE.md
│   ├── PROJECT_REPORT.md
│   └── TrafficGuard.postman_collection.json
├── scripts/                  # Node.js start.js & dev.js launchers
└── package.json
```

---

## Quick Start (Local)

1. **Install & Build Frontend/Backend**:
   ```bash
   npm run setup
   ```
2. **Run Unified Application** (Node.js + Express.js + React.js on `http://localhost:5000`):
   ```bash
   npm start
   ```
   Or run development servers with hot reload (`Backend :5000` + `Vite Frontend :5173`):
   ```bash
   npm run dev
   ```

---

## Automated Tests

- **Backend Integration & Security Tests**: `npm --prefix backend test`
- **Frontend Production Build**: `npm --prefix frontend run build`

---

## Demo Accounts (Password: `Password@123`)

| Role | Name | Email | Login Portal |
| :--- | :--- | :--- | :--- |
| **Citizen** | Aarav Sharma | `aarav.sharma@trafficguard.demo` | `/citizen/login` |
| **Traffic Officer** | Inspector Vikram Singh | `officer.vikram@trafficguard.demo` | `/officer/login` |
| **Supervisor** | Rajesh Khanna | `supervisor.rajesh@trafficguard.demo` | `/admin/login` |
| **Finance Staff** | Ananya Verma | `finance.ananya@trafficguard.demo` | `/admin/login` |
| **Administrator** | Dr. Suresh Kulkarni | `admin@trafficguard.demo` | `/admin/login` |

See [`docs/INSTALLATION_AND_DEPLOYMENT.md`](docs/INSTALLATION_AND_DEPLOYMENT.md) for credential setup (MongoDB Atlas, Cloudinary, Razorpay Test Mode, Nodemailer SMTP) and Render/Vercel deployment steps.
