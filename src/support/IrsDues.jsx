import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Kpis } from '../demo/parts'
import { Empty, Field, Modal, Panel, Pill, ago, toast } from '../ui'

const usd = v => '$' + Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
const CHIPS = [['ready', 'Help now'], ['helping', 'Helping'], ['wait', 'Waiting for filing'], ['mine', 'Mine'], ['cleared', 'Cleared'], ['all', 'All']]
const ST = { open: ['Open', 'amber'], helping: ['Helping', 'blue'], cleared: ['Cleared', 'green'] }

// Support → IRS dues: clients who asked for help paying what they owe the IRS or the state (recorded by Billing).
export default function IrsDues({ head, onGo }) {
  const [filter, setFilter] = useState('ready')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [clearing, setClearing] = useState(null)
  const load = useCallback(() => apiGet('/api/support/irs-dues?filter=' + filter).then(setD, setError), [filter])
  useEffect(() => { load() }, [load])
  if (error) return <>{head()}<Empty title="IRS dues aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 260 }} /></>

  const act = async (r, action, extra) => { try { await apiPost(`/api/cases/${r.case_id}/dues/status`, { action, ...extra }); toast(action === 'help' ? 'You’re helping ' + r.name : action === 'reopen' ? 'Dues reopened' : 'Dues cleared · Billing told'); load() } catch (e) { toast(e.message, 'alert') } }

  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Help now', v: d.counts.ready, d: 'return filed · not started' }, { l: 'Support helping', v: d.counts.helping }, { l: 'Waiting for filing', v: d.counts.wait, d: 'help after it is filed' },
        { l: 'Owed · open', v: usd(d.owed), d: d.owed_clients + ' client' + (d.owed_clients === 1 ? '' : 's') }, { l: 'Cleared', v: d.counts.cleared }]} />
      <div className="filt"><div className="chips">{CHIPS.map(([k, l]) => <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l} <span className="count">{d.counts[k]}</span></button>)}</div></div>
      <Panel flush>
        {d.rows.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr><th>Client</th><th>File</th><th>Federal due</th><th>State due</th><th>Return</th><th>From Billing</th><th>With</th><th>Status</th><th className="r" /></tr></thead>
            <tbody>
              {d.rows.map(r => (
                <tr key={r.case_id} style={{ cursor: 'pointer' }} onClick={() => onGo('case/' + r.case_id)}>
                  <td><span className="nm">{r.name}</span><div className="mono muted" style={{ fontSize: 11 }}>{r.lead_id}</div></td>
                  <td><span className="mono" style={{ fontSize: 12 }}>{r.file_no || r.case_id}</span></td>
                  <td>{r.fed ? <b className="num bad">{usd(r.fed)}</b> : <span className="muted">—</span>}</td>
                  <td>{r.state ? <b className="num bad">{usd(r.state)}</b> : <span className="muted">—</span>}</td>
                  <td>{r.filed ? <Pill tone="green">Filed</Pill> : <Pill>{r.case_status_label}</Pill>}</td>
                  <td><span style={{ fontSize: 12, whiteSpace: 'normal' }}>{r.note || '—'}</span><div className="muted" style={{ fontSize: 11 }}>{r.by} · {ago(r.at)}</div></td>
                  <td>{r.owner || <span className="muted">—</span>}</td>
                  <td><Pill tone={ST[r.status][1]}>{ST[r.status][0]}</Pill>{r.method !== 'support' && <div className="muted" style={{ fontSize: 11 }}>{r.method_label}</div>}{r.status === 'cleared' && r.how && <div className="muted" style={{ fontSize: 11 }}>{r.how}</div>}</td>
                  <td className="r" onClick={e => e.stopPropagation()}>
                    {d.can_act && <span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      {r.status === 'open' && <button className="btn xs" onClick={() => act(r, 'help')}>Start helping</button>}
                      {r.status !== 'cleared' ? <button className="btn xs pri" onClick={() => setClearing(r)}>Cleared</button> : <button className="btn xs ghost" onClick={() => act(r, 'reopen')}>Reopen</button>}
                    </span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <Empty title={filter === 'ready' ? 'Nobody to help right now' : 'Nothing here'}>Billing sends clients here when they say they owe the IRS or the state.</Empty>}
      </Panel>
      {clearing && (
        <Modal title={'Dues cleared · ' + clearing.name} submit="Mark cleared" onClose={() => setClearing(null)} onSubmit={async v => { await act(clearing, 'clear', { how: v.how, note: v.note.trim() }) }}>
          <Field label="How was it paid? *"><select className="inp" name="how">{d.how.map(h => <option key={h}>{h}</option>)}</select></Field>
          <Field label="Confirmation / note"><input className="inp" name="note" placeholder="e.g. Direct Pay confirmation 4F7K-29XQ" /></Field>
        </Modal>
      )}
    </>
  )
}
