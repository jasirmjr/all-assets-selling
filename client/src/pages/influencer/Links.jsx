import { useFetch } from '../../hooks/useFetch';
import { formatINR, formatPercent } from '../../lib/format';
import { productLink, storeLink } from '../../lib/referral';
import VideoPreview from '../../components/store/VideoPreview';
import Card, { EmptyState, ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import CopyField from '../../components/ui/CopyField';

/** Every link and code the influencer can share. */
export default function Links() {
  const { data, loading, error } = useFetch('/influencer/dashboard');

  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  const { profile, promotions } = data;

  return (
    <>
      <PageHeader title="My links" description="Share these anywhere — every click and sale is tracked to you." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Tracking link (whole store)">
          <CopyField value={storeLink(profile.code)} />
          <p className="mt-3 text-xs text-zinc-500">Use in your bio. Any purchase within 30 days of a click counts for you.</p>
        </Card>
        <Card title="Coupon code">
          <CopyField value={profile.couponCode || profile.code} />
          <p className="mt-3 text-xs text-zinc-500">
            Buyers who enter it at checkout get the <b className="text-brand-700">offer price</b> shown on each product below.
            Sales with your coupon always count for you.
          </p>
        </Card>
      </div>

      <h2 className="mb-3 mt-10 text-sm font-semibold">Selling links (one per product)</h2>
      {promotions.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {promotions.map((p) => (
            <Card key={p.productId}>
              <div className="flex gap-4">
                <div className="w-32 shrink-0 overflow-hidden rounded-lg">
                  <VideoPreview src={p.previewVideo} title={p.title} background />
                </div>
                <div className="min-w-0">
                  <p className="font-medium">{p.title}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Price {formatINR(p.price)}
                    {p.couponPrice ? (
                      <> · with your coupon <b className="text-brand-700">{formatINR(p.couponPrice)}</b></>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    You earn {formatPercent(p.commissionRate)} ≈{' '}
                    <b className="text-emerald-600">{formatINR(Math.round(((p.couponPrice || p.price) * p.commissionRate) / 100))}</b>
                    {p.couponPrice ? ' per coupon sale' : ' per sale'}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <CopyField value={productLink(p.slug, profile.code)} />
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState title="No products assigned yet" description="Once the admin assigns products, your selling links appear here." />
        </Card>
      )}
    </>
  );
}
