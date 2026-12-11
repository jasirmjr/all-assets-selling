import { useEffect, useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { api, qs } from '../../api/client';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Select } from '../ui/Field';
import { ErrorBox, Spinner } from '../ui/Card';
import { useToast } from '../ui/Toast';

const inputCls =
  'h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10';

/** Rename or delete product categories. A category exists while a product uses it. */
export default function CategoriesModal({ open, onClose, onChanged }) {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [renaming, setRenaming] = useState(null); // category value being renamed
  const [newName, setNewName] = useState('');
  const [deleting, setDeleting] = useState(null); // category object being deleted
  const [moveTo, setMoveTo] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    api
      .get('/admin/products/categories')
      .then((d) => setList(d.categories))
      .catch(setError);

  useEffect(() => {
    if (!open) return;
    setList(null);
    setError(null);
    setRenaming(null);
    setDeleting(null);
    load();
  }, [open]);

  const done = (msg) => {
    toast(msg);
    setRenaming(null);
    setDeleting(null);
    load();
    onChanged?.();
  };

  const rename = async (e) => {
    e.preventDefault();
    const to = newName.trim();
    const cur = list.find((c) => c.value === renaming);
    if (!to || to === cur?.label) return setRenaming(null);
    setBusy(true);
    try {
      await api.patch('/admin/products/categories', { from: renaming, to });
      const merged = list.some((c) => c.value !== renaming && c.label.toLowerCase() === to.toLowerCase());
      done(merged ? `Merged into "${to}"` : 'Category renamed');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const r = await api.del(`/admin/products/categories${qs({ name: deleting.value, moveTo })}`);
      done(`Category deleted${r.count ? `, ${r.count} product${r.count === 1 ? '' : 's'} moved` : ''}`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const others = deleting ? list.filter((c) => c.value !== deleting.value) : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={deleting ? `Delete "${deleting.label}"?` : 'Categories'}
      footer={
        deleting ? (
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>Back</Button>
            <Button variant="danger" loading={busy} disabled={moveTo === deleting.value} onClick={remove}>Delete category</Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>Done</Button>
        )
      }
    >
      <ErrorBox error={error} />
      {!list ? (
        !error && <Spinner />
      ) : deleting ? (
        <div className="space-y-4">
          <p className="text-sm text-zinc-600">
            {deleting.count
              ? `${deleting.count} product${deleting.count === 1 ? ' uses' : 's use'} this category. Pick where to move ${deleting.count === 1 ? 'it' : 'them'}.`
              : 'No products use this category.'}
          </p>
          {deleting.count > 0 && (
            <Select label="Move products to" value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
              {deleting.value !== 'OTHER' && !others.some((c) => c.value === 'OTHER') && <option value="OTHER">Other</option>}
              {others.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </Select>
          )}
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-zinc-500">
            Rename a category to update every product in it. Renaming to an existing name merges them. To add a category, pick “+ Add new category…” when editing a product.
          </p>
          <ul className="divide-y divide-zinc-100 rounded-xl ring-1 ring-zinc-100">
            {list.map((c) => (
              <li key={c.value} className="flex items-center gap-2 px-3 py-2">
                {renaming === c.value ? (
                  <form onSubmit={rename} className="flex flex-1 items-center gap-1">
                    <input
                      autoFocus
                      maxLength={60}
                      className={inputCls}
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setRenaming(null))}
                    />
                    <button type="submit" disabled={busy} className="rounded-md p-2 text-brand-600 hover:bg-brand-50" title="Save">
                      <Check size={15} />
                    </button>
                    <button type="button" onClick={() => setRenaming(null)} className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100" title="Cancel">
                      <X size={15} />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{c.label}</p>
                      <p className="text-xs text-zinc-500">
                        {c.count} product{c.count === 1 ? '' : 's'}
                      </p>
                    </div>
                    {c.count > 0 && (
                      <>
                        <button
                          onClick={() => {
                            setRenaming(c.value);
                            setNewName(c.label);
                          }}
                          className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100"
                          title="Rename"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => {
                            setDeleting(c);
                            setMoveTo(list.find((o) => o.value !== c.value)?.value || 'OTHER');
                          }}
                          className="rounded-md p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}
