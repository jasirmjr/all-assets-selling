import { useState } from 'react';
import { Archive, ArchiveRestore, ExternalLink, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { categoryLabel, formatINR, toPaise, toRupees } from '../../lib/format';
import VideoPreview from '../../components/store/VideoPreview';
import Card, { ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Input } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import ProductFormModal from '../../components/admin/ProductFormModal';
import CategoriesModal from '../../components/admin/CategoriesModal';

const TABS = [
  ['', 'All'],
  ['ACTIVE', 'Active'],
  ['DRAFT', 'Draft'],
  ['ARCHIVED', 'Archived'],
];

export default function Products() {
  const toast = useToast();
  const [tab, setTab] = useState('');
  const { data, loading, error, reload } = useFetch(`/admin/products${tab ? `?status=${tab}` : ''}`);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new
  const [pricing, setPricing] = useState(null);
  const [newPrice, setNewPrice] = useState('');
  const [managingCategories, setManagingCategories] = useState(false);

  const update = async (p, body, msg) => {
    try {
      await api.patch(`/admin/products/${p.id}`, body);
      toast(msg);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.title}" permanently?`)) return;
    try {
      await api.del(`/admin/products/${p.id}`);
      toast('Product deleted');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const savePrice = async (e) => {
    e.preventDefault();
    await update(pricing, { price: toPaise(newPrice) }, 'Price updated');
    setPricing(null);
  };

  return (
    <>
      <PageHeader title="Products" description="Add, edit, archive or delete your skills, packs and LUTs.">
        <Button variant="secondary" onClick={() => setManagingCategories(true)}>
          <Tags size={16} /> Categories
        </Button>
        <Button onClick={() => setEditing(null)}>
          <Plus size={16} /> Add product
        </Button>
      </PageHeader>

      <div className="mb-4 flex gap-1">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === k ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/25' : 'text-zinc-500 hover:bg-white hover:text-zinc-900'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <ErrorBox error={error} />
      <Card padded={false}>
        {loading ? (
          <Spinner />
        ) : (
          <Table
            empty="No products"
            rows={data?.products}
            columns={[
              {
                key: 'title',
                label: 'Product',
                render: (p) => (
                  <div className="flex items-center gap-3">
                    <div className="w-20 shrink-0 overflow-hidden rounded-lg">
                      <VideoPreview src={p.previewVideo} title={p.title} background />
                    </div>
                    <div>
                      <p className="font-medium">{p.title}</p>
                      <p className="text-xs text-zinc-500">{categoryLabel(p.category)}</p>
                    </div>
                  </div>
                ),
              },
              {
                key: 'price',
                label: 'Price',
                render: (p) => (
                  <button
                    onClick={() => {
                      setPricing(p);
                      setNewPrice(toRupees(p.price));
                    }}
                    className="group inline-flex items-center gap-1.5 rounded-md px-2 py-1 -mx-2 hover:bg-zinc-100"
                    title="Change price"
                  >
                    <span className="font-medium">{formatINR(p.price)}</span>
                    <Pencil size={12} className="text-zinc-400 opacity-0 group-hover:opacity-100" />
                  </button>
                ),
              },
              {
                key: 'couponPrice',
                label: 'With coupon',
                render: (p) =>
                  p.couponPrice ? (
                    <span>
                      <span className="font-medium text-brand-700">{formatINR(p.couponPrice)}</span>{' '}
                      <span className="text-xs text-zinc-400">−{Math.round((1 - p.couponPrice / p.price) * 100)}%</span>
                    </span>
                  ) : (
                    <span className="text-xs text-zinc-400">No offer</span>
                  ),
              },
              { key: 'status', label: 'Status', render: (p) => <Badge>{p.status}</Badge> },
              { key: 'salesCount', label: 'Sales', align: 'right' },
              { key: 'revenue', label: 'Revenue', align: 'right', render: (p) => formatINR(p.revenue) },
              {
                key: 'actions',
                label: '',
                align: 'right',
                render: (p) => (
                  <div className="flex justify-end gap-1">
                    <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100" title="View">
                      <ExternalLink size={15} />
                    </a>
                    <button onClick={() => setEditing(p)} className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100" title="Edit">
                      <Pencil size={15} />
                    </button>
                    {p.status === 'ARCHIVED' ? (
                      <button onClick={() => update(p, { status: 'ACTIVE' }, 'Product restored')} className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100" title="Restore">
                        <ArchiveRestore size={15} />
                      </button>
                    ) : (
                      <button onClick={() => update(p, { status: 'ARCHIVED' }, 'Product archived')} className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100" title="Archive">
                        <Archive size={15} />
                      </button>
                    )}
                    <button onClick={() => remove(p)} className="rounded-md p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600" title="Delete">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Card>

      <ProductFormModal
        open={editing !== undefined}
        product={editing}
        onClose={() => setEditing(undefined)}
        onSaved={() => {
          toast(editing ? 'Product saved' : 'Product added');
          setEditing(undefined);
          reload();
        }}
      />

      <CategoriesModal open={managingCategories} onClose={() => setManagingCategories(false)} onChanged={reload} />

      <Modal
        open={Boolean(pricing)}
        onClose={() => setPricing(null)}
        title="Change price"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPricing(null)}>Cancel</Button>
            <Button type="submit" form="price-form">Update price</Button>
          </>
        }
      >
        <form id="price-form" onSubmit={savePrice} className="space-y-3">
          <p className="text-sm text-zinc-600">{pricing?.title}</p>
          <Input label="New price" prefix="₹" type="number" min="1" step="0.01" autoFocus required value={newPrice} onChange={(e) => setNewPrice(e.target.value)} />
          <p className="text-xs text-zinc-500">Price changes are saved in the activity log. Past orders keep their original price.</p>
        </form>
      </Modal>
    </>
  );
}
