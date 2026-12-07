import { Empty, Icon, Panel } from './ui'

// Summary cards: items = [{ l: 'Label', v: 12, d: 'small note' }]
export function Kpis({ items }) {
  return (
    <div className="kpis">
      {items.map(k => (
        // A card with onClick opens a screen: works with a mouse, and with Tab + Enter.
        <div className="kpi" key={k.l} {...(k.onClick && { role: 'button', tabIndex: 0, title: k.title, style: { cursor: 'pointer' }, onClick: k.onClick, onKeyDown: e => e.key === 'Enter' && k.onClick() })}>
          <div className="l">{k.l}</div><div className="v">{k.v}</div>
          {k.d && <div className={'d ' + (k.t || 'n')}>{k.d}</div>}
        </div>
      ))}
    </div>
  )
}

// Search box and status chips. chips = [[key, label, count]]
export function FilterBar({ q, onQ, placeholder = 'Search', chips, value, onValue, children }) {
  return (
    <div className="filt">
      {onQ && (
        <div className="search-in" style={{ maxWidth: 340 }}><Icon name="search" />
          <input placeholder={placeholder} value={q} onChange={e => onQ(e.target.value)} aria-label={placeholder} />
        </div>
      )}
      {chips && (
        <div className="chips">
          {chips.map(([k, label, count]) => (
            <button key={k} className={'chip' + (value === k ? ' on' : '')} onClick={() => onValue(k)}>
              {label}{count != null && <> <span className="count">{count}</span></>}
            </button>
          ))}
        </div>
      )}
      {children}
    </div>
  )
}

// cols = [{ h: 'Heading', r: true (right-aligned), cell: row => node }]
export function DataTable({ cols, rows, empty = 'Nothing here yet', dense, onRow, title, sub }) {
  return (
    <Panel flush title={title}>
      {sub && <div className="muted" style={{ fontSize: 12, padding: '0 16px 10px' }}>{sub}</div>}
      {rows.length ? (
        <div className="tw"><table className={'t' + (dense ? ' dense' : '')}>
          <thead><tr>{cols.map((c, i) => <th key={i} className={c.r ? 'r' : ''}>{c.h}</th>)}</tr></thead>
          <tbody>
            {rows.map((row, n) => (
              <tr key={row.id ?? n} onClick={onRow ? () => onRow(row) : undefined} style={onRow ? { cursor: 'pointer' } : undefined}>
                {cols.map((c, i) => <td key={i} className={c.r ? 'r' : ''}>{c.cell(row)}</td>)}
              </tr>
            ))}
          </tbody>
        </table></div>
      ) : <Empty title={empty} />}
    </Panel>
  )
}
