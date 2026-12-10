import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { formatINR, formatPercent, toPaise, toRupees } from '../../lib/format';
import { dayEnd, dayStart, toDateInput } from '../../lib/coupons';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input } from '../ui/Field';
import { ErrorBox } from '../ui/Card';

const Section = ({ title, hint, children }) => (
  <div className="space-y-3 border-t border-zinc-100 pt-4 first:border-0 first:pt-0">
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</p>
      {hint && <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>}
    </div>
    {children}
  </div>
);

const Radio = ({ checked, onChange, children }) => (
  <label className="flex cursor-pointer items-start gap-2 text-sm">
    <input type="radio" className="mt-0.5 accent-brand-600" checked={checked} onChange={onChange} />
    <span>{children}</span>
  </label>
);

/**
 * Assign packs to an influencer (several at once, same settings) or edit one assignment.
 * Every setting is per influencer x pack: coupon code, buyer price, commission, validity, usage limit, paused.
 */
export default function PromotionFormModal({ open, influencer, products = [], promotion, onClose, onSaved }) {
  const editing = Boolean(promotion);
  const [selected, setSelected] = useState([]);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const assigned = useMemo(() => new Set((influencer?.promotions || []).map((p) => p.productId)), [influencer]);
  const choices = products.filter((p) => !assigned.has(p.id) && p.status !== 'ARCHIVED');

  useEffect(() => {
    if (!open || !influencer) return;
    setError(null);
    const p = promotion;
    setSelected(p ? [p.productId] : []);
    setForm({
      hasCoupon: p ? Boolean(p.couponCode) : true,
      couponCode: p?.couponCode || influencer.code,
      priceMode: p?.couponPrice != null ? 'custom' : 'offer',
      couponPrice: p?.couponPrice != null ? toRupees(p.couponPrice) : '',
      rateMode: p?.commissionRate != null ? 'custom' : 'default',
      commissionRate: p?.commissionRate ?? '',
      startsAt: toDateInput(p?.startsAt),
      endsAt: toDateInput(p?.endsAt),
      maxUses: p?.maxUses ?? '',
      active: p ? p.active : true,
    });
  }, [open, influencer, promotion]);

  if (!open || !influencer) return null;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }));
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const packs = editing ? [promotion.product] : products.filter((p) => selected.includes(p.id));
  const rate = form.rateMode === 'custom' && form.commissionRate !== '' ? Number(form.commissionRate) : influencer.commissionRate;
  const buyerPays = (pack) => {
    if (!form.hasCoupon) return pack.price;
    const offer = form.priceMode === 'custom' && form.couponPrice !== '' ? toPaise(form.couponPrice) : pack.couponPrice;
    return offer != null && offer < pack.price ? offer : pack.price;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!packs.length) return setError(new Error('Choose at least one pack'));
    setSaving(true);
    setError(null);
    const body = {
      active: form.active,
      commissionRate: form.rateMode === 'custom' ? Number(form.commissionRate) : null,
      couponCode: form.hasCoupon ? form.couponCode : null,
      couponPrice: form.hasCoupon && form.priceMode === 'custom' ? toPaise(form.couponPrice) : null,
      startsAt: form.hasCoupon ? dayStart(form.startsAt) : null,
      endsAt: form.hasCoupon ? dayEnd(form.endsAt) : null,
      maxUses: form.hasCoupon && form.maxUses !== '' ? Number(form.maxUses) : null,
    };
    const failed = [];
    for (const pack of packs) {
      try {
        await api.put(`/admin/influencers/${influencer.id}/promotions/${pack.id}`, body);
      } catch (err) {
        failed.push(`${pack.title}: ${err.message}`);
      }
    }
    setSaving(false);
    if (failed.length) {
      setError(new Error(failed.join('\n')));
      if (failed.length < packs.length) onSaved?.({ keepOpen: true });
      return;
    }
    onSaved?.();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? `${promotion.product.title}: settings for ${influencer.user.name}` : `Assign packs to ${influencer.user.name}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="promotion-form" loading={saving} disabled={!packs.length}>
            {editing ? 'Save' : `Assign ${packs.length || ''} pack${packs.length === 1 ? '' : 's'}`}
          </Button>
        </>
      }
    >
      <form id="promotion-form" onSubmit={submit} className="space-y-5">
        {!editing && (
          <Section title="Packs" hint="All selected packs get the settings below. You can fine-tune each one afterwards.">
            {choices.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {choices.map((p) => (
                  <label key={p.id} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm ${selected.includes(p.id) ? 'border-brand-400 bg-brand-50' : 'border-zinc-200'}`}>
                    <input type="checkbox" className="mt-0.5 accent-brand-600" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
                    <span>
                      <span className="font-medium">{p.title}</span>
                      <span className="block text-xs text-zinc-500">
                        {formatINR(p.price)}
                        {p.couponPrice ? ` · offer ${formatINR(p.couponPrice)}` : ' · no offer price'}
                        {p.status !== 'ACTIVE' && ` · ${p.status.toLowerCase()}`}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-500">Every pack is already assigned to {influencer.user.name}.</p>
            )}
          </Section>
        )}

        <Section title="Coupon code" hint="A code works only on the packs it is set on. Use the same code on several packs, or a different code per pack.">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-brand-600" checked={form.hasCoupon} onChange={set('hasCoupon')} />
            Give buyers a coupon code for {editing ? 'this pack' : 'these packs'}
          </label>
          {form.hasCoupon && (
            <Input
              label="Code"
              required
              pattern="[A-Z0-9_\-]{3,20}"
              title="3-20 letters, numbers, - or _"
              value={form.couponCode}
              onChange={(e) => setForm((f) => ({ ...f, couponCode: e.target.value.toUpperCase().replace(/\s/g, '') }))}
              hint={`Only ${influencer.user.name} can use this code. Their referral code is ${influencer.code}.`}
            />
          )}
          {!form.hasCoupon && <p className="text-xs text-zinc-500">Without a code, only sales through their link earn commission.</p>}
        </Section>

        {form.hasCoupon && (
          <Section title="Price with the code">
            <Radio checked={form.priceMode === 'offer'} onChange={() => setForm((f) => ({ ...f, priceMode: 'offer' }))}>
              The pack&apos;s own offer price <span className="text-zinc-500">(full price if the pack has none)</span>
            </Radio>
            <Radio checked={form.priceMode === 'custom'} onChange={() => setForm((f) => ({ ...f, priceMode: 'custom' }))}>
              A custom price for this influencer
            </Radio>
            {form.priceMode === 'custom' && (
              <Input type="number" min="1" step="0.01" prefix="₹" required value={form.couponPrice} onChange={set('couponPrice')} hint="Must be lower than the pack price" />
            )}
          </Section>
        )}

        <Section title="Commission">
          <Radio checked={form.rateMode === 'default'} onChange={() => setForm((f) => ({ ...f, rateMode: 'default' }))}>
            Their default ({formatPercent(influencer.commissionRate)})
          </Radio>
          <Radio checked={form.rateMode === 'custom'} onChange={() => setForm((f) => ({ ...f, rateMode: 'custom' }))}>
            A custom rate for {editing ? 'this pack' : 'these packs'}
          </Radio>
          {form.rateMode === 'custom' && (
            <Input type="number" min="0" max="100" step="0.1" required value={form.commissionRate} onChange={set('commissionRate')} hint="% of what the buyer pays, for coupon and link sales" />
          )}
        </Section>

        {form.hasCoupon && (
          <Section title="Limits (optional)" hint="Leave empty for no limit.">
            <div className="grid gap-3 sm:grid-cols-3">
              <Input type="date" label="Code works from" value={form.startsAt} onChange={set('startsAt')} />
              <Input type="date" label="Code works until" value={form.endsAt} onChange={set('endsAt')} min={form.startsAt || undefined} />
              <Input type="number" min="1" step="1" label="Max uses" value={form.maxUses} onChange={set('maxUses')} hint="Paid sales with the code" />
            </div>
          </Section>
        )}

        <Section title="Status">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-brand-600" checked={form.active} onChange={set('active')} />
            Active
          </label>
          {!form.active && <p className="text-xs text-amber-700">Paused: the code stops working and link sales on {editing ? 'this pack' : 'these packs'} earn no commission.</p>}
        </Section>

        {packs.length > 0 && (
          <div className="rounded-xl bg-brand-50 px-4 py-3 text-xs text-brand-900 ring-1 ring-inset ring-brand-100">
            {packs.map((p) => {
              const pays = buyerPays(p);
              return (
                <p key={p.id} className="py-0.5">
                  <b>{p.title}</b>:{' '}
                  {form.hasCoupon ? <>with {form.couponCode || 'the code'} the buyer pays <b>{formatINR(pays)}</b>{pays < p.price && <span className="text-zinc-500"> (was {formatINR(p.price)})</span>}, </> : null}
                  {influencer.user.name} earns <b>{formatINR(Math.round((pays * rate) / 100))}</b> ({formatPercent(rate)})
                  {form.hasCoupon ? ' per coupon sale' : ' per link sale'}
                </p>
              );
            })}
          </div>
        )}

        <div className="whitespace-pre-line">
          <ErrorBox error={error} />
        </div>
      </form>
    </Modal>
  );
}
