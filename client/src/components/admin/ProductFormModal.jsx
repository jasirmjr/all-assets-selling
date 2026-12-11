import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { CATEGORIES, categoryLabel, formatINR, slugify, toPaise, toRupees } from '../../lib/format';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Select, Textarea } from '../ui/Field';
import { ErrorBox } from '../ui/Card';
import UploadInput from './UploadInput';

const NEW_CATEGORY = '__new__';

const blank = {
  title: '',
  slug: '',
  category: 'CLAUDE_SKILL',
  shortDesc: '',
  description: '',
  price: '',
  couponPrice: '',
  previewVideo: '',
  downloadUrl: '',
  howToVideo: '',
  status: 'ACTIVE',
  sortOrder: 0,
};

const Section = ({ step, title, children }) => (
  <div className="sm:col-span-2 flex items-center gap-2 pt-2">
    <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-100 text-[11px] font-semibold text-brand-700">{step}</span>
    <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</p>
    {children}
  </div>
);

/** Create or edit a product. `product` = null for create. */
export default function ProductFormModal({ open, product, onClose, onSaved }) {
  const [form, setForm] = useState(blank);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [categories, setCategories] = useState([]); // values in use, from the server
  const [newCategory, setNewCategory] = useState(''); // used when "Add new category" is picked

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNewCategory('');
    api
      .get('/admin/products/categories')
      .then((d) => {
        const values = d.categories.map((c) => c.value);
        setCategories(values);
        // New product: start on the first category that still exists
        if (!product) setForm((f) => (values.includes(f.category) ? f : { ...f, category: values[0] || NEW_CATEGORY }));
      })
      .catch(() => setCategories(Object.keys(CATEGORIES)));
    setSlugTouched(Boolean(product));
    setForm(
      product
        ? {
            ...blank,
            ...Object.fromEntries(Object.entries(product).map(([k, v]) => [k, v ?? ''])),
            price: toRupees(product.price),
            couponPrice: toRupees(product.couponPrice),
          }
        : blank,
    );
  }, [open, product]);

  const set = (k) => (e) => {
    const v = e?.target ? e.target.value : e;
    setForm((f) => ({ ...f, [k]: v, ...(k === 'title' && !slugTouched ? { slug: slugify(v) } : {}) }));
  };

  const price = toPaise(form.price);
  const offer = form.couponPrice ? toPaise(form.couponPrice) : 0;
  const offerInvalid = offer > 0 && price > 0 && offer >= price;

  const submit = async (e) => {
    e.preventDefault();
    if (offerInvalid) return setError(new Error('The offer price must be lower than the actual price'));
    let category = form.category;
    if (category === NEW_CATEGORY) {
      // The server reuses an existing category whose name matches (any case), so there are no near-duplicates
      category = newCategory.trim();
      if (!category) return setError(new Error('Type a name for the new category'));
    }
    setSaving(true);
    setError(null);
    const body = {
      title: form.title,
      slug: form.slug,
      category,
      shortDesc: form.shortDesc,
      description: form.description,
      previewVideo: form.previewVideo,
      downloadUrl: form.downloadUrl,
      howToVideo: form.howToVideo,
      status: form.status,
      sortOrder: Number(form.sortOrder) || 0,
      price,
      couponPrice: offer || null,
    };
    try {
      if (product) await api.patch(`/admin/products/${product.id}`, body);
      else await api.post('/admin/products', body);
      onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={product ? 'Edit product' : 'Add product'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="product-form" loading={saving}>
            {product ? 'Save changes' : 'Add product'}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Section step="1" title="Product" />
        <Input className="sm:col-span-2" label="Title" required value={form.title} onChange={set('title')} />
        <Select label="Category" value={form.category} onChange={set('category')}>
          {[...new Set([...categories, form.category])]
            .filter((c) => c && c !== NEW_CATEGORY)
            .map((c) => (
              <option key={c} value={c}>{categoryLabel(c)}</option>
            ))}
          <option value={NEW_CATEGORY}>+ Add new category…</option>
        </Select>
        <Input
          label="URL slug"
          required
          value={form.slug}
          onChange={(e) => {
            setSlugTouched(true);
            set('slug')(e);
          }}
          hint={`/p/${form.slug || 'your-product'}`}
        />
        {form.category === NEW_CATEGORY && (
          <Input
            className="sm:col-span-2"
            label="New category name"
            required
            autoFocus
            maxLength={60}
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="e.g. Photoshop Actions"
            hint="Shown in the store as a filter tab once an active product uses it."
          />
        )}

        <Section step="2" title="Pricing" />
        <Input label="Actual price" prefix="₹" type="number" min="1" step="0.01" required value={form.price} onChange={set('price')} hint="What buyers pay without a coupon" />
        <Input
          label="Offer price with coupon"
          prefix="₹"
          type="number"
          min="1"
          step="0.01"
          value={form.couponPrice}
          onChange={set('couponPrice')}
          hint="What buyers pay with any influencer's coupon. Leave empty for no discount."
        />
        {price > 0 && (
          <div className={`sm:col-span-2 rounded-xl px-4 py-3 text-sm ring-1 ring-inset ${offerInvalid ? 'bg-red-50 text-red-700 ring-red-100' : 'bg-brand-50 text-brand-800 ring-brand-100'}`}>
            {offerInvalid ? (
              'The offer price must be lower than the actual price.'
            ) : offer ? (
              <>
                Without coupon: <b>{formatINR(price)}</b> · With any influencer coupon: <b>{formatINR(offer)}</b>{' '}
                <span className="text-brand-600">(buyer saves {formatINR(price - offer)}, {Math.round((1 - offer / price) * 100)}% off)</span>
              </>
            ) : (
              <>Everyone pays <b>{formatINR(price)}</b>. Coupons still track the sale for the influencer but give no discount.</>
            )}
          </div>
        )}

        <Section step="3" title="Description & preview" />
        <Input className="sm:col-span-2" label="Short description" value={form.shortDesc} onChange={set('shortDesc')} hint="One line shown on the product card" />
        <Textarea className="sm:col-span-2" label="Full description" value={form.description} onChange={set('description')} placeholder="What's included, requirements, how to install…" />
        <div className="sm:col-span-2">
          <UploadInput label="Preview video" accept="video/*" value={form.previewVideo} onChange={set('previewVideo')} hint="Plays automatically (muted, looping) in the store. YouTube, Vimeo or an uploaded mp4 work best. Google Drive links play but can't autoplay." />
        </div>

        <Section step="4" title="Delivery" />
        <Input
          className="sm:col-span-2"
          label="Asset download link (Google Drive)"
          type="url"
          value={form.downloadUrl}
          onChange={set('downloadUrl')}
          placeholder="https://drive.google.com/…"
          hint="Kept private. Buyers only get it after a successful payment. Set the Drive file to “Anyone with the link can view”."
        />
        <Select label="Status" value={form.status} onChange={set('status')}>
          <option value="ACTIVE">Active (visible in store)</option>
          <option value="DRAFT">Draft (hidden)</option>
          <option value="ARCHIVED">Archived</option>
        </Select>
        <Input label="Sort order" type="number" value={form.sortOrder} onChange={set('sortOrder')} hint="Lower shows first" />

        <Section step="5" title="How to use (optional)" />
        <Input
          className="sm:col-span-2"
          label="YouTube link"
          type="url"
          value={form.howToVideo}
          onChange={set('howToVideo')}
          placeholder="https://www.youtube.com/watch?v=… or https://youtu.be/…"
          hint="Optional. Only shown as a “How to use” button to buyers who purchase this pack (leave empty to hide it)."
        />
        <div className="sm:col-span-2">
          <ErrorBox error={error} />
        </div>
      </form>
    </Modal>
  );
}
