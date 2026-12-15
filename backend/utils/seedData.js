const mongoose = require('mongoose');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');
const dayjs = require('dayjs');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const User = require('../models/User');
const Region = require('../models/Region');
const Vehicle = require('../models/Vehicle');
const ViolationCategory = require('../models/ViolationCategory');
const FineSchedule = require('../models/FineSchedule');
const ViolationReport = require('../models/ViolationReport');
const Challan = require('../models/Challan');
const Payment = require('../models/Payment');
const Dispute = require('../models/Dispute');
const Refund = require('../models/Refund');
const Notification = require('../models/Notification');
const SystemSetting = require('../models/SystemSetting');
const AuditLog = require('../models/AuditLog');

const createSampleEvidenceSvgs = () => {
  const evidenceDir = path.join(__dirname, '..', 'uploads', 'evidence');
  if (!fs.existsSync(evidenceDir)) {
    fs.mkdirSync(evidenceDir, { recursive: true });
  }

  const svg1 = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
  <rect width="800" height="450" fill="#14213D"/>
  <rect x="0" y="290" width="800" height="160" fill="#334155"/>
  <line x1="0" y1="370" x2="800" y2="370" stroke="#F59E0B" stroke-width="6" stroke-dasharray="30 20"/>
  <rect x="650" y="90" width="40" height="110" rx="8" fill="#0F172A" stroke="#64748B" stroke-width="3"/>
  <circle cx="670" cy="115" r="11" fill="#DC2626"/>
  <circle cx="670" cy="145" r="11" fill="#475569"/>
  <circle cx="670" cy="175" r="11" fill="#475569"/>
  <rect x="240" y="245" width="210" height="75" rx="16" fill="#2563EB"/>
  <rect x="280" y="205" width="120" height="45" rx="10" fill="#60A5FA"/>
  <circle cx="290" cy="325" r="24" fill="#0F172A" stroke="#CBD5E1" stroke-width="5"/>
  <circle cx="400" cy="325" r="24" fill="#0F172A" stroke="#CBD5E1" stroke-width="5"/>
  <rect x="295" y="290" width="90" height="22" rx="4" fill="#FFFFFF"/>
  <text x="340" y="305" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#0F172A">AP16TG4821</text>
  <rect x="24" y="24" width="320" height="58" rx="8" fill="#0F172A" fill-opacity="0.82"/>
  <text x="40" y="48" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#F8FAFC">TRAFFICGUARD EVIDENCE #01</text>
  <text x="40" y="68" font-family="Arial, sans-serif" font-size="12" fill="#94A3B8">Signal Jumping Capture • Andhra Pradesh</text>
</svg>`;

  const svg2 = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
  <rect width="800" height="450" fill="#1E293B"/>
  <rect x="0" y="270" width="800" height="180" fill="#475569"/>
  <rect x="40" y="130" width="110" height="140" rx="6" fill="#DC2626"/>
  <text x="95" y="195" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#FFFFFF">NO</text>
  <text x="95" y="225" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#FFFFFF">PARKING</text>
  <rect x="330" y="220" width="240" height="80" rx="14" fill="#F59E0B"/>
  <rect x="365" y="180" width="145" height="45" rx="10" fill="#FDE68A"/>
  <circle cx="385" cy="305" r="24" fill="#0F172A" stroke="#E2E8F0" stroke-width="5"/>
  <circle cx="515" cy="305" r="24" fill="#0F172A" stroke="#E2E8F0" stroke-width="5"/>
  <rect x="405" y="270" width="90" height="22" rx="4" fill="#FFFFFF"/>
  <text x="450" y="285" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="bold" fill="#0F172A">KA01AB9032</text>
  <rect x="24" y="24" width="330" height="58" rx="8" fill="#0F172A" fill-opacity="0.82"/>
  <text x="40" y="48" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#F8FAFC">TRAFFICGUARD EVIDENCE #02</text>
  <text x="40" y="68" font-family="Arial, sans-serif" font-size="12" fill="#94A3B8">No Parking Zone Violation • Tech Corridor</text>
</svg>`;

  fs.writeFileSync(path.join(evidenceDir, 'sample-signal-jump.svg'), svg1);
  fs.writeFileSync(path.join(evidenceDir, 'sample-illegal-parking.svg'), svg2);
};

