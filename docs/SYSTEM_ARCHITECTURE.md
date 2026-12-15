# TrafficGuard — System Architecture & UML / Data Flow Diagrams

## 1. High-Level Multi-Tier Architecture

TrafficGuard follows a clean, unified 3-tier MERN architecture powered by Node.js, Express.js, React.js, and MongoDB:

```mermaid
flowchart LR
  subgraph ClientTier["Presentation Tier (React + Vite + Tailwind + Leaflet)"]
    UI["5 Role Dashboards + Public Landing + Chatbot"]
  end

  subgraph ApiTier["Application Tier (Node.js + Express REST API)"]
    SEC["Helmet + CORS + Rate Limiter + NoSQL Sanitizer + JWT/RBAC"]
    CTRL["Controllers: Auth, Vehicles, Reports, Challans, Payments, Disputes, Refunds, Admin, Intelligence"]
    SVC["Services: Cloudinary, Razorpay Verify, PDFKit, Nodemailer, AuditLog, Node AI Engine"]
  end

  subgraph DataTier["Data & Cloud Integrations"]
    MDB[("MongoDB Atlas / Local + In-Memory Fallback")]
    CLD["Cloudinary Media CDN"]
    RZP["Razorpay Test Mode"]
    SMTP["Nodemailer SMTP"]
  end

  UI -->|HTTPS + JWT| SEC --> CTRL --> SVC
  SVC --> MDB
  SVC --> CLD
  SVC --> RZP
  SVC --> SMTP
```

---

## 2. Use Case Diagram

```mermaid
flowchart TB
  Citizen(("Citizen"))
  Officer(("Traffic Officer"))
  Supervisor(("Supervisor"))
  Finance(("Finance Staff"))
  Admin(("Administrator"))

  subgraph TrafficGuardSystem["TrafficGuard Platform"]
    UC1["Register / Login / Mobile OTP"]
    UC2["Manage Registered Vehicles"]
    UC3["Report Violation + Upload Evidence + Pin Map + AI ANPR"]
    UC4["Track Report Status & Submit Additional Info"]
    UC5["Review Regional Reports & AI Advisory Cues"]
    UC6["Approve / Reject / Request Info / Escalate"]
    UC7["Generate E-Challan from Fine Schedule"]
    UC8["Pay Challan (Razorpay Test Mode) & Download PDF Receipt"]
    UC9["Raise & Track Challan Disputes"]
    UC10["Adjudicate Disputes, Approve Refunds & Monitor Officers"]
    UC11["Verify Payments, Process Refunds & Export Financial Reports"]
    UC12["Manage Users, Roles, Regions, Fine Schedules & Audit Logs"]
  end

  Citizen --> UC1
  Citizen --> UC2
  Citizen --> UC3
  Citizen --> UC4
  Citizen --> UC8
  Citizen --> UC9

  Officer --> UC1
  Officer --> UC5
  Officer --> UC6
  Officer --> UC7

  Supervisor --> UC1
  Supervisor --> UC10

  Finance --> UC1
  Finance --> UC11

  Admin --> UC1
  Admin --> UC12
```

---

## 3. Entity-Relationship (ER) Database Diagram

```mermaid
erDiagram
  USERS ||--o{ VEHICLES : owns
  USERS ||--o{ VIOLATION_REPORTS : submits
  REGIONS ||--o{ USERS : assigns
  REGIONS ||--o{ VIOLATION_REPORTS : covers
  VIOLATION_CATEGORIES ||--|| FINE_SCHEDULES : defines
  VIOLATION_CATEGORIES ||--o{ VIOLATION_REPORTS : categorizes
  VIOLATION_REPORTS ||--o| CHALLANS : generates
  USERS ||--o{ CHALLANS : issues
  CHALLANS ||--o{ PAYMENTS : receives
  CHALLANS ||--o{ DISPUTES : contested_by
  PAYMENTS ||--o{ REFUNDS : refunded_via
  DISPUTES ||--o{ REFUNDS : triggers
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ AUDIT_LOGS : performs
```

---

## 4. Class Diagram (Core Domain Models)

