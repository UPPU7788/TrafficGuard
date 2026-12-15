# TrafficGuard — Installation, Credentials & Deployment Guide

## 1. Local Development Setup

### Prerequisites
- **Node.js** v18+ (tested on Node v25.2.1)
- **MongoDB Atlas** URI (or local MongoDB; if neither is running, TrafficGuard automatically starts an embedded `mongodb-memory-server` for immediate local evaluation!)

### Step 1: Configure Environment Files
Copy each `.env.example` to `.env`:
- `backend/.env` (from `backend/.env.example`)
- `frontend/.env` (from `frontend/.env.example`)

### Step 2: Install Dependencies & Build Frontend
From `TrafficGuard/`:
```bash
npm run setup
```

### Step 3: Run TrafficGuard Locally (Pure Node.js + Express.js + React.js)
1. **Development Mode** (`Backend :5000` + `Vite Frontend :5173`):
   ```bash
   npm run dev
   ```
2. **Unified Production Mode** (`http://localhost:5000`):
   ```bash
   npm start
   ```

---

## 2. Obtaining & Configuring External Service Credentials

TrafficGuard works locally out-of-the-box using built-in fallbacks (`mongodb-memory-server`, local `/uploads`, Razorpay Test Mode fallback, JSON email transport, and native Node.js AI/analytics engine). When deploying or testing live integrations, obtain keys as follows:

### A. MongoDB Atlas
1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) -> Create a free `M0` cluster.
2. Create a database user under **Database Access** and whitelist your IP (or `0.0.0.0/0` for Render) under **Network Access**.
3. Copy the connection string and set `MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/trafficguard` and `USE_IN_MEMORY_FALLBACK=false` in `backend/.env`.

### B. Cloudinary (Photo & Video Evidence Storage)
1. Sign up at [Cloudinary](https://cloudinary.com/) -> Dashboard -> copy **Cloud Name**, **API Key**, and **API Secret**.
2. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `backend/.env`.

### C. Razorpay Test Mode
1. Create a [Razorpay](https://razorpay.com/) account and switch the dashboard toggle to **Test Mode**.
2. Go to **Account & Settings -> API Keys** and generate a Test Key pair (`rzp_test_...`).
3. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `backend/.env`.
4. (Optional) Configure a Webhook pointing to `https://<your-backend>/api/payments/webhook` and set `RAZORPAY_WEBHOOK_SECRET`.

### D. Nodemailer (Email & Staff Invitation Notifications)
1. Use Gmail App Passwords, Brevo, Mailtrap, or Ethereal SMTP.
2. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` in `backend/.env`.

### E. Optional OpenAI Assistant Provider
- By default, **TrafficGuard Assistant** runs natively inside Node.js.
- To optionally enable OpenAI completions, set `LLM_PROVIDER=openai` and `OPENAI_API_KEY=sk-...` in `backend/.env`.

---

## 3. Production Deployment Guide (Single Node.js Web Service)

### Unified App -> Render (Node.js Web Service)
1. Import the repository in [Render](https://render.com/) using `render.yaml`.
2. Build Command: `npm --prefix backend install && npm --prefix frontend install && npm --prefix frontend run build`
3. Start Command: `npm --prefix backend start`
4. Configure `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL`, `CLOUDINARY_*`, `RAZORPAY_*`, and `SMTP_*`.
