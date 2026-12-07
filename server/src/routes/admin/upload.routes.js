// Upload preview videos to server/uploads (local development and single-server hosting).
// On Vercel the disk is read-only: the browser uploads straight to Vercel Blob instead (see blob-upload.routes.js).
import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { HttpError } from '../../lib/http.js';
import { UPLOAD_DIR } from '../../config/paths.js';
import { env } from '../../config/env.js';

const ALLOWED = /^(image\/(png|jpe?g|webp|gif)|video\/(mp4|webm|quicktime))$/;

// multer creates the folder when it is set up, so skip it entirely on Vercel
const upload = env.onVercel ? null : multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) =>
      cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    ALLOWED.test(file.mimetype) ? cb(null, true) : cb(new HttpError(400, 'Only images or mp4/webm/mov videos')),
});

const router = Router();

router.post('/', (req, res, next) => {
  if (!upload) throw new HttpError(400, 'On Vercel files upload to Vercel Blob. Refresh the page and try again.');
  upload.single('file')(req, res, next);
}, (req, res) => {
  if (!req.file) throw new HttpError(400, 'No file uploaded');
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

export default router;
