const AuditLog = require('../models/AuditLog');

/**
 * Persists a security & compliance audit record without disrupting the caller on logging errors.
 */
const logAudit = async ({
  req = null,
  actor = null,
  action,
  entityType,
  entityId = null,
  entityRef = '',
  details = '',
  previousState = null,
  newState = null,
}) => {
  try {
    const resolvedActor = actor || req?.user || null;
    const ipAddress =
      req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
      req?.socket?.remoteAddress ||
      req?.ip ||
      '';
    const userAgent = req?.headers?.['user-agent'] || '';

    return await AuditLog.create({
      actor: resolvedActor?._id || null,
      actorName: resolvedActor?.name || 'System',
      actorRole: resolvedActor?.role || 'system',
      action,
      entityType,
      entityId,
      entityRef,
      details,
      previousState,
      newState,
      ipAddress,
      userAgent: userAgent.slice(0, 250),
    });
  } catch (err) {
    console.error('AuditLog write error:', err.message);
    return null;
  }
};

module.exports = { logAudit };
