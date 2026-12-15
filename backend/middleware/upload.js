const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadsRoot = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsRoot)) {
  fs.mkdirSync(uploadsRoot, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subDir = req.uploadSubDir || 'evidence';
    const dest = path.join(uploadsRoot, subDir);
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

const mediaMimeTypes = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
];

const allowedMimeTypes = [...mediaMimeTypes, 'application/pdf'];

const makeFileFilter = (mimeList, errorMsg) => (req, file, cb) => {
  if (mimeList.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error(errorMsg);
    err.statusCode = 400;
    cb(err, false);
  }
};

const upload = multer({
  storage,
  fileFilter: makeFileFilter(
    allowedMimeTypes,
    'Unsupported file format. Allowed: JPG, PNG, WEBP images, MP4/WEBM/MOV videos, and PDF documents.'
  ),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB max per file
    files: 5,
  },
});

// Strict photo/video-only upload middleware for Traffic Violation Reports
const uploadEvidenceMedia = multer({
  storage,
  fileFilter: makeFileFilter(
    mediaMimeTypes,
    'Unsupported evidence format. Upload JPG, PNG, WEBP photos or MP4, WEBM, MOV videos only.'
  ),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB max per file
    files: 5,
  },
});

const mapUploadedFiles = (files = [], subDir = 'evidence') => {
  return files.map((file) => {
    let fileType = 'image';
    if (file.mimetype.startsWith('video/')) fileType = 'video';
    else if (file.mimetype === 'application/pdf') fileType = 'document';

    return {
      fileName: file.filename,
      originalName: file.originalname,
      fileType,
      mimeType: file.mimetype,
      size: file.size,
      url: `/uploads/${subDir}/${file.filename}`,
    };
  });
};

module.exports = { upload, uploadEvidenceMedia, mapUploadedFiles, mediaMimeTypes };
