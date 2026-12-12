import { Prisma } from '@prisma/client';
import { HttpError } from '../lib/http.js';

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const field = [].concat(err.meta?.target || []).join(', ');
      return res.status(409).json({ error: `${field || 'Value'} already exists` });
    }
    if (err.code === 'P2025') return res.status(404).json({ error: 'Not found' });
  }
  const status = err.status || err.statusCode || 500;
  // Our own HttpErrors carry a message meant for the user; anything else unexpected stays generic
  const ours = err instanceof HttpError;
  if (status >= 500 && !ours) console.error(err);
  res.status(status).json({ error: status >= 500 && !ours ? 'Something went wrong' : err.message || 'Something went wrong' });
}
