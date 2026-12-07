import { Prisma } from '@prisma/client';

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
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong' : err.message });
}
