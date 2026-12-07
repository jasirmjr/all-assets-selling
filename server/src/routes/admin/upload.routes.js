// Upload preview videos / thumbnails to server/uploads.
// For production at scale, swap this for S3 / Cloudinary / Bunny and keep the same response shape.
import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { HttpError } from '../../lib/http.js';
import { UPLOAD_DIR } from '../../config/paths.js';

const ALLOWED = /^(image\/(png|jpe?g|webp|gif)|video\/(mp4|webm|quicktime))$/;

const upload = multer({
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

router.post('/', upload.single('file'), (req, res) => {
  if (!req.file) throw new HttpError(400, 'No file uploaded');
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

export default router;
