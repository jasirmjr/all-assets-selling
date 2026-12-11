// Configuration from environment variables (server/.env locally, Project Settings → Environment Variables on Vercel).
// Misconfiguration throws at startup with a clear message (it shows in the terminal locally, or in Vercel's logs).
function fail(message) {
  console.error(`✖ ${message}`);
  throw new Error(message);
}

for (const key of ['JWT_SECRET', 'DATABASE_URL']) {
  if (!process.env[key]) fail(`Missing required env var: ${key}. Copy server/.env.example to server/.env (or add it in Vercel).`);
}

const isProd = process.env.NODE_ENV === 'production';
const onVercel = Boolean(process.env.VERCEL);

if (isProd && process.env.JWT_SECRET.startsWith('change-me')) {
  fail('Set a real JWT_SECRET before running in production.');
}

// On Vercel, fall back to the project's production domain when CLIENT_URL isn't set
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '';

export const env = {
  isProd,
  onVercel,
  port: Number(process.env.PORT) || 5000,
  clientUrl: (process.env.CLIENT_URL || vercelUrl || 'http://localhost:5173').replace(/\/$/, ''),
  jwtSecret: process.env.JWT_SECRET,
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  referralWindowDays: Number(process.env.REFERRAL_WINDOW_DAYS) || 30,
  storeName: process.env.STORE_NAME || 'EditProKit',
  supportEmail: process.env.SUPPORT_EMAIL || '',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
  },
  // Vercel Blob: set automatically when a Blob store is connected to the Vercel project
  blobUploads: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
  // Cloudflare R2 (preferred when set): S3 API keys plus the bucket's public address
  r2: {
    accountId: process.env.R2_ACCOUNT_ID || '',
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
    bucket: process.env.R2_BUCKET || '',
    publicUrl: (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, ''),
  },
};
env.r2Uploads = Object.values(env.r2).every(Boolean);

// Without SMTP settings, emails are printed to the server console instead of sent.
env.emailTestMode = !env.smtp.host;
if (env.emailTestMode && isProd) {
  console.warn('⚠ SMTP_HOST is not set: buyers will NOT get their download link by email.');
}

// Without Razorpay keys, checkout is simulated so the whole flow can be tested.
// In production this is refused, unless ALLOW_TEST_PAYMENTS=true is set on purpose for a trial deploy.
// Remove ALLOW_TEST_PAYMENTS before going live: in test mode anyone can "buy" without paying.
env.paymentTestMode = !env.razorpay.keyId || !env.razorpay.keySecret;
if (env.paymentTestMode && isProd) {
  if (process.env.ALLOW_TEST_PAYMENTS === 'true') {
    console.warn('⚠ ALLOW_TEST_PAYMENTS is on: checkout is SIMULATED. Add Razorpay keys and remove it before going live.');
  } else {
    fail('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are required in production (or set ALLOW_TEST_PAYMENTS=true for a trial deploy).');
  }
}
