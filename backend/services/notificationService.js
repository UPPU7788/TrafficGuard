const Notification = require('../models/Notification');
const { sendEmailNotification } = require('./emailService');

const createNotification = async ({
  recipient,
  title,
  message,
  type = 'info',
  relatedEntity = 'system',
  relatedId = null,
  link = '',
  sendEmail = true,
  recipientEmail = '',
}) => {
  try {
    if (!recipient) return null;
    const notif = await Notification.create({
      recipient,
      title,
      message,
      type,
      relatedEntity,
      relatedId,
      link,
    });

    if (sendEmail) {
      let emailTo = recipientEmail;
      if (!emailTo) {
        const User = require('../models/User');
        const userDoc = await User.findById(recipient).select('email');
        emailTo = userDoc?.email || '';
      }
      if (emailTo) {
        await sendEmailNotification({
          to: emailTo,
          subject: `[TrafficGuard] ${title}`,
          text: message,
        });
      }
    }

    return notif;
  } catch (err) {
    console.error('Notification creation error:', err.message);
    return null;
  }
};

const notifyUsersByRole = async (roles, payload) => {
  try {
    const User = require('../models/User');
    const users = await User.find({ role: { $in: roles }, isActive: true }).select('_id');
    if (!users.length) return [];
    const docs = users.map((u) => ({
      recipient: u._id,
      title: payload.title,
      message: payload.message,
      type: payload.type || 'info',
      relatedEntity: payload.relatedEntity || 'system',
      relatedId: payload.relatedId || null,
      link: payload.link || '',
    }));
    return await Notification.insertMany(docs);
  } catch (err) {
    console.error('Bulk notification error:', err.message);
    return [];
  }
};

module.exports = { createNotification, notifyUsersByRole };
