// Video/image uploads to Cloudflare R2 (no charge when buyers watch the videos).
// Vercel functions only accept requests up to 4.5 MB, so the file never passes through the server:
// this route hands the logged-in admin a signed upload link that works for 10 minutes,
// and the browser sends the file straight to R2 with it.
import { Router } from 'express';
import crypto from 'node:crypto';
import { AwsClient } from 'aws4fetch';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { HttpError, parse } from '../../lib/http.js';

const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'];
const MAX_BYTES = 200 * 1024 * 1024;

const router = Router();

router.post('/', async (req, res) => {
  if (!env.r2Uploads) throw new HttpError(404, 'R2 uploads are not set up');
  const { filename, contentType, size } = parse(
    z.object({ filename: z.string().min(1).max(200), contentType: z.string(), size: z.number().int().positive() }),
    req.body,
  );
  if (!TYPES.includes(contentType)) throw new HttpError(400, 'Only images or mp4/webm/mov videos');
  if (size > MAX_BYTES) throw new HttpError(400, 'File is larger than 200 MB');

  // previews/1734012345-a1b2c3d4-my-video.mp4: unique, and readable in the R2 dashboard
  const safe = filename.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '').slice(-80) || 'file';
  const key = `previews/${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safe}`;

  const { accountId, accessKeyId, secretAccessKey, bucket, publicUrl } = env.r2;
  const client = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' });
  const target = new URL(`https://${accountId}.r2.cloudflarestorage.com/${bucket}/${key}`);
  target.searchParams.set('X-Amz-Expires', '600');
  const signed = await client.sign(new Request(target, { method: 'PUT', headers: { 'Content-Type': contentType } }), {
    aws: { signQuery: true },
  });

  res.json({ uploadUrl: signed.url, contentType, url: `${publicUrl}/${key}` });
});

export default router;