const seedDatabase = async ({ reset = false } = {}) => {
  createSampleEvidenceSvgs();

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !reset) {
    return false;
  }

  if (reset) {
    await Promise.all([
      User.deleteMany({}),
      Region.deleteMany({}),
      Vehicle.deleteMany({}),
      ViolationCategory.deleteMany({}),
      FineSchedule.deleteMany({}),
      ViolationReport.deleteMany({}),
      Challan.deleteMany({}),
      Payment.deleteMany({}),
      Dispute.deleteMany({}),
      Refund.deleteMany({}),
      Notification.deleteMany({}),
      SystemSetting.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
  }

  // 1. System Settings
  await SystemSetting.create({
    key: 'default',
    platformName: 'TrafficGuard',
    supportEmail: 'helpdesk@trafficguard.edu.demo',
    supportPhone: '+91 1800-112-2026',
    defaultDueDays: 15,
    defaultLateFeePerDay: 50,
    maxEvidenceFileSizeMB: 15,
    autoAssignOfficerByRegion: true,
    maintenanceBanner: '',
  });

  // 2. Regions
  const regions = await Region.insertMany([
    {
      name: 'Andhra Pradesh Central Zone',
      code: 'REG-CMZ',
      state: 'Andhra Pradesh',
      district: 'Vijayawada Central',
      description: 'Core downtown traffic junctions, Benz Circle, MG Road, and arterial highways across Andhra Pradesh.',
    },
    {
      name: 'North Tech Corridor',
      code: 'REG-NTC',
      state: 'Karnataka',
      district: 'Bengaluru North',
      description: 'IT park expressways, outer ring roads, and tech campus zones.',
    },
    {
      name: 'South Coastal Circle',
      code: 'REG-SCC',
      state: 'Tamil Nadu',
      district: 'Chennai South',
      description: 'Coastal highway stretches, beach road signals, and southern suburbs.',
    },
    {
      name: 'West Industrial Sector',
      code: 'REG-WIS',
      state: 'Gujarat',
      district: 'Ahmedabad West',
      description: 'Freight corridors, industrial ring roads, and logistics checkpoints.',
    },
  ]);

  // 3. Users (7 demo users covering all 5 roles)
  const citizen1 = await User.create({
    name: 'Aarav Sharma',
    email: 'aarav.sharma@trafficguard.demo',
    password: 'Password@123',
    phone: '9876543210',
    role: 'citizen',
    address: '42 MG Road, Benz Circle',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
  });

  const citizen2 = await User.create({
    name: 'Priya Nair',
    email: 'priya.nair@trafficguard.demo',
    password: 'Password@123',
    phone: '9876543211',
    role: 'citizen',
    address: '18 Indiranagar 100ft Road',
    city: 'Bengaluru',
    state: 'Karnataka',
  });

  const officer1 = await User.create({
    name: 'Inspector Vikram Singh',
    email: 'officer.vikram@trafficguard.demo',
    password: 'Password@123',
    phone: '9822001101',
    role: 'officer',
    region: regions[0]._id,
    badgeNumber: 'TG-OFF-101',
    staffId: 'TG-OFF-101',
    department: 'Traffic Enforcement',
    designation: 'Circle Inspector',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
  });

  const officer2 = await User.create({
    name: 'SI Meera Patel',
    email: 'officer.meera@trafficguard.demo',
    password: 'Password@123',
    phone: '9822001102',
    role: 'officer',
    region: regions[1]._id,
    badgeNumber: 'TG-OFF-102',
    staffId: 'TG-OFF-102',
    department: 'Traffic Enforcement',
    designation: 'Sub-Inspector',
    city: 'Bengaluru',
    state: 'Karnataka',
  });

  const supervisor = await User.create({
    name: 'Rajesh Khanna',
    email: 'supervisor.rajesh@trafficguard.demo',
    password: 'Password@123',
    phone: '9822002201',
    role: 'supervisor',
    region: regions[0]._id,
    badgeNumber: 'TG-SUP-01',
    staffId: 'TG-SUP-01',
    department: 'Regional Supervision',
    designation: 'Senior Traffic Supervisor',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
  });

  const financeStaff = await User.create({
    name: 'Ananya Verma',
    email: 'finance.ananya@trafficguard.demo',
    password: 'Password@123',
    phone: '9822003301',
    role: 'finance',
    badgeNumber: 'TG-FIN-01',
    staffId: 'TG-FIN-01',
    department: 'Revenue & Finance',
    designation: 'Finance Officer',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
  });

  const admin = await User.create({
    name: 'Dr. Suresh Kulkarni',
    email: 'admin@trafficguard.demo',
    password: 'Password@123',
    phone: '9822000001',
    role: 'admin',
    badgeNumber: 'TG-ADM-01',
    staffId: 'TG-ADM-01',
    department: 'System Administration',
    designation: 'Chief System Administrator',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
  });

  // 4. Violation Categories (all 10 from specification)
  const categorySpecs = [
    { name: 'Overspeeding', code: 'OSP', severity: 'High', fine: 2000, desc: 'Exceeding posted speed limits on city roads or highways.' },
    { name: 'Signal jumping', code: 'SIG', severity: 'High', fine: 1000, desc: 'Crossing an intersection against a red traffic signal.' },
    { name: 'Wrong-side driving', code: 'WSD', severity: 'Critical', fine: 5000, desc: 'Driving against the designated direction of traffic flow.' },
    { name: 'Illegal parking', code: 'ILP', severity: 'Low', fine: 500, desc: 'Parking in restricted no-parking zones, footpaths, or blocking lanes.' },
    { name: 'No helmet', code: 'NHL', severity: 'Medium', fine: 1000, desc: 'Riding a two-wheeler without a protective BIS-certified helmet.' },
    { name: 'No seat belt', code: 'NSB', severity: 'Medium', fine: 1000, desc: 'Driving or riding in a four-wheeler without fastening the seat belt.' },
    { name: 'Mobile phone usage while driving', code: 'MPD', severity: 'High', fine: 1500, desc: 'Using a handheld mobile phone while operating a moving vehicle.' },
    { name: 'Driving without valid documents', code: 'DWD', severity: 'High', fine: 2000, desc: 'Operating a vehicle without valid RC, insurance, PUC, or license.' },
    { name: 'Triple riding', code: 'TRR', severity: 'Medium', fine: 1000, desc: 'Carrying more than two persons on a two-wheeler.' },
    { name: 'Other violations', code: 'OTH', severity: 'Low', fine: 500, desc: 'Other miscellaneous traffic safety or road discipline infractions.' },
  ];

  const categories = await ViolationCategory.insertMany(
    categorySpecs.map((c) => ({
      name: c.name,
      code: c.code,
      severity: c.severity,
      description: c.desc,
    }))
  );

  // 5. Fine Schedules
  const fineSchedules = await FineSchedule.insertMany(
    categories.map((cat, idx) => ({
      violationCategory: cat._id,
      baseFineAmount: categorySpecs[idx].fine,
      lateFeePerDay: 50,
      maxLateFee: 2000,
      dueDays: 15,
      description: `Standard penalty schedule for ${cat.name}`,
    }))
  );

  // 6. Vehicles
  const vehicles = await Vehicle.insertMany([
    {
      owner: citizen1._id,
      registrationNumber: 'AP16TG4821',
      vehicleType: 'Four-Wheeler (Car)',
      brand: 'Hyundai',
      model: 'Creta SX',
      color: 'Phantom Black',
      registrationState: 'Andhra Pradesh',
      registrationDate: new Date('2022-05-14'),
    },
    {
      owner: citizen1._id,
      registrationNumber: 'AP16AB1190',
      vehicleType: 'Two-Wheeler',
      brand: 'Honda',
      model: 'Activa 6G',
      color: 'Pearl White',
      registrationState: 'Andhra Pradesh',
      registrationDate: new Date('2023-08-20'),
    },
    {
      owner: citizen2._id,
      registrationNumber: 'KA01AB9032',
      vehicleType: 'Four-Wheeler (Car)',
      brand: 'Tata',
      model: 'Nexon EV',
      color: 'Daytona Grey',
      registrationState: 'Karnataka',
      registrationDate: new Date('2024-01-10'),
    },
  ]);

  // 7. Sample Violation Reports (covering various statuses)
  const report1 = await ViolationReport.create({
    reportNumber: 'REP-2026-100001',
    citizen: citizen1._id,
    vehicle: vehicles[0]._id,
    vehicleNumber: 'AP16TG4821',
    vehicleType: 'Four-Wheeler (Car)',
    violationCategory: categories[1]._id, // Signal jumping
    violationDate: dayjs().subtract(18, 'day').toDate(),
    violationTime: '09:42',
    location: 'Benz Circle Junction, MG Road',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
    district: 'Vijayawada Central',
    latitude: 16.5062,
    longitude: 80.6480,
    region: regions[0]._id,
    description: 'Crossed stop line 4 seconds after signal turned red during morning rush hour.',
    evidenceFiles: [
      {
        fileName: 'sample-signal-jump.svg',
        originalName: 'signal-junction-cam.svg',
        fileType: 'image',
        mimeType: 'image/svg+xml',
        size: 1840,
        url: '/uploads/evidence/sample-signal-jump.svg',
      },
    ],
    status: 'Fine Generated',
    assignedOfficer: officer1._id,
    officerRemarks: 'Verified from junction photo. Clear signal violation.',
    reviewedBy: officer1._id,
    reviewedAt: dayjs().subtract(17, 'day').toDate(),
    statusHistory: [
      { status: 'Submitted', changedBy: citizen1._id, role: 'citizen', remark: 'Report submitted by citizen', changedAt: dayjs().subtract(18, 'day').toDate() },
      { status: 'Approved', changedBy: officer1._id, role: 'officer', remark: 'Clear evidence verified', changedAt: dayjs().subtract(17, 'day').toDate() },
      { status: 'Fine Generated', changedBy: officer1._id, role: 'officer', remark: 'Challan generated per schedule', changedAt: dayjs().subtract(17, 'day').toDate() },
    ],
  });

  const report2 = await ViolationReport.create({
    reportNumber: 'REP-2026-100002',
    citizen: citizen1._id,
    vehicle: vehicles[1]._id,
    vehicleNumber: 'AP16AB1190',
    vehicleType: 'Two-Wheeler',
    violationCategory: categories[4]._id, // No helmet
    violationDate: dayjs().subtract(10, 'day').toDate(),
    violationTime: '17:15',
    location: 'Eluru Road Near Swarna Palace Junction',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
    district: 'Vijayawada Central',
    latitude: 16.5126,
    longitude: 80.6305,
    region: regions[0]._id,
    description: 'Rider observed driving without protective helmet at main intersection.',
    evidenceFiles: [
      {
        fileName: 'sample-signal-jump.svg',
        originalName: 'helmet-check.svg',
        fileType: 'image',
        mimeType: 'image/svg+xml',
        size: 1840,
        url: '/uploads/evidence/sample-signal-jump.svg',
      },
    ],
    status: 'Fine Generated',
    assignedOfficer: officer1._id,
    officerRemarks: 'Confirmed two-wheeler rider without helmet.',
    reviewedBy: officer1._id,
    reviewedAt: dayjs().subtract(9, 'day').toDate(),
    statusHistory: [
      { status: 'Submitted', changedBy: citizen1._id, role: 'citizen', remark: 'Report submitted', changedAt: dayjs().subtract(10, 'day').toDate() },
      { status: 'Approved', changedBy: officer1._id, role: 'officer', remark: 'Approved after evidence check', changedAt: dayjs().subtract(9, 'day').toDate() },
      { status: 'Fine Generated', changedBy: officer1._id, role: 'officer', remark: 'Challan issued', changedAt: dayjs().subtract(9, 'day').toDate() },
    ],
  });

  const report3 = await ViolationReport.create({
    reportNumber: 'REP-2026-100003',
    citizen: citizen1._id,
    vehicleNumber: 'AP39XY7788',
    vehicleType: 'Four-Wheeler (Car)',
    violationCategory: categories[0]._id, // Overspeeding
    violationDate: dayjs().subtract(4, 'day').toDate(),
    violationTime: '14:20',
    location: 'Prakasam Barrage Flyover',
    state: 'Andhra Pradesh',
    district: 'Vijayawada Central',
    region: regions[0]._id,
    description: 'Vehicle moving significantly above 60 km/h city speed limit.',
    evidenceFiles: [
      {
        fileName: 'sample-illegal-parking.svg',
        originalName: 'flyover-speed.svg',
        fileType: 'image',
        mimeType: 'image/svg+xml',
        size: 1820,
        url: '/uploads/evidence/sample-illegal-parking.svg',
      },
    ],
    status: 'Under Review',
    assignedOfficer: officer1._id,
    officerRemarks: 'Reviewing speed marker calibration.',
    statusHistory: [
      { status: 'Submitted', changedBy: citizen1._id, role: 'citizen', remark: 'Report submitted', changedAt: dayjs().subtract(4, 'day').toDate() },
      { status: 'Under Review', changedBy: officer1._id, role: 'officer', remark: 'Picked up for officer inspection', changedAt: dayjs().subtract(3, 'day').toDate() },
    ],
  });

  const report4 = await ViolationReport.create({
    reportNumber: 'REP-2026-100004',
    citizen: citizen1._id,
    vehicleNumber: 'AP16PQ3321',
    vehicleType: 'Two-Wheeler',
    violationCategory: categories[8]._id, // Triple riding
    violationDate: dayjs().subtract(2, 'day').toDate(),
    violationTime: '11:05',
    location: 'NTR Circle, Patamata',
    state: 'Andhra Pradesh',
    district: 'Vijayawada Central',
    region: regions[0]._id,
    description: 'Three riders on a single scooter weaving through traffic.',
    evidenceFiles: [
      {
        fileName: 'sample-signal-jump.svg',
        originalName: 'triple-riding-frame.svg',
        fileType: 'image',
        mimeType: 'image/svg+xml',
        size: 1840,
        url: '/uploads/evidence/sample-signal-jump.svg',
      },
    ],
    status: 'Additional Information Required',
    assignedOfficer: officer1._id,
    additionalInfoRequest: 'Please upload a clearer photograph showing the rear registration plate.',
    statusHistory: [
      { status: 'Submitted', changedBy: citizen1._id, role: 'citizen', remark: 'Report submitted', changedAt: dayjs().subtract(2, 'day').toDate() },
      { status: 'Additional Information Required', changedBy: officer1._id, role: 'officer', remark: 'Need clear number plate image', changedAt: dayjs().subtract(1, 'day').toDate() },
    ],
  });

  const report5 = await ViolationReport.create({
    reportNumber: 'REP-2026-100005',
    citizen: citizen2._id,
    vehicle: vehicles[2]._id,
    vehicleNumber: 'KA01AB9032',
    vehicleType: 'Four-Wheeler (Car)',
    violationCategory: categories[3]._id, // Illegal parking
    violationDate: dayjs().subtract(20, 'day').toDate(),
    violationTime: '16:40',
    location: 'Manyata Tech Park Gate 2',
    city: 'Bengaluru',
    state: 'Karnataka',
    district: 'Bengaluru North',
    latitude: 13.0458,
    longitude: 77.6203,
    region: regions[1]._id,
    description: 'Vehicle parked directly beneath No Parking signboard blocking service lane.',
    evidenceFiles: [
      {
        fileName: 'sample-illegal-parking.svg',
        originalName: 'manyata-parking.svg',
        fileType: 'image',
        mimeType: 'image/svg+xml',
        size: 1820,
        url: '/uploads/evidence/sample-illegal-parking.svg',
      },
    ],
    status: 'Fine Generated',
    assignedOfficer: officer2._id,
    officerRemarks: 'Confirmed unauthorized parking blocking lane.',
    reviewedBy: officer2._id,
    reviewedAt: dayjs().subtract(19, 'day').toDate(),
    statusHistory: [
      { status: 'Submitted', changedBy: citizen2._id, role: 'citizen', remark: 'Report submitted', changedAt: dayjs().subtract(20, 'day').toDate() },
      { status: 'Approved', changedBy: officer2._id, role: 'officer', remark: 'Evidence validated', changedAt: dayjs().subtract(19, 'day').toDate() },
      { status: 'Fine Generated', changedBy: officer2._id, role: 'officer', remark: 'Challan issued', changedAt: dayjs().subtract(19, 'day').toDate() },
    ],
  });

  const report6 = await ViolationReport.create({
    reportNumber: 'REP-2026-100006',
    citizen: citizen1._id,
    vehicleNumber: 'AP16ZZ0009',
    vehicleType: 'Four-Wheeler (Car)',
    violationCategory: categories[2]._id, // Wrong-side driving
    violationDate: dayjs().subtract(1, 'day').toDate(),
    violationTime: '20:10',
    location: 'Governorpet Main Road',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
    district: 'Vijayawada Central',
    latitude: 16.5103,
    longitude: 80.6258,
    region: regions[0]._id,
    description: 'Car entered one-way lane from wrong direction.',
    evidenceFiles: [
      {
        fileName: 'sample-signal-jump.svg',
        originalName: 'wrong-side.svg',
        fileType: 'image',
        mimeType: 'image/svg+xml',
        size: 1840,
        url: '/uploads/evidence/sample-signal-jump.svg',
      },
    ],
    status: 'Submitted',
    assignedOfficer: officer1._id,
    statusHistory: [
      { status: 'Submitted', changedBy: citizen1._id, role: 'citizen', remark: 'Report submitted', changedAt: dayjs().subtract(1, 'day').toDate() },
    ],
  });

  // 8. Challans
  const challan1 = await Challan.create({
    challanNumber: 'CHL-2026-200001',
    report: report1._id,
    citizen: citizen1._id,
    vehicleNumber: 'AP16TG4821',
    vehicleType: 'Four-Wheeler (Car)',
    violationCategory: categories[1]._id,
    violationDate: report1.violationDate,
    location: report1.location,
    region: regions[0]._id,
    issuedBy: officer1._id,
    fineSchedule: fineSchedules[1]._id,
    fineAmount: 1000,
    lateFee: 0,
    lateFeePerDay: 50,
    maxLateFee: 2000,
    totalPayable: 1000,
    description: 'Signal jumping at Benz Circle Junction, MG Road.',
    issueDate: dayjs().subtract(17, 'day').toDate(),
    dueDate: dayjs().subtract(2, 'day').toDate(),
    paymentStatus: 'Paid',
    paidAt: dayjs().subtract(10, 'day').toDate(),
    statusHistory: [
      { status: 'Unpaid', changedBy: officer1._id, remark: 'Challan issued', changedAt: dayjs().subtract(17, 'day').toDate() },
      { status: 'Paid', changedBy: citizen1._id, remark: 'Paid via UPI simulation', changedAt: dayjs().subtract(10, 'day').toDate() },
    ],
  });

  const challan2 = await Challan.create({
    challanNumber: 'CHL-2026-200002',
    report: report2._id,
    citizen: citizen1._id,
    vehicleNumber: 'AP16AB1190',
    vehicleType: 'Two-Wheeler',
    violationCategory: categories[4]._id,
    violationDate: report2.violationDate,
    location: report2.location,
    region: regions[0]._id,
    issuedBy: officer1._id,
    fineSchedule: fineSchedules[4]._id,
    fineAmount: 1000,
    lateFee: 0,
    lateFeePerDay: 50,
    maxLateFee: 2000,
    totalPayable: 1000,
    description: 'Riding two-wheeler without helmet on Eluru Road.',
    issueDate: dayjs().subtract(9, 'day').toDate(),
    dueDate: dayjs().add(6, 'day').toDate(),
    paymentStatus: 'Unpaid',
    statusHistory: [
      { status: 'Unpaid', changedBy: officer1._id, remark: 'Challan issued', changedAt: dayjs().subtract(9, 'day').toDate() },
    ],
  });

  // Overdue challan for citizen 2 (demonstrates automatic late fee calculation!)
  const challan3 = await Challan.create({
    challanNumber: 'CHL-2026-200003',
    report: report5._id,
    citizen: citizen2._id,
    vehicleNumber: 'KA01AB9032',
    vehicleType: 'Four-Wheeler (Car)',
    violationCategory: categories[3]._id,
    violationDate: report5.violationDate,
    location: report5.location,
    region: regions[1]._id,
    issuedBy: officer2._id,
    fineSchedule: fineSchedules[3]._id,
    fineAmount: 500,
    lateFee: 200,
    lateFeePerDay: 50,
    maxLateFee: 2000,
    totalPayable: 700,
    description: 'Illegal parking near Manyata Tech Park Gate 2.',
    issueDate: dayjs().subtract(19, 'day').toDate(),
    dueDate: dayjs().subtract(4, 'day').toDate(),
    paymentStatus: 'Unpaid',
    statusHistory: [
      { status: 'Unpaid', changedBy: officer2._id, remark: 'Challan issued', changedAt: dayjs().subtract(19, 'day').toDate() },
    ],
  });

  // 9. Payments
  const payment1 = await Payment.create({
    transactionId: 'TXN-TG-20268801',
    receiptNumber: 'RCP-2026-300001',
    challan: challan1._id,
    citizen: citizen1._id,
    fineAmount: 1000,
    lateFee: 0,
    totalAmount: 1000,
    paymentMethod: 'UPI',
    paymentDetails: {
      reference: 'aarav@okaxis',
      accountLabel: 'UPI ID: aarav@okaxis',
    },
    status: 'Success',
    verifiedBy: financeStaff._id,
    verifiedAt: dayjs().subtract(9, 'day').toDate(),
    paidAt: dayjs().subtract(10, 'day').toDate(),
  });

  // 10. Disputes
  const dispute1 = await Dispute.create({
    disputeNumber: 'DSP-2026-400001',
    challan: challan2._id,
    citizen: citizen1._id,
    reason: 'Wrong Vehicle Identification',
    explanation: 'The scooter in the intersection was a similar white model, whereas my vehicle was parked at home at 17:15.',
    supportingFiles: [],
    status: 'Under Review',
    decisionHistory: [
      { status: 'Submitted', changedBy: citizen1._id, role: 'citizen', remark: 'Dispute filed by citizen', changedAt: dayjs().subtract(5, 'day').toDate() },
      { status: 'Under Review', changedBy: supervisor._id, role: 'supervisor', remark: 'Supervisor reviewing intersection timestamp', changedAt: dayjs().subtract(3, 'day').toDate() },
    ],
  });

  // 11. Sample Refund Request (Approved by supervisor, awaiting finance processing)
  await Refund.create({
    refundNumber: 'RFD-2026-500001',
    payment: payment1._id,
    challan: challan1._id,
    citizen: citizen1._id,
    amount: 1000,
    reason: 'Duplicate payment test demonstration / overpayment reversal request.',
    requestedBy: citizen1._id,
    status: 'Approved',
    supervisorReviewedBy: supervisor._id,
    supervisorRemarks: 'Verified duplicate billing claim; approved for finance refund processing.',
    supervisorReviewedAt: dayjs().subtract(2, 'day').toDate(),
    statusHistory: [
      { status: 'Requested', changedBy: citizen1._id, role: 'citizen', remark: 'Refund requested', changedAt: dayjs().subtract(4, 'day').toDate() },
      { status: 'Approved', changedBy: supervisor._id, role: 'supervisor', remark: 'Approved by supervisor', changedAt: dayjs().subtract(2, 'day').toDate() },
    ],
  });

  // 12. Notifications
  await Notification.insertMany([
    {
      recipient: citizen1._id,
      title: 'New E-Challan Generated',
      message: 'Challan CHL-2026-200002 (₹1,000) has been issued for No helmet on Eluru Road.',
      type: 'warning',
      relatedEntity: 'challan',
      relatedId: challan2._id,
      link: '/citizen/challans',
    },
    {
      recipient: citizen1._id,
      title: 'Additional Information Requested',
      message: 'Officer Vikram requested clearer plate evidence for report REP-2026-100004.',
      type: 'info',
      relatedEntity: 'report',
      relatedId: report4._id,
      link: '/citizen/reports',
    },
    {
      recipient: citizen1._id,
      title: 'Payment Receipt Confirmed',
      message: 'Your payment TXN-TG-20268801 of ₹1,000 for Challan CHL-2026-200001 is verified.',
      type: 'success',
      relatedEntity: 'payment',
      relatedId: payment1._id,
      link: '/citizen/payments',
      isRead: true,
    },
    {
      recipient: officer1._id,
      title: 'New Violation Report Assigned',
      message: 'Report REP-2026-100006 (Wrong-side driving) in Andhra Pradesh Central Zone awaits review.',
      type: 'info',
      relatedEntity: 'report',
      relatedId: report6._id,
      link: '/officer/reports',
    },
    {
      recipient: supervisor._id,
      title: 'Dispute Awaiting Decision',
      message: 'Dispute DSP-2026-400001 on Challan CHL-2026-200002 is under your review.',
      type: 'warning',
      relatedEntity: 'dispute',
      relatedId: dispute1._id,
      link: '/supervisor/disputes',
    },
    {
      recipient: financeStaff._id,
      title: 'Refund Ready for Processing',
      message: 'Supervisor approved Refund RFD-2026-500001 (₹1,000). Please process payout.',
      type: 'info',
      relatedEntity: 'refund',
      link: '/finance/refunds',
    },
  ]);

  // 13. Sample Audit Logs
  await AuditLog.insertMany([
    {
      actor: admin._id,
      actorName: admin.name,
      actorRole: 'admin',
      action: 'FINE_SCHEDULE_INITIALIZED',
      entityType: 'FineSchedule',
      entityRef: 'Sample Fine Schedules',
      details: 'Initialized 10 administrator-managed sample fine schedules.',
    },
    {
      actor: officer1._id,
      actorName: officer1.name,
      actorRole: 'officer',
      action: 'CHALLAN_GENERATED',
      entityType: 'Challan',
      entityId: challan1._id,
      entityRef: challan1.challanNumber,
      details: 'Issued challan CHL-2026-200001 for signal jumping violation.',
    },
    {
      actor: citizen1._id,
      actorName: citizen1.name,
      actorRole: 'citizen',
      action: 'PAYMENT_VERIFIED',
      entityType: 'Payment',
      entityId: payment1._id,
      entityRef: payment1.transactionId,
      details: 'Verified test-mode payment TXN-TG-20268801 of ₹1000.',
    },
  ]);

  console.log('TrafficGuard demo database seeded successfully.');
  return true;
};

if (require.main === module) {
  const { connectDB, disconnectDB } = require('../config/db');
  connectDB()
    .then(async () => {
      await seedDatabase({ reset: true });
      await disconnectDB();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
