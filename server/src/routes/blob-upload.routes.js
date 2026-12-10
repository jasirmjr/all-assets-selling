// Video/image uploads on Vercel. Vercel functions only accept requests up to 4.5 MB, so files go
// straight from the admin's browser to Vercel Blob. This route only hands out a short-lived upload
// token, after checking the request comes from a logged-in admin.
import { Router } from 'express';
import { handleUpload } from '@vercel/blob/client';
import { env } from '../config/env.js';
import { HttpError } from '../lib/http.js';
import { getSessionUser } from '../middleware/auth.js';

const router = Router();

async function assertAdmin(req) {
  const user = await getSessionUser(req).catch(() => null);
  if (user?.role !== 'ADMIN') throw new HttpError(401, 'Only the admin can upload files');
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
