import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { api } from '../../api/client';
import { Input } from '../ui/Field';
import Button from '../ui/Button';

/** URL text field with an "Upload" button next to it. */
export default function UploadInput({ label, hint, value, onChange, accept }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const { url } = await api.upload(file);
      onChange(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div>
      <div className="flex items-end gap-2">
        <Input className="flex-1" label={label} value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="https://… or upload" />
        <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} loading={uploading}>
          {!uploading && <Upload size={15} />} Upload
        </Button>
        <input ref={fileRef} type="file" accept={accept} hidden onChange={onFile} />
      </div>
      {(error || hint) && <p className={`mt-1 text-xs ${error ? 'text-red-600' : 'text-zinc-500'}`}>{error || hint}</p>}
    </div>
  );
}
