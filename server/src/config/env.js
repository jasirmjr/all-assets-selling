const required = ['JWT_SECRET', 'DATABASE_URL'];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required env var: ${key}. Copy server/.env.example to server/.env`);
    process.exit(1);
  }
}

const isProd = process.env.NODE_ENV === 'production';

if (isProd && process.env.JWT_SECRET.startsWith('change-me')) {
  console.error('Set a real JWT_SECRET before running in production.');
  process.exit(1);
}

export const env = {
  isProd,
  port: Number(process.env.PORT) || 5000,
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, ''),
  jwtSecret: process.env.JWT_SECRET,
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  referralWindowDays: Number(process.env.REFERRAL_WINDOW_DAYS) || 30,
  storeName: process.env.STORE_NAME || 'Asset Store',
  supportEmail: process.env.SUPPORT_EMAIL || '',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
  },
};

// Without SMTP settings, emails are printed to the server console instead of sent.
env.emailTestMode = !env.smtp.host;
if (env.emailTestMode && isProd) {
  console.warn('⚠ SMTP_HOST is not set: buyers will NOT get their download link by email.');
}

// Without keys we run a simulated checkout so the whole flow can be tested locally.
// Never allowed in production.
env.paymentTestMode = !env.razorpay.keyId || !env.razorpay.keySecret;
if (env.paymentTestMode && isProd) {
  console.error('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are required in production.');
  process.exit(1);
}
