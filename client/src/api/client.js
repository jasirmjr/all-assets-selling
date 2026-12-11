// Tiny fetch wrapper. Auth uses an httpOnly cookie, so no token handling here.

async function request(method, path, body) {
  const isForm = body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/** Builds "?a=1&b=2" from an object, skipping empty values. */
export function qs(params = {}) {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
  return s ? `?${s}` : '';
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body ?? {}),
  patch: (path, body) => request('PATCH', path, body),
  put: (path, body) => request('PUT', path, body ?? {}),
  del: (path) => request('DELETE', path),
  upload: async (file) => {
    // Live site: the file goes straight from the browser to Cloudflare R2 (or Vercel Blob), since
    // Vercel functions can't receive large files. Locally it goes to the server's uploads folder.
    const { uploads } = await request('GET', '/health');
    if (uploads === 'r2') {
      const { uploadUrl, contentType, url } = await request('POST', '/admin/upload/r2', {
        filename: file.name,
        contentType: file.type,
        size: file.size,
      });
      const res = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: file });
      if (!res.ok) throw new Error(`Upload to storage failed (${res.status}). Check the R2 bucket's CORS settings.`);
      return { url };
    }
    if (uploads === 'blob') {
      const { upload } = await import('@vercel/blob/client');
      const blob = await upload(`previews/${file.name}`, file, { access: 'public', handleUploadUrl: '/api/uploads/blob' });
      return { url: blob.url };
    }
    const form = new FormData();
    form.append('file', file);
    return request('POST', '/admin/upload', form);
  },
};
