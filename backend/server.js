const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

dotenv.config({ path: path.join(__dirname, '.env') });

const { connectDB, getDbStatus } = require('./config/db');
const { seedDatabase } = require('./utils/seedData');
const { getJwtSecret } = require('./utils/helpers');
const { sanitizeNoSql, apiLimiter, authLimiter } = require('./middleware/security');

const authRoutes = require('./routes/authRoutes');
const publicRoutes = require('./routes/publicRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const reportRoutes = require('./routes/reportRoutes');
const challanRoutes = require('./routes/challanRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const disputeRoutes = require('./routes/disputeRoutes');
const refundRoutes = require('./routes/refundRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const aiRoutes = require('./routes/aiRoutes');
const adminController = require('./controllers/adminController');
const { protect, authorize } = require('./middleware/auth');

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: false,
    contentSecurityPolicy: false,
    hsts: process.env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
  })
);

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_HTTP !== 'true') {
  app.use((req, res, next) => {
    const proto = req.headers['x-forwarded-proto'];
    if (proto && proto !== 'https') {
      return res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
    }
    return next();
  });
}

const allowedOrigins = [
  ...(process.env.FRONTEND_URL || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  ...(process.env.RENDER_EXTERNAL_URL ? [process.env.RENDER_EXTERNAL_URL.trim()] : []),
  ...(process.env.NODE_ENV !== 'production'
    ? ['http://localhost:5173', 'http://localhost:5000', 'http://127.0.0.1:5173', 'http://127.0.0.1:5000']
    : []),
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin requests, server-to-server calls, and configured origins
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      return callback(new Error('CORS policy: Origin not allowed.'));
    },
    credentials: true,
  })
);

app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      if (req.originalUrl.startsWith('/api/payments/webhook')) {
        req.rawBody = buf;
      }
    },
  })
);
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeNoSql);
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Rate limiting
app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);

// Serve uploaded evidence and dispute supporting files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (req, res) => {
  const dbStatus = getDbStatus();
  const dbReady = dbStatus.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    service: 'TrafficGuard API',
    environment: process.env.NODE_ENV || 'development',
    database: dbStatus.state,
    databaseMode: dbStatus.mode,
    databaseTls: dbStatus.tls,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/challans', challanRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/disputes', disputeRoutes);
app.use('/api/refunds', refundRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/ai', aiRoutes);

// Unified top-level API route aliases
app.get('/api/users', protect, authorize('admin'), adminController.getUsers);
app.post('/api/users', protect, authorize('admin'), adminController.createUser);
app.put('/api/users/:id', protect, authorize('admin'), adminController.updateUser);
app.delete('/api/users/:id', protect, authorize('admin'), adminController.deleteUser);

app.get('/api/fines', adminController.getFineSchedules);
app.post('/api/fines', protect, authorize('admin'), adminController.upsertFineSchedule);
app.put('/api/fines/:id', protect, authorize('admin'), adminController.updateFineSchedule);

app.get(
  '/api/analytics',
  protect,
  authorize('admin', 'supervisor', 'finance', 'officer'),
  adminController.getDashboardAnalytics
);

// Serve combined frontend production build (Unified Website & Application)
const frontendDistPath = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(frontendDistPath)) {
  app.use(
    express.static(frontendDistPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        }
      },
    })
  );

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    return res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
}

// Global error handler (including Multer file upload validation errors)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'Uploaded file exceeds the 15MB maximum file size limit.',
      });
    }
    return res.status(400).json({ success: false, message: err.message });
  }
  if (err) {
    const statusCode = err.statusCode || 500;
    const isProdServerErr = process.env.NODE_ENV === 'production' && statusCode >= 500;
    return res.status(statusCode).json({
      success: false,
      message: isProdServerErr
        ? 'An internal server error occurred.'
        : err.message || 'An unexpected server error occurred.',
    });
  }
  next();
});

const PORT = Number(process.env.PORT || 5000);
const HOST = process.env.HOST || '0.0.0.0';

const startServer = async () => {
  try {
    getJwtSecret();
    const dbInfo = await connectDB();
    await seedDatabase({ reset: false });

    app.listen(PORT, HOST, () => {
      const hasFrontend = fs.existsSync(frontendDistPath);
      console.log(
        `TrafficGuard unified app listening on http://${HOST}:${PORT} (DB mode: ${dbInfo.mode}, Frontend served: ${hasFrontend})`
      );
    });
  } catch (error) {
    console.error('Failed to start TrafficGuard server:', error);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = app;
