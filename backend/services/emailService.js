const nodemailer = require('nodemailer');

let transporter = null;

const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

const getTransporter = () => {
  if (transporter) return transporter;

  if (isSmtpConfigured()) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  } else {
    // Safe JSON transport when SMTP credentials are not configured locally
    transporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  }
  return transporter;
};

const sendEmailNotification = async ({ to, subject, text, html }) => {
  try {
    if (!to) return null;
    const tx = getTransporter();
    const info = await tx.sendMail({
      from: process.env.EMAIL_FROM || '"TrafficGuard Enforcement" <noreply@trafficguard.demo>',
      to,
      subject,
      text,
      html:
        html ||
        `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden">
          <div style="background:#0B1F3A;color:#fff;padding:16px 24px">
            <h2 style="margin:0;font-size:18px">TrafficGuard Portal Notification</h2>
          </div>
          <div style="padding:20px 24px;color:#1e293b;line-height:1.6">
            <h3 style="margin-top:0">${subject}</h3>
            <p>${text}</p>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0" />
            <p style="font-size:12px;color:#64748b">This is an automated message from TrafficGuard Traffic Violation & Challan Management System.</p>
          </div>
        </div>`,
    });
    return { sent: true, mode: isSmtpConfigured() ? 'smtp' : 'local-json', messageId: info.messageId };
  } catch (err) {
    console.warn('Email delivery warning:', err.message);
    return { sent: false, error: err.message };
  }
};

module.exports = { isSmtpConfigured, sendEmailNotification };
