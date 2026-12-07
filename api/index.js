// Vercel serverless function: serves the whole Express API (every /api/* request is routed here by vercel.json).
export { default } from '../server/src/app.js';
