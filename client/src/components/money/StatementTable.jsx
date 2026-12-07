import { formatDateTime, formatINR } from '../../lib/format';
import { downloadCsv } from '../../lib/csv';
import Table from '../ui/Table';
import Badge from '../ui/Badge';

/** Credit in green, debit in red, empty when zero. */
export const Money = ({ value, sign }) =>
  value ? (
    <span className={`font-medium ${sign === '+' ? 'text-emerald-600' : 'text-red-600'}`}>
      {sign}
      {formatINR(value)}
    </span>
  ) : (
    <span className="text-zinc-300">—</span>
  );

/**
 * Influencer earnings statement: every commission, reversal and payout with a running balance.
 * data = { entries, opening, closing, totals } from /statement
 */
export default function StatementTable({ data, empty = 'No earnings yet' }) {
  const rows = [...(data?.entries || [])];
  // Show the carried-in balance as the oldest row when a date range is applied
  if (data && data.opening !== 0 && rows.length) {
    rows.push({ id: 'opening', type: 'OPENING', description: 'Balance carried forward', balance: data.opening, credit: 0, debit: 0 });
  }

  return (
    <Table
      empty={empty}
      emptyDescription="Commission from your sales and every payout will appear here."
      rows={rows}
      rowClassName={(e) => (e.voided ? 'opacity-50 [&_td]:line-through' : e.type === 'OPENING' ? 'bg-zinc-50/80 italic' : '')}
      columns={[
        { key: 'date', label: 'Date', render: (e) => (e.date ? formatDateTime(e.date) : '') },
        { key: 'type', label: 'Type', render: (e) => (e.type === 'OPENING' ? '' : <Badge>{e.type}</Badge>) },
        {
          key: 'description',
          label: 'Details',
          className: 'max-w-xs truncate',
          render: (e) => (
            <span title={e.description}>
              {e.description}
              {e.voided && <span className="ml-2 text-xs not-italic text-zinc-500 [text-decoration:none]">(voided)</span>}
            </span>
          ),
        },
        { key: 'reference', label: 'Reference', render: (e) => <span className="font-mono text-xs text-zinc-500">{e.reference || ''}</span> },
        { key: 'credit', label: 'Earned', align: 'right', render: (e) => <Money value={e.credit} sign="+" /> },
        { key: 'debit', label: 'Paid / reversed', align: 'right', render: (e) => <Money value={e.debit} sign="−" /> },
        {
          key: 'balance',
          label: 'Balance',
          align: 'right',
          render: (e) => <span className={`font-semibold ${e.balance < 0 ? 'text-sky-700' : 'text-zinc-900'}`}>{formatINR(e.balance)}</span>,
        },
      ]}
      footer={
        data?.entries.length
          ? [
              'Total for period',
              '',
              '',
              '',
              <span key="c" className="text-emerald-600">+{formatINR(data.totals.commission + data.totals.voided)}</span>,
              <span key="d" className="text-red-600">−{formatINR(data.totals.paid + data.totals.reversals)}</span>,
              formatINR(data.closing),
            ]
          : undefined
      }
    />
  );
}

export function exportStatement(filename, data) {
  downloadCsv(
    filename,
    data.entries.map((e) => ({
      Date: new Date(e.date).toLocaleString('en-IN'),
      Type: e.type,
      Details: e.description,
      Reference: e.reference || '',
      Earned: e.credit / 100,
      'Paid or reversed': e.debit / 100,
      Balance: e.balance / 100,
      Voided: e.voided ? 'yes' : '',
    })),
  );
}
