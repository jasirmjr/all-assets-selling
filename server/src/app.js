// The Express app. Started by src/index.js locally; on Vercel the "server" service runs this file (vercel.json).
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { CLIENT_DIST, UPLOAD_DIR } from './config/paths.js';
import { errorHandler } from './middleware/error.js';
import authRoutes from './routes/auth.routes.js';
import storeRoutes from './routes/store.routes.js';
import checkoutRoutes, { razorpayWebhook } from './routes/checkout.routes.js';
import influencerRoutes from './routes/influencer.routes.js';
import adminRoutes from './routes/admin/index.js';
import blobUploadRoute from './routes/blob-upload.routes.js';
import { applyAdminReset } from './lib/adminReset.js';

// Temporary admin login recovery (no-op unless its env vars are set; see lib/adminReset.js)
const adminReset = applyAdminReset();

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.clientUrl, credentials: true }));

// Webhook needs the raw body for signature verification, so it goes before express.json()
app.post('/api/webhooks/razorpay', express.raw({ type: 'application/json' }), razorpayWebhook);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', (_req, res) =>
  res.json({ ok: true, paymentTestMode: env.paymentTestMode, uploads: env.r2Uploads ? 'r2' : env.blobUploads ? 'blob' : 'disk' }),
);
app.use('/api/auth', (_req, _res, next) => adminReset.then(() => next()), authRoutes);
app.use('/api/uploads/blob', blobUploadRoute);
app.use('/api', storeRoutes);
app.use('/api', checkoutRoutes);
app.use('/api/influencer', influencerRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Local disk uploads (development). On Vercel the disk is read-only and uploads go to Vercel Blob.
if (!env.onVercel) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));
}

// Single-server production (e.g. a VPS): serve the built React app from the same origin.
// On Vercel the React app is served by Vercel itself.
if (!env.onVercel && fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get(/^\/(?!api|uploads).*/, (_req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
}

app.use(errorHandler);

export default app;
