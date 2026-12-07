// Local / single-server entry point. On Vercel, api/index.js serves the same app as a function.
import app from './app.js';
import { env } from './config/env.js';

app.listen(env.port, () => {
  console.log(`API running on http://localhost:${env.port}`);
  if (env.paymentTestMode) console.log('⚠ Razorpay keys not set: using TEST payment mode');
});
