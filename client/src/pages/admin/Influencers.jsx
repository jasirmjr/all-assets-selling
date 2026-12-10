import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Plus } from 'lucide-react';
import { api } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatINR, formatPercent } from '../../lib/format';
import Card, { ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import InfluencerFormModal from '../../components/admin/InfluencerFormModal';

export default function Influencers() {
  const toast = useToast();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useFetch('/admin/influencers');
  const [adding, setAdding] = useState(false);

  const approve = async (e, inf) => {
    e.stopPropagation();
    try {
      await api.patch(`/admin/influencers/${inf.id}`, { status: 'ACTIVE' });
      toast(`${inf.user.name} approved`);
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Influencers" description="Each influencer has a referral code for links. Open an influencer to assign packs, coupon codes, prices and commission.">
        <Button onClick={() => setAdding(true)}>
          <Plus size={16} /> Add influencer
        </Button>
      </PageHeader>

      <ErrorBox error={error} />
      <Card padded={false}>
        {loading ? (
          <Spinner />
        ) : (
          <Table
            empty="No influencers yet"
            rows={data?.influencers}
            onRowClick={(r) => navigate(`/admin/influencers/${r.id}`)}
            columns={[
              {
                key: 'name',
                label: 'Influencer',
                render: (r) => (
                  <div>
                    <p className="font-medium">{r.user.name}</p>
                    <p className="text-xs text-zinc-500">{r.user.email}</p>
                  </div>
                ),
              },
              { key: 'code', label: 'Referral code', render: (r) => <span className="font-mono text-xs font-semibold">{r.code}</span> },
              {
                key: 'coupons',
                label: 'Coupon codes',
                render: (r) =>
                  r.couponCodes.length ? (
                    <span className="font-mono text-xs font-semibold text-brand-700">{r.couponCodes.join(', ')}</span>
                  ) : (
                    <span className="text-xs text-zinc-400">None</span>
                  ),
              },
              { key: 'commissionRate', label: 'Commission', align: 'right', render: (r) => formatPercent(r.commissionRate) },
              { key: 'promotionsCount', label: 'Packs', align: 'right', render: (r) => (r.activePromotions === r.promotionsCount ? r.promotionsCount : `${r.activePromotions} / ${r.promotionsCount}`) },
              { key: 'earned', label: 'Earned', align: 'right', render: (r) => formatINR(r.balance.earned) },
              { key: 'pending', label: 'Pending', align: 'right', render: (r) => <span className={r.balance.pending > 0 ? 'font-medium text-amber-700' : ''}>{formatINR(r.balance.pending)}</span> },
              {
                key: 'status',
                label: 'Status',
                render: (r) =>
                  r.status === 'PENDING' ? (
                    <Button size="sm" onClick={(e) => approve(e, r)}>Approve</Button>
                  ) : (
                    <Badge>{r.status}</Badge>
                  ),
              },
            ]}
          />
        )}
      </Card>

      <InfluencerFormModal
        open={adding}
        onClose={() => setAdding(false)}
        onSaved={() => {
          toast('Influencer added');
          setAdding(false);
          reload();
        }}
      />
    </>
  );
}
