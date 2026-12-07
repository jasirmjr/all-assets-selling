import { EmptyState } from './Card';

/**
 * Data table.
 * columns: [{ key, label, align?: 'right', render?: (row) => node, className? }]
 * footer: optional array of cells for a totals row (same order as columns)
 * rowClassName: optional (row) => extra classes (e.g. strike-through for voided rows)
 */
export default function Table({ columns, rows, rowKey = 'id', empty = 'Nothing here yet', emptyDescription, onRowClick, footer, rowClassName }) {
  if (!rows?.length) return <EmptyState title={empty} description={emptyDescription} />;
  const align = (c) => (c?.align === 'right' ? 'text-right' : 'text-left');

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-brand-800">
            {columns.map((c) => (
              <th
                key={c.key}
                className={`whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-brand-100 first:pl-5 last:pr-5 ${align(c)}`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {rows.map((row, i) => (
            <tr
              key={row[rowKey] ?? i}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`transition-colors hover:bg-brand-50 ${onRowClick ? 'cursor-pointer' : ''} ${rowClassName?.(row) || ''}`}
            >
              {columns.map((c) => (
                <td key={c.key} className={`num whitespace-nowrap px-4 py-3.5 first:pl-5 last:pr-5 ${align(c)} ${c.className || ''}`}>
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot>
            <tr className="border-t-2 border-brand-200 bg-brand-50 font-semibold text-brand-900">
              {footer.map((cell, i) => (
                <td key={i} className={`num whitespace-nowrap px-4 py-3.5 first:pl-5 last:pr-5 ${align(columns[i])}`}>
                  {cell}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
