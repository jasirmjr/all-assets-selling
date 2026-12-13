// TEMPORARY recovery: when ADMIN_RESET_EMAIL and ADMIN_RESET_PASSWORD are set, the server sets the
// admin's login to them when it starts. Remove both env vars once you can sign in (and this file after).
import bcrypt from 'bcryptjs';
import { prisma } from './prisma.js';

export async function applyAdminReset() {
  const email = process.env.ADMIN_RESET_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_RESET_PASSWORD;
  if (!email || !password) return;
  try {
    const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' }, orderBy: { createdAt: 'asc' } });
    if (!admin) return console.warn('[admin-reset] no admin user found');
    const other = await prisma.user.findUnique({ where: { email } });
    if (other && other.id !== admin.id) return console.warn('[admin-reset] that email belongs to another account');
    if (admin.email === email && (await bcrypt.compare(password, admin.passwordHash))) return; // already applied
    await prisma.user.update({ where: { id: admin.id }, data: { email, passwordHash: await bcrypt.hash(password, 10) } });
    console.log('[admin-reset] admin login updated; remove ADMIN_RESET_EMAIL / ADMIN_RESET_PASSWORD now');
  } catch (err) {
    console.error('[admin-reset] failed:', err.message);
  }
}
