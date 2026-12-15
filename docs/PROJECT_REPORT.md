# TrafficGuard — B.Tech Final-Year Project Report

## 1. Abstract
Road safety enforcement relies heavily on timely reporting, transparent evidence verification, and accountable fine settlement. **TrafficGuard** is a full-stack **MERN (MongoDB, Express.js, React.js, Node.js)** platform for Traffic Violation Registration, Fine Calculation, and E-Challan Management. Citizens report violations with photo/video evidence, OpenStreetMap GPS coordinates, and optional Node.js Automatic Number Plate Recognition (ANPR). Regional Traffic Officers review evidence alongside advisory scene cues, approve or request clarifications, and generate e-challans from administrator-governed fine schedules. Citizens settle fines via Razorpay Test Mode with cryptographic HMAC-SHA256 backend verification, download PDF challans and receipts, or file disputes reviewed by Supervisors and refunded by Finance Staff.

## 2. Problem Statement & Motivation
Manual challan processing suffers from fragmented evidence storage, inconsistent fine calculations, delayed citizen notifications, and lack of transparent dispute/refund auditability. TrafficGuard unifies citizen reporting, officer adjudication, financial settlement, administrative governance, and decision-support AI into a single role-based platform.

## 3. Objectives
- Provide strict 5-role RBAC across **Citizen**, **Traffic Officer**, **Supervisor**, **Finance Staff**, and **Administrator**.
- Support evidence-backed violation reporting with **Cloudinary** cloud media (and local fallback) + **Leaflet/OpenStreetMap** geolocation.
- Enforce sequential workflow accountability (`Submitted` -> `Under Review` -> `Approved`/`Rejected`/`Additional Information Required` -> `Fine Generated` -> `Paid`/`Cancelled`/`Refunded`) with immutable status history and `AuditLogs`.
- Integrate **Razorpay Test Mode** with server-side order creation, HMAC-SHA256 verification, duplicate-payment prevention, and PDFKit receipts.
- Integrate **Node.js Advisory Decision-Support** (ANPR plate suggestions, violation scene cues, privacy-isolated TrafficGuard Assistant chatbot, and JavaScript K-Means hotspot clustering & regression forecasting) without ever delegating legal guilt to automation.

## 4. System Modules
1. **Authentication & Security Module**: JWT, bcrypt, email/mobile password login, mobile OTP login, rate limiting, Helmet headers, NoSQL injection sanitization, and AuditLog trail.
2. **Citizen Portal & Vehicle Registry**: Vehicle registration with format validation & duplicate prevention, violation reporting with Leaflet map & AI ANPR, report tracking, Razorpay checkout, PDF downloads, and dispute filing.
3. **Traffic Officer Operations**: Region-scoped queue, evidence preview, GPS map inspection, AI advisory cues, verification remarks, escalation, and challan generation.
4. **Supervisor Oversight**: Escalated case review, regional officer performance monitoring, dispute adjudication (cancel/reduce/reject), and refund approvals.
5. **Finance Operations**: Transaction verification, failed/pending monitoring, CSV exports, and authorized refund payouts.
6. **Administrator Governance**: User/role provisioning, region assignments, violation categories, sample fine schedules with change history, system settings, and Audit Logs.
7. **Node.js Intelligence & Analytics Engine**: Metadata/SVG ANPR suggestions, scene cue detection, TrafficGuard Assistant (built-in JS / optional OpenAI via Node `fetch`), and pure JavaScript K-Means hotspot clustering & linear trend forecasting.

## 5. Conclusion & Future Scope
TrafficGuard demonstrates an enterprise-structured civic enforcement workflow with full end-to-end auditability, security hardening, and human-in-the-loop AI assistance. Future extensions include live Vahan/Parivahan RTO registry integration, real-time RTSP CCTV stream ingestion, and native Android/iOS mobile apps.
