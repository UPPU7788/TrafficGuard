# TrafficGuard — MongoDB Database Architecture

TrafficGuard uses **MongoDB** (Atlas or local/in-memory fallback) with **Mongoose ODM**. Every collection enforces schema validation, timestamps (`createdAt`, `updatedAt`), ObjectId references, and unique/query indexes.

## Collections Summary

| # | Collection | Model File | Key Fields & Relationships | Indexes & Constraints |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `users` | `User.js` | `name`, `email`, `phone`, `password` (bcrypt), `role` (`citizen`, `officer`, `supervisor`, `finance`, `admin`), `region` -> `Region`, `preferredRegion` -> `Region`, `district`, `badgeNumber`, `otpCode`, `resetToken` | `email` unique; `password` / `otpCode` excluded by default (`select: false`) |
| 2 | `vehicles` | `Vehicle.js` | `owner` -> `User`, `registrationNumber`, `vehicleType`, `brand`, `model`, `color`, `ownerName`, `registrationDetails`, `registrationState`, `registrationDate` | Compound unique index `{ owner: 1, registrationNumber: 1 }` |
| 3 | `regions` | `Region.js` | `name`, `code`, `state`, `district`, `description`, `isActive` | `code` unique uppercase |
| 4 | `violationcategories` | `ViolationCategory.js` | `name`, `code`, `description`, `severity` (`Low`, `Medium`, `High`, `Critical`), `isActive` | `name` unique, `code` unique |
| 5 | `fineschedules` | `FineSchedule.js` | `violationCategory` -> `ViolationCategory`, `baseFineAmount`, `lateFeePerDay`, `maxLateFee`, `dueDays`, `scheduleType` (`Sample / Demonstration` or `Verified Official`), `changeHistory[]` | `violationCategory` unique |
| 6 | `violationreports` | `ViolationReport.js` | `reportNumber`, `citizen` -> `User`, `vehicle` -> `Vehicle`, `vehicleNumber`, `violationCategory` -> `ViolationCategory`, `latitude`, `longitude`, `region` -> `Region`, `evidenceFiles[]`, `aiSuggestions`, `assignedOfficer` -> `User`, `status`, `statusHistory[]` | `reportNumber` unique |
| 7 | `challans` | `Challan.js` | `challanNumber`, `report` -> `ViolationReport`, `citizen` -> `User`, `violationCategory` -> `ViolationCategory`, `fineSchedule` -> `FineSchedule`, `fineAmount`, `lateFee`, `totalPayable`, `dueDate`, `paymentStatus`, `statusHistory[]` | `challanNumber` unique, `report` unique (prevents duplicate challan per report) |
| 8 | `payments` | `Payment.js` | `transactionId`, `receiptNumber`, `challan` -> `Challan`, `citizen` -> `User`, `fineAmount`, `lateFee`, `totalAmount`, `paymentMethod`, `gateway`, `razorpayOrderId`, `razorpayPaymentId`, `razorpaySignature`, `status` | `transactionId` unique, `receiptNumber` unique, `razorpayOrderId` indexed |
| 9 | `disputes` | `Dispute.js` | `disputeNumber`, `challan` -> `Challan`, `citizen` -> `User`, `disputeCategory`, `reason`, `explanation`, `supportingFiles[]`, `status`, `reviewedBy` -> `User`, `challanAdjustedAmount`, `decisionHistory[]` | `disputeNumber` unique |
| 10 | `refunds` | `Refund.js` | `refundNumber`, `payment` -> `Payment`, `challan` -> `Challan`, `citizen` -> `User`, `dispute` -> `Dispute`, `amount`, `status`, `supervisorReviewedBy`, `processedBy`, `statusHistory[]` | `refundNumber` unique |
| 11 | `notifications` | `Notification.js` | `recipient` -> `User`, `title`, `message`, `type`, `relatedEntity`, `relatedId`, `link`, `isRead` | Indexed by recipient & timestamp |
| 12 | `systemsettings` | `SystemSetting.js` | `key` (`default`), `platformName`, `supportEmail`, `supportPhone`, `defaultDueDays`, `defaultLateFeePerDay`, `maxEvidenceFileSizeMB`, `autoAssignOfficerByRegion` | `key` unique |
| 13 | `auditlogs` | `AuditLog.js` | `actor` -> `User`, `actorName`, `actorRole`, `action`, `entityType`, `entityId`, `entityRef`, `details`, `previousState`, `newState`, `ipAddress`, `userAgent` | Indexed `{ createdAt: -1 }`, `{ actor: 1, createdAt: -1 }` |
