import { prisma } from '../lib/prisma.js';

/** Writes one line to the audit trail. Never throws (logging must not break a request). */
export async function logActivity({ actorId = null, entity, entityId = null, action, message }) {
  try {
    await prisma.activityLog.create({ data: { actorId, entity, entityId, action, message } });
  } catch (e) {
    console.error('activity log failed', e);
  }
}
