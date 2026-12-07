// Video/image uploads on Vercel. Vercel functions only accept requests up to 4.5 MB, so files go
// straight from the admin's browser to Vercel Blob. This route only hands out a short-lived upload
// token, after checking the request comes from a logged-in admin.
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { handleUpload } from '@vercel/blob/client';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import { AUTH_COOKIE } from '../middleware/auth.js';

const router = Router();

async function assertAdmin(req) {
  try {
    const { sub } = jwt.verify(req.cookies?.[AUTH_COOKIE] || '', env.jwtSecret);
    const user = await prisma.user.findUnique({ where: { id: sub }, select: { role: true } });
    if (user?.role === 'ADMIN') return;
  } catch {
    // fall through
  }
  throw new HttpError(401, 'Only the admin can upload files');
}

router.post('/', async (req, res) => {
  if (!env.blobUploads) throw new HttpError(404, 'Blob uploads are not enabled');
  const result = await handleUpload({
    body: req.body,
    request: req,
    onBeforeGenerateToken: async () => {
      await assertAdmin(req);
      return {
        allowedContentTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'],
        maximumSizeInBytes: 200 * 1024 * 1024,
        addRandomSuffix: true,
      };
    },
  });
  res.json(result);
});

export default router;
