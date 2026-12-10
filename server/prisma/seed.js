import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'admin12345';

  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    await prisma.user.create({
      data: {
        email,
        name: process.env.ADMIN_NAME || 'Store Admin',
        role: 'ADMIN',
        passwordHash: await bcrypt.hash(password, 10),
      },
    });
    console.log(`✔ Admin created: ${email}`);
  } else {
    console.log(`• Admin already exists: ${email}`);
  }

  // `--no-demo` (npm run db:setup:live): create only the admin, no demo products or influencer
  if (process.argv.includes('--no-demo')) return;

  // Demo content only on an empty store, so re-running seed is safe.
  if ((await prisma.product.count()) > 0) return;

  const products = [
    {
      title: 'Claude Content Writer Skill',
      slug: 'claude-content-writer-skill',
      category: 'CLAUDE_SKILL',
      shortDesc: 'A ready-to-install Claude skill that writes scroll-stopping captions & scripts.',
      description: 'Drop-in Claude skill with prompts, templates and examples.\n\n• Instagram captions\n• Reel scripts\n• YouTube descriptions',
      price: 49900,
      couponPrice: 39900,
      previewVideo: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    },
    {
      title: 'Cinematic Transitions Pack — Premiere Pro',
      slug: 'cinematic-transitions-premiere',
      category: 'PREMIERE_PACK',
      shortDesc: '120+ drag-and-drop transitions for Premiere Pro.',
      description: 'Smooth zooms, whips, glitches and light leaks. Works with Premiere Pro 2022+.',
      price: 79900,
      couponPrice: 59900,
    },
    {
      title: 'Kinetic Titles — After Effects',
      slug: 'kinetic-titles-after-effects',
      category: 'AFTER_EFFECTS_PACK',
      shortDesc: '60 animated title templates for After Effects.',
      price: 99900,
      couponPrice: 74900,
    },
    {
      title: 'Moody Film LUTs — Lightroom',
      slug: 'moody-film-luts-lightroom',
      category: 'LIGHTROOM_LUT',
      shortDesc: '25 film-inspired presets for Lightroom mobile & desktop.',
      price: 29900,
      couponPrice: 19900,
    },
  ];
  for (const [i, p] of products.entries()) {
    await prisma.product.create({ data: { ...p, sortOrder: i } });
  }
  console.log(`✔ ${products.length} demo products created`);

  const demo = await prisma.user.create({
    data: {
      name: 'Demo Influencer',
      email: 'influencer@example.com',
      role: 'INFLUENCER',
      passwordHash: await bcrypt.hash('influencer123', 10),
      influencer: {
        create: {
          code: 'DEMO10',
          status: 'ACTIVE',
          commissionRate: 20,
          upiId: 'demo@upi',
          payoutMethod: 'UPI',
        },
      },
    },
    include: { influencer: true },
  });
  const all = await prisma.product.findMany();
  await prisma.promotion.createMany({
    // The demo code works as a coupon on every demo pack
    data: all.map((p) => ({ influencerId: demo.influencer.id, productId: p.id, couponCode: 'DEMO10' })),
  });
  console.log('✔ Demo influencer: influencer@example.com / influencer123 (coupon & link code DEMO10)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
