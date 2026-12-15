# TrafficGuard — REST API Specification

Base URL (Express API): `http://localhost:5000/api`  
Intelligence & Analytics Endpoints (Node.js): `http://localhost:5000/api/ai`

All protected routes require header: `Authorization: Bearer <JWT_TOKEN>`.

## 1. Authentication (`/api/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| POST | `/api/auth/register` | Public | Register Citizen account (validates email/phone uniqueness & confirmPassword; enforces `role: 'citizen'`). |
| POST | `/api/auth/login` | Public | Login using `email` or `identifier` (email or mobile) + `password`. |
| POST | `/api/auth/request-otp` | Public | Generate 6-digit login OTP for registered mobile number. |
| POST | `/api/auth/verify-otp` | Public | Verify mobile + OTP and return JWT token. |
| POST | `/api/auth/forgot-password` | Public | Generate 6-digit reset token (15-min expiry). |
| POST | `/api/auth/reset-password` | Public | Reset password with reset token. |
| GET | `/api/auth/me` | Authenticated | Return active user profile. |
| PUT | `/api/auth/profile` | Authenticated | Update name, phone, address, city, district, state, preferredRegion. |
| PUT | `/api/auth/change-password` | Authenticated | Update password after verifying current password. |

## 2. Public Portal (`/api/public`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| GET | `/api/public/landing` | Public | Aggregate portal stats, active regions, categories, and sample fine schedules. |
| GET | `/api/public/challan-lookup?query=...` | Public | Search challans by Challan Number or Vehicle Registration Number. |

## 3. Vehicles (`/api/vehicles`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| GET | `/api/vehicles` | Authenticated | Citizens view own vehicles; staff view filtered vehicles. |
| POST | `/api/vehicles` | Authenticated | Register vehicle (validates format & prevents duplicate `(owner, registrationNumber)`). |
| PUT | `/api/vehicles/:id` | Owner / Admin | Update vehicle details. |
| DELETE | `/api/vehicles/:id` | Owner / Admin | Remove vehicle record. |

## 4. Violation Reports (`/api/reports`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| GET | `/api/reports` | Authenticated | Role-scoped list with pagination (`page`, `limit`), `status`, `category`, `region`, `startDate`, `endDate`, `search`. |
| GET | `/api/reports/export/csv` | Officer, Supervisor, Admin | Export filtered reports as CSV. |
| GET | `/api/reports/:id` | Owner / Regional Officer / Supervisor / Admin | Detailed report view with evidence, GPS coordinates, and status history. |
| POST | `/api/reports` | Citizen | Submit report (`multipart/form-data` up to 5 files, max 15MB each, Cloudinary/local). |
| POST | `/api/reports/:id/additional-info` | Citizen | Upload clarification & additional evidence when requested. |
| PUT | `/api/reports/:id/review` | Officer, Supervisor, Admin | Actions: `under_review`, `approve`/`validate`, `reject`, `request_info`, `escalate`, `close`. |

## 5. Challans (`/api/challans`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| GET | `/api/challans` | Authenticated | List challans with live server-side late fee calculation & pagination. |
| GET | `/api/challans/export/csv` | Officer, Supervisor, Finance, Admin | Export challans as CSV. |
| GET | `/api/challans/:id` | Owner / Staff | Detailed challan view with linked payments and disputes. |
| GET | `/api/challans/:id/pdf` | Owner / Staff | Download official PDF Challan notice generated via PDFKit. |
| POST | `/api/challans` | Officer, Admin | Generate challan from Approved/Validated report & active FineSchedule (blocks duplicates). |

## 6. Payments (`/api/payments`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| POST | `/api/payments/create-order` | Citizen | Create backend Razorpay Test Mode order (`Processing` payment record). |
| POST | `/api/payments/verify` | Citizen | Verify HMAC-SHA256 payment signature & atomically mark Challan `Paid`. |
| POST | `/api/payments/webhook` | Razorpay Webhook | Verify `x-razorpay-signature` and process `payment.captured` / `payment.failed`. |
| POST | `/api/payments/simulate` | Citizen | Safe local test-mode payment fallback. |
| GET | `/api/payments` | Citizen, Finance, Supervisor, Admin | List payment history with pagination. |
| GET | `/api/payments/export/csv` | Finance, Supervisor, Admin | Export financial transaction log as CSV. |
| GET | `/api/payments/:id/receipt-pdf` | Owner / Staff | Download PDF Payment Receipt. |
| PUT | `/api/payments/:id/verify` | Finance, Admin | Finance staff audit verification stamp. |

## 7. Disputes & Refunds (`/api/disputes`, `/api/refunds`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| GET | `/api/disputes` | Citizen, Supervisor, Admin | List disputes. |
| POST | `/api/disputes` | Citizen | File challan dispute with category, reason, explanation & supporting files. |
| POST | `/api/disputes/:id/additional-info` | Citizen | Submit requested dispute clarification. |
| PUT | `/api/disputes/:id/review` | Supervisor, Admin | Actions: `under_review`, `request_info`, `approve` (cancel or reduce fine), `reject`. |
| GET | `/api/refunds` | Citizen, Supervisor, Finance, Admin | List refund requests. |
| POST | `/api/refunds` | Citizen, Supervisor, Admin | Request refund linked to a verified successful payment. |
| PUT | `/api/refunds/:id/supervisor-review` | Supervisor, Admin | Approve or reject refund request. |
| PUT | `/api/refunds/:id/process` | Finance, Admin | Process authorized refund (triggers Razorpay Refund API when live test ID exists). |

## 8. Admin, Analytics, Notifications & AI (`/api/admin`, `/api/notifications`, `/api/ai`)

- `GET /api/admin/users`, `POST /api/admin/users`, `PUT /api/admin/users/:id`, `DELETE /api/admin/users/:id`
- `GET/POST/PUT/DELETE /api/admin/regions` & `/api/admin/categories`
- `GET/POST/PUT /api/admin/fine-schedules` (tracks `changeHistory`)
- `POST /api/admin/assign-officer`
- `GET /api/admin/analytics`, `GET /api/admin/officer-performance`, `GET /api/admin/audit-logs`
- `GET /api/notifications`, `PUT /api/notifications/:id/read`, `PUT /api/notifications/read-all`
- `POST /api/ai/anpr`, `POST /api/ai/detect-violation`, `POST /api/ai/chat`, `GET /api/ai/analytics`
