import { EmptyState } from './Card';

/**
 * Data table.
 * columns: [{ key, label, align?: 'right', render?: (row) => node, className? }]
 * footer: optional array of cells for a totals row (same order as columns)
 * rowClassName: optional (row) => extra classes (e.g. strike-through for voided rows)
 * On phones rows render as cards: first column = title, columns without a label = action buttons,
 * `mobile: false` on a column hides it there.
 */
export default function Table({ columns, rows, rowKey = 'id', empty = 'Nothing here yet', emptyDescription, onRowClick, footer, rowClassName }) {
  if (!rows?.length) return <EmptyState title={empty} description={emptyDescription} />;
  const align = (c) => (c?.align === 'right' ? 'text-right' : 'text-left');

  const [head, ...rest] = columns;
  const actions = rest.filter((c) => !c.label);
  const fields = rest.filter((c) => c.label && c.mobile !== false);
  const cell = (c, row) => (c.render ? c.render(row) : row[c.key]);

  return (
    <>
      {/* Phones: each row becomes a labelled card, so nothing hides off-screen */}
      <div className="divide-y divide-zinc-100 md:hidden">
        {rows.map((row, i) => (
          <div
            key={row[rowKey] ?? i}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={`px-4 py-3.5 text-sm ${onRowClick ? 'cursor-pointer active:bg-brand-50' : ''} ${rowClassName?.(row) || ''}`}
          >
            <div className="min-w-0 break-words font-medium">{cell(head, row)}</div>
            {fields.length > 0 && (
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
                {fields.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">{c.label}</dt>
                    <dd className="num mt-0.5 min-w-0 break-words">{cell(c, row)}</dd>
                  </div>
                ))}
              </dl>
            )}
            {actions.length > 0 && (
              <div className="mt-2 flex flex-wrap justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                {actions.map((c) => (
                  <div key={c.key}>{cell(c, row)}</div>
                ))}
              </div>
            )}
          </div>
        ))}
        {footer && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 bg-brand-50 px-4 py-3.5 text-sm font-semibold text-brand-900">
            <div className="col-span-2">{footer[0]}</div>
            {footer.slice(1).map((value, i) =>
              value === '' || value == null || !columns[i + 1]?.label ? null : (
                <div key={i} className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-brand-400">{columns[i + 1].label}</p>
                  <p className="num mt-0.5">{value}</p>
                </div>
              ),
            )}
          </div>
        )}
      </div>

      <div className="hidden overflow-x-auto md:block">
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
    </>
  );
}
