const cloudinary = require('cloudinary').v2;
const crypto = require('crypto');
const fs = require('fs');

const computeFileSha256 = async (filePath) => {
  try {
    const buf = await fs.promises.readFile(filePath);
    return crypto.createHash('sha256').update(buf).digest('hex');
  } catch {
    return '';
  }
};

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

/**
 * Uploads Multer disk files to Cloudinary when credentials are configured,
 * and falls back gracefully to local /uploads/<subDir>/... serving when unconfigured.
 */
const processUploadedEvidence = async (files = [], subDir = 'evidence') => {
  const results = [];
  const useCloud = isCloudinaryConfigured();

  for (const file of files) {
    let fileType = 'image';
    if (file.mimetype.startsWith('video/')) fileType = 'video';
    else if (file.mimetype === 'application/pdf') fileType = 'document';

    const fileHash = await computeFileSha256(file.path);

    if (useCloud) {
      try {
        const resourceType = fileType === 'video' ? 'video' : fileType === 'document' ? 'raw' : 'image';
        const uploaded = await cloudinary.uploader.upload(file.path, {
          folder: `trafficguard/${subDir}`,
          resource_type: resourceType,
          use_filename: true,
        });
        // Remove local temp file after successful cloud upload
        fs.unlink(file.path, () => {});
        results.push({
          fileName: uploaded.public_id,
          originalName: file.originalname,
          fileType,
          mimeType: file.mimetype,
          size: file.size,
          fileHash,
          url: uploaded.secure_url,
          cloudinaryPublicId: uploaded.public_id,
          storageProvider: 'cloudinary',
        });
        continue;
      } catch (err) {
        console.warn(`Cloudinary upload fallback to local for ${file.originalname}:`, err.message);
      }
    }

    results.push({
      fileName: file.filename,
      originalName: file.originalname,
      fileType,
      mimeType: file.mimetype,
      size: file.size,
      fileHash,
      url: `/uploads/${subDir}/${file.filename}`,
      cloudinaryPublicId: '',
      storageProvider: 'local',
    });
  }

  return results;
};

module.exports = { isCloudinaryConfigured, processUploadedEvidence };
