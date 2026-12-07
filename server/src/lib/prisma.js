// Prisma talks to Neon Postgres through node-postgres (`pg`), as Neon recommends for Vercel.
// DATABASE_URL is Neon's pooled connection (PgBouncer), so many short-lived functions can share it.
// On Vercel, attachDatabasePool closes idle connections before a function instance is suspended.
import pg from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { attachDatabasePool } from '@vercel/functions';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: process.env.VERCEL ? 5 : 10,
  idleTimeoutMillis: 5000,
});
if (process.env.VERCEL) attachDatabasePool(pool);

export const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
