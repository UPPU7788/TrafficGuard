# TrafficGuard — Testing & Final Demonstration Guide

## 1. Automated Test Suites

### A. Backend API & Security Integration Tests (Node `node:test` + `supertest` + MongoMemoryServer)
From `TrafficGuard/backend`:
```bash
npm test
```
Covers:
- Citizen registration (duplicate prevention, confirmPassword validation, enforced `citizen` role).
- Email/mobile login, Mobile + OTP login, JWT validation, and RBAC denial (`403` on citizen accessing admin/officer routes).
- Vehicle CRUD, registration format validation, and duplicate registration prevention.
- Violation report submission with file upload validation, regional officer assignment, and status history.
- Officer verification workflow (`Under Review` -> `Additional Information Required` -> `Approved` -> `Challan Generated`), including duplicate challan prevention.
- Razorpay Test Mode order creation, HMAC-SHA256 signature verification, and duplicate payment prevention.
- Dispute submission, supervisor approval/rejection, refund request & finance processing, and AuditLog recording.
- Security checks: NoSQL injection payload stripping (`$ne`, `$gt`) and rejected unauthenticated requests.

### B. Frontend Production Build Verification
From `TrafficGuard/frontend`:
```bash
npm run build
```

### C. Postman Collection
Import `docs/TrafficGuard.postman_collection.json` into Postman to test every REST endpoint interactively.

---

## 2. Live Demonstration Walkthrough (B.Tech Viva / Evaluation)

1. **Public Landing Page (`/`)**: Showcase TrafficGuard branding, sample fine schedules disclaimer, live stats, public Challan Lookup (`CHL-2026-200002`), and the **TrafficGuard Assistant** AI chatbot widget.
2. **Citizen Flow (`aarav.sharma@trafficguard.demo` / `Password@123`)**:
   - View dashboard KPIs -> open **My Vehicles** -> register a vehicle.
   - Open **Report Violation** -> pin coordinates on the OpenStreetMap widget -> upload evidence photo -> click **Scan Plate & Scene with AI** -> submit and note generated `REP-...` ID.
3. **Traffic Officer Flow (`officer.vikram@trafficguard.demo` / `Password@123`)**:
   - Open **Assigned Reports** (scoped to Central Metro Zone) -> inspect evidence, map coordinates, and AI advisory cues -> click **Approve & Validate Report** -> generate official E-Challan from administrator fine schedule.
4. **Citizen Payment & PDF Flow**:
   - Log back in as Citizen -> open **My Challans** -> click **Pay Fine** -> complete Razorpay Test Mode verification -> download **Official PDF Receipt** and **Challan PDF**.
   - Raise a **Dispute** on an unpaid challan with supporting file.
5. **Supervisor Flow (`supervisor.rajesh@trafficguard.demo` / `Password@123`)**:
   - Review disputes & officer performance -> view **Analytics** (Recharts + AI Hotspot Clustering Map).
6. **Finance Flow (`finance.ananya@trafficguard.demo` / `Password@123`)**:
   - Verify payment records, export **CSV financial report**, and process supervisor-approved refund `RFD-2026-500001`.
7. **Administrator Flow (`admin@trafficguard.demo` / `Password@123`)**:
   - Demonstrate **Fine Schedules** (with change history), **User & Region Management**, and **Security & Audit Logs** (`/admin/audit-logs`).
