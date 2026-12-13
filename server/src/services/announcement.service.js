// Countdown offer banners (display only: they never change a price).
import { prisma } from '../lib/prisma.js';

// The live database can't be reached by `prisma db push` from every machine, so the table is
// created here on first use. Matches what `prisma db push` makes for the Announcement model.
let ready;
export function ensureAnnouncementTable() {
  ready ??= (async () => {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "Announcement" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "message" TEXT,
        "startsAt" TIMESTAMP(3) NOT NULL,
        "endsAt" TIMESTAMP(3) NOT NULL,
        "active" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,
        CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
      )`);
    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "Announcement_startsAt_endsAt_idx" ON "Announcement"("startsAt", "endsAt")`,
    );
  })().catch((e) => {
    ready = undefined; // try again on the next request
    throw e;
  });
  return ready;
}

export function announcementState(a, now = new Date()) {
  if (!a.active) return 'PAUSED';
  if (now < a.startsAt) return 'SCHEDULED';
  if (now >= a.endsAt) return 'ENDED';
  return 'LIVE';
}

/** The offer showing right now (if any) and the next one to start, so the store can switch on time. */
export async function currentAnnouncement() {
  await ensureAnnouncementTable();
  const now = new Date();
  const select = { id: true, title: true, message: true, startsAt: true, endsAt: true };
  const [live, next] = await Promise.all([
    prisma.announcement.findFirst({
      where: { active: true, startsAt: { lte: now }, endsAt: { gt: now } },
      orderBy: { startsAt: 'desc' },
      select,
    }),
    prisma.announcement.findFirst({
      where: { active: true, startsAt: { gt: now } },
      orderBy: { startsAt: 'asc' },
      select,
    }),
  ]);
  return { live, next, now };
}
