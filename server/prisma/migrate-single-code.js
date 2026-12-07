// One-time data fix: each influencer now has ONE code (coupon code = link code).
// - Influencers with a coupon: their link code becomes the coupon code.
// - Influencers without a coupon: their link code becomes their coupon code.
// Safe to run more than once. Run: node --env-file=.env prisma/migrate-single-code.js
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const influencers = await prisma.influencer.findMany({ include: { user: { select: { name: true } } } });
for (const inf of influencers) {
  const single = inf.couponCode || inf.code;
  if (inf.code === single && inf.couponCode === single) continue;
  const clash = await prisma.influencer.findFirst({
    where: { id: { not: inf.id }, OR: [{ code: single }, { couponCode: single }] },
  });
  if (clash) {
    console.log(`! Skipped ${inf.user.name}: code ${single} is used by someone else. Set a new coupon code in the admin.`);
    continue;
  }
  await prisma.influencer.update({ where: { id: inf.id }, data: { code: single, couponCode: single, couponActive: true } });
  console.log(`✔ ${inf.user.name}: coupon & link code = ${single}`);
}
await prisma.$disconnect();
