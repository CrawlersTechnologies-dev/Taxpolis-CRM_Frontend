import { Empty, Icon, Note, Panel } from '../ui'

// The small "Demo data" notice shown above every screen that isn't connected
// to the backend yet.
export function DemoBanner() {
  return (
    <div style={{ marginBottom: 14 }}>
      <Note icon="info"><b>Demo data.</b> This screen uses sample data in your browser. Buttons work, but nothing is saved and a reload resets it.</Note>
    </div>
  )
}

// Summary cards: items = [{ l: 'Label', v: 12, d: 'small note' }]
export function Kpis({ items }) {
  return (
    <div className="kpis">
      {items.map(k => (
        <div className="kpi" key={k.l}>
          <div className="l">{k.l}</div><div className="v">{k.v}</div>
          {k.d && <div className="d n">{k.d}</div>}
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
