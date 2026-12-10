import { useFetch } from '../../hooks/useFetch';
import { formatINR, formatPercent } from '../../lib/format';
import { productLink, storeLink } from '../../lib/referral';
import { STATE_HELP, validityText } from '../../lib/coupons';
import VideoPreview from '../../components/store/VideoPreview';
import Card, { EmptyState, ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import CopyField from '../../components/ui/CopyField';
import Badge from '../../components/ui/Badge';

const WORKING = new Set(['ACTIVE', 'NO_COUPON']);

/** Every link and coupon code the influencer can share, per product. */
export default function Links() {
  const { data, loading, error } = useFetch('/influencer/dashboard');

  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  const { profile, promotions } = data;

  return (
    <>
      <PageHeader title="My links & codes" description="Share these anywhere. Every click and sale is tracked to you." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Tracking link (whole store)">
          <CopyField value={storeLink(profile.code)} />
          <p className="mt-3 text-xs text-zinc-500">
            Use in your bio. A purchase within 30 days of a click earns you commission if it is one of your products below.
          </p>
        </Card>
        <Card title="Your coupon codes">
          {profile.couponCodes.length ? (
            <div className="space-y-2">
              {profile.couponCodes.map((code) => (
                <div key={code} className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-brand-50 px-2 py-1 font-mono font-semibold text-brand-700 ring-1 ring-inset ring-brand-100">{code}</span>
                  <span className="text-zinc-500">
                    works on {promotions.filter((p) => p.couponCode === code).map((p) => p.title).join(', ')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500">No coupon codes yet. The store sets them per product.</p>
          )}
          <p className="mt-3 text-xs text-zinc-500">Each code only works on the products it is listed with.</p>
        </Card>
      </div>

      <h2 className="mb-3 mt-10 text-sm font-semibold">Your products</h2>
      {promotions.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {promotions.map((p) => {
            const earnOn = p.couponCode ? p.couponPrice : p.price;
            return (
              <Card key={p.productId} className={WORKING.has(p.state) ? '' : 'opacity-75'}>
                <div className="flex gap-4">
                  <div className="w-32 shrink-0 overflow-hidden rounded-lg">
                    <VideoPreview src={p.previewVideo} title={p.title} background />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">{p.title}</p>
                      <span title={STATE_HELP[p.state]}><Badge>{p.state}</Badge></span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-500">
                      Price {formatINR(p.price)}
                      {p.couponCode && (
                        <> · with <b className="font-mono text-brand-700">{p.couponCode}</b> <b className="text-brand-700">{formatINR(p.couponPrice)}</b></>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      You earn {formatPercent(p.commissionRate)} ≈ <b className="text-emerald-600">{formatINR(Math.round((earnOn * p.commissionRate) / 100))}</b>
                      {p.couponCode ? ' per coupon sale' : ' per link sale'}
                    </p>
                    {p.couponCode && (
                      <p className="mt-0.5 text-xs text-zinc-500">
                        Code valid: {validityText(p)}
                        {p.maxUses != null && <> · {p.usesLeft} of {p.maxUses} uses left</>}
                      </p>
                    )}
                    {!WORKING.has(p.state) && <p className="mt-1 text-xs text-amber-700">{STATE_HELP[p.state]}</p>}
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  <CopyField value={productLink(p.slug, profile.code)} />
                  {p.couponCode && <CopyField value={p.couponCode} />}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <EmptyState title="No products assigned yet" description="Once the store assigns products to you, your links and codes appear here." />
        </Card>
      )}
    </>
  );
}
