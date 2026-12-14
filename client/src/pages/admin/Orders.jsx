import { useState } from 'react';
import { Download, MailCheck, Search } from 'lucide-react';
import { api, qs } from '../../api/client';
import { useFetch } from '../../hooks/useFetch';
import { formatDateTime, formatINR } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import Card, { ErrorBox, PageHeader, Spinner } from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import DateRange from '../../components/ui/DateRange';
import { useToast } from '../../components/ui/Toast';

export default function Orders() {
  const toast = useToast();
  const [filters, setFilters] = useState({ status: 'PAID', q: '', from: '', to: '' });
  const [search, setSearch] = useState('');
  const { data, loading, error, reload } = useFetch(`/admin/orders${qs(filters)}`);

  const refund = async (o) => {
    const reason = window.prompt(
      `Mark this ${formatINR(o.amount)} order as refunded?${o.influencerId ? `\nThe influencer's commission (${formatINR(o.commissionAmount)}) will be reversed.` : ''}\n\nIssue the actual refund from your Razorpay dashboard.\n\nReason (optional):`,
      '',
    );
    if (reason === null) return;
    try {
      await api.patch(`/admin/orders/${o.id}`, { status: 'REFUNDED', reason: reason.trim() || undefined });
      toast('Order marked refunded');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const emailLink = async (o) => {
    const email = window.prompt(
      o.customerEmail ? 'Send the download link to:' : 'This order has no email. Send the download link to:',
      o.customerEmail || '',
    );
    if (!email) return;
    try {
      await api.post(`/admin/orders/${o.id}/email`, { email: email.trim() });
      toast(`Download link sent to ${email.trim()}`);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const exportCsv = () =>
    downloadCsv(
      'orders.csv',
      data.orders.map((o) => ({
        Date: new Date(o.createdAt).toLocaleString('en-IN'),
        Product: o.product.title,
        Customer: o.customerName || '',
        Email: o.customerEmail || '',
        Phone: o.customerPhone || '',
        Influencer: o.influencer?.user.name || '',
        Source: o.source,
        Coupon: o.couponCode || '',
        'List price': o.listPrice / 100,
        Discount: o.discountAmount / 100,
        Paid: o.amount / 100,
        'Commission %': o.commissionRate,
        Commission: o.commissionAmount / 100,
        Status: o.status,
        'Paid at': o.paidAt ? new Date(o.paidAt).toLocaleString('en-IN') : '',
        'Refunded at': o.refundedAt ? new Date(o.refundedAt).toLocaleString('en-IN') : '',
        'Refund reason': o.refundReason || '',
        'Razorpay payment': o.razorpayPaymentId || '',
      })),
    );

  return (
    <>
      <PageHeader title="Orders" description="Every checkout, with its source and commission.">
        <Button variant="secondary" onClick={exportCsv} disabled={!data?.orders.length}>
          <Download size={15} /> Export CSV
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setFilters({ ...filters, q: search });
            }}
            className="relative"
          >
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search email, phone, payment id"
              className="h-9 w-64 rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm shadow-sm outline-none focus:border-brand-500"
            />
          </form>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="h-9 rounded-xl border border-zinc-200 bg-white px-2 text-sm shadow-sm"
          >
            <option value="">All statuses</option>
            <option value="PAID">Paid</option>
            <option value="CREATED">Started (not paid)</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </div>
        <DateRange value={filters} onChange={(r) => setFilters({ ...filters, ...r })} />
      </div>

      <ErrorBox error={error} />
      <Card padded={false}>
        {loading && !data ? (
          <Spinner />
        ) : (
          <Table
            empty="No orders found"
            rows={data?.orders}
            columns={[
              { key: 'date', label: 'Date', render: (o) => formatDateTime(o.createdAt) },
              { key: 'product', label: 'Product', render: (o) => o.product.title },
              {
                key: 'customer',
                label: 'Customer',
                render: (o) => (
                  <div>
                    <p className="flex items-center gap-1">
                      {o.customerEmail || o.customerName || '—'}
                      {o.emailSentAt && (
                        <MailCheck size={13} className="text-emerald-500" aria-label="Download link emailed">
                          <title>Download link emailed {formatDateTime(o.emailSentAt)}</title>
                        </MailCheck>
                      )}
                    </p>
                    {o.customerPhone && <p className="text-xs text-zinc-500">{o.customerPhone}</p>}
                  </div>
                ),
              },
              {
                key: 'source',
                label: 'Source',
                render: (o) => (
                  <div className="flex items-center gap-1.5">
                    <Badge>{o.source}</Badge>
                    {o.influencer && <span className="text-xs text-zinc-500">{o.influencer.user.name}</span>}
                    {o.source === 'AD' && o.couponCode && <span className="text-xs text-zinc-500">{o.couponCode}</span>}
                  </div>
                ),
              },
              {
                key: 'amount',
                label: 'Paid',
                align: 'right',
                render: (o) => (
                  <div>
                    <p className="font-medium">{formatINR(o.amount)}</p>
                    {o.discountAmount > 0 && <p className="text-xs text-zinc-500">-{formatINR(o.discountAmount)} {o.couponCode}</p>}
                  </div>
                ),
              },
              { key: 'commission', label: 'Commission', align: 'right', render: (o) => (o.influencerId ? formatINR(o.commissionAmount) : '—') },
              {
                key: 'status',
                label: 'Status',
                render: (o) => (
                  <div title={o.refundReason || ''}>
                    <Badge>{o.status}</Badge>
                    {o.refundedAt && <p className="mt-0.5 text-[11px] text-zinc-500">{formatDateTime(o.refundedAt)}</p>}
                  </div>
                ),
              },
              {
                key: 'actions',
                label: '',
                align: 'right',
                render: (o) =>
                  o.status === 'PAID' && (
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => emailLink(o)}>
                        Email
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => refund(o)}>
                        Refund
                      </Button>
                    </div>
                  ),
              },
            ]}
          />
        )}
      </Card>
    </>
  );
}