```mermaid
classDiagram
  class User {
    +ObjectId _id
    +String name
    +String email
    +String phone
    +String role
    +ObjectId region
    +ObjectId preferredRegion
    +String district
    +Boolean isActive
    +comparePassword()
  }
  class Vehicle {
    +ObjectId _id
    +ObjectId owner
    +String registrationNumber
    +String vehicleType
    +String brand
    +String model
    +String registrationState
  }
  class ViolationReport {
    +ObjectId _id
    +String reportNumber
    +String vehicleNumber
    +Number latitude
    +Number longitude
    +String status
    +Object aiSuggestions
    +Array statusHistory
  }
  class Challan {
    +ObjectId _id
    +String challanNumber
    +Number fineAmount
    +Number lateFee
    +Number totalPayable
    +Date dueDate
    +String paymentStatus
  }
  class Payment {
    +ObjectId _id
    +String transactionId
    +String receiptNumber
    +String razorpayOrderId
    +String razorpayPaymentId
    +String status
  }
  class Dispute {
    +ObjectId _id
    +String disputeNumber
    +String disputeCategory
    +String status
    +Number challanAdjustedAmount
  }

  User "1" --> "*" Vehicle
  User "1" --> "*" ViolationReport
  ViolationReport "1" --> "0..1" Challan
  Challan "1" --> "*" Payment
  Challan "1" --> "*" Dispute
```

---

## 5. Sequence Diagrams

### 5.1 Violation Reporting, Officer Verification & Challan Generation

```mermaid
sequenceDiagram
  actor C as Citizen
  participant FE as React Frontend
  participant API as Express Backend (Node.js)
  participant CLD as Cloudinary / Storage
  participant DB as MongoDB
  actor O as Traffic Officer

  C->>FE: Upload photo & click Scan Plate
  FE->>API: POST /api/ai/anpr
  API-->>FE: Editable plate suggestion + confidence
  C->>FE: Submit report with map coordinates
  FE->>API: POST /api/reports (multipart)
  API->>CLD: Store evidence image/video
  API->>DB: Save ViolationReport (Submitted) + AuditLog
  API->>DB: Notify Citizen & Regional Officer
  O->>FE: Inspect evidence, map & AI advisory
  O->>API: PUT /api/reports/:id/review (approve)
  API->>DB: Update status -> Approved + AuditLog
  O->>API: POST /api/challans
  API->>DB: Read FineSchedule, create Challan, update report -> Fine Generated
  API-->>C: Email + In-App Challan Notification
```

### 5.2 Razorpay Test Mode Payment & Server-Side Verification

```mermaid
sequenceDiagram
  actor C as Citizen
  participant FE as PaymentPage
  participant API as Express Payment Controller
  participant RZP as Razorpay Orders API
  participant DB as MongoDB

  C->>FE: Click Pay Challan
  FE->>API: POST /api/payments/create-order
  API->>DB: Verify Unpaid & compute fine + lateFee
  API->>RZP: Create Order (amount in paise)
  RZP-->>API: razorpayOrderId
  API->>DB: Create Payment (status: Processing)
  API-->>FE: Return orderId + keyId
  C->>RZP: Authorize Test Payment
  RZP-->>FE: payment_id + order_id + signature
  FE->>API: POST /api/payments/verify
  API->>API: Verify HMAC-SHA256 signature (timingSafeEqual)
  API->>DB: Atomic Challan update -> Paid + Payment -> Success + AuditLog
  API-->>FE: Verified Receipt + PDF Download Ready
```

---

## 6. Data Flow Diagrams (DFD)

### DFD Level 0 (Context Diagram)

```mermaid
flowchart LR
  Citizen["Citizen"] -->|Reports, Evidence, Payments, Disputes| TG(("0.0 TrafficGuard System"))
  TG -->|Challan PDF, Receipts, Notifications, AI Chat| Citizen
  Officer["Traffic Officer"] -->|Verifications, Remarks, Challans| TG
  TG -->|Regional Reports, AI Cues| Officer
  Supervisor["Supervisor"] -->|Dispute & Refund Decisions| TG
  Finance["Finance Staff"] -->|Payment Verifications & Refund Payouts| TG
  Admin["Administrator"] -->|Users, Regions, Fine Schedules| TG
  TG -->|Audit Logs, Analytics, CSV Exports| Admin
```

### DFD Level 1 (Core Processes)

```mermaid
flowchart TB
  C["Citizen"] --> P1(("1.0 Auth & Vehicle Mgmt"))
  P1 --> D1[("Users & Vehicles")]
  C --> P2(("2.0 Report & Evidence Ingestion"))
  P2 --> D2[("ViolationReports")]
  O["Officer"] --> P3(("3.0 Verification & Challan Engine"))
  D2 --> P3
  D3[("FineSchedules")] --> P3
  P3 --> D4[("Challans")]
  C --> P4(("4.0 Razorpay Payment & Receipt Engine"))
  D4 --> P4
  P4 --> D5[("Payments")]
  C --> P5(("5.0 Dispute & Refund Workflow"))
  S["Supervisor"] --> P5
  F["Finance"] --> P5
  P5 --> D6[("Disputes & Refunds")]
  P1 & P2 & P3 & P4 & P5 --> D7[("AuditLogs & Notifications")]
```
