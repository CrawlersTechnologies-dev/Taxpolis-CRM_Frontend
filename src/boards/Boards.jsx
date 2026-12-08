import { useCallback, useEffect, useState } from 'react'
import { apiDownload, apiGet } from '../api'
import { Kpis } from '../parts'
import { Empty, Panel, Pill, toast } from '../ui'
import PersonPopup from './PersonPopup.jsx'

const TEAM_OF = { lbag: 'agents', lbbil: 'billing', lbproc: 'process', lbcpa: 'cpa', lbsup: 'support' }
const MEDAL = ['🥇', '🥈', '🥉']
const money = n => '$' + Math.round(n).toLocaleString('en-US')
const dur = m => (m == null ? '—' : m < 60 ? Math.max(1, Math.round(m)) + ' min' : m < 2880 ? (m / 60).toFixed(1) + ' h' : (m / 1440).toFixed(1) + ' d')
const show = (v, kind) => (v == null ? '—' : kind === '$' ? money(v) : kind === '%' ? v + '%' : kind === 'dur' ? dur(v) : kind === 'star' ? v.toFixed(1) + ' ★' : v)
const Rank = ({ i }) => <span style={{ display: 'inline-grid', placeItems: 'center', width: 24, height: 24, borderRadius: '50%', background: 'var(--line)', fontSize: 12, fontWeight: 700 }}>{MEDAL[i] || i + 1}</span>

function Podium({ rows, rank, label, kind }) {
  const top = rows.filter(r => r[rank] != null && r[rank] > 0).slice(0, 3)
  if (!top.length) return null
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12, marginBottom: 16 }}>
      {top.map((r, i) => (
        <div key={r.id} style={{ border: '1px solid var(--line)', borderRadius: 14, padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ fontSize: 26, lineHeight: 1 }}>{MEDAL[i]}</span>
          <div style={{ minWidth: 0 }}>
            <b style={{ display: 'block', fontSize: 14 }}>{r.name}{r.me ? ' · you' : ''}</b>
            <div style={{ fontSize: 22, fontWeight: 800, color: '#068EF1' }}>{show(r[rank], kind)}</div>
            <small className="muted">{label}</small>
          </div>
        </div>
      ))}
    </div>
  )
}

// One leaderboard per team (Agents, Billing, Process, CPA, Support): pick the period and what to rank by.
export function Leaderboard({ head, screen }) {
  const team = TEAM_OF[screen]
  const [period, setPeriod] = useState('30')
  const [rank, setRank] = useState('')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { setD(null); apiGet(`/api/boards/${team}?period=${period}&rank=${rank}`).then(setD, setError) }, [team, period, rank])
  if (error) return <>{head()}<Empty title="Leaderboard isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const kind = d.columns.find(c => c.key === d.rank)?.kind || 'n'
  const label = d.ranks.find(r => r.key === d.rank)?.label
  return (
    <>
      {head()}
      <div className="filt">
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Period" value={d.period} onChange={e => setPeriod(e.target.value)}>{d.periods.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}</select>
        <label className="muted" style={{ fontSize: 13 }}>Rank by</label>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Rank by" value={d.rank} onChange={e => setRank(e.target.value)}>{d.ranks.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}</select>
      </div>
      <Kpis items={d.kpis} />
      <Podium rows={d.rows} rank={d.rank} label={label} kind={kind} />
      <Panel flush title="Leaderboard">
        {d.rows.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr><th>#</th><th>Person</th>{d.columns.map(c => <th key={c.key} className="r">{c.label}</th>)}</tr></thead>
            <tbody>{d.rows.map((r, i) => (
              <tr key={r.id} style={r.me ? { background: 'var(--accent-bg, rgba(6,142,241,.07))' } : undefined}>
                <td><Rank i={i} /></td><td><span className="nm">{r.name}</span>{r.me && <span className="muted"> · you</span>}</td>
                {d.columns.map(c => <td key={c.key} className="r"><span className={'num' + (c.key === d.rank ? ' b' : '')}>{show(r[c.key], c.kind)}</span></td>)}
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty title="Nobody in this team yet" />}
      </Panel>
      {d.agents && (
        <>
          <div style={{ height: 16 }} />
          <Panel flush title="Agents · closings and revenue">
            <div className="tw"><table className="t dense">
              <thead><tr><th>#</th><th>Agent</th><th className="r">Closings</th>{d.fees && <><th className="r">Revenue</th><th className="r">Average fee</th><th className="r">Highest fee</th></>}<th className="r">Waiting to pay</th></tr></thead>
              <tbody>{d.agents.map((a, i) => (
                <tr key={a.name}><td><Rank i={i} /></td><td><span className="nm">{a.name}</span></td><td className="r"><b className="num">{a.close}</b></td>
                  {d.fees && <><td className="r"><b className="num">{money(a.rev)}</b></td><td className="r num">{show(a.avg, '$')}</td><td className="r num">{show(a.top, '$')}</td></>}
                  <td className="r"><span className="num">{a.pend}</span>{d.fees && a.pend > 0 && <div className="muted" style={{ fontSize: 11 }}>{money(a.pend_amt)}</div>}</td></tr>
              ))}</tbody>
            </table></div>
          </Panel>
        </>
      )}
    </>
  )
}

// Owner → Team report: every team, person by person, for a day or a period, with an Excel download.
export function TeamReport({ head, onGo }) {
  const [period, setPeriod] = useState('1')
  const [who, setWho] = useState(null)
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/owner/team-report?period=' + period).then(setD, setError) }, [period])
  if (error) return <>{head()}<Empty title="Team report isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const label = d.periods.find(p => p.key === d.period)?.label
  const download = () => apiDownload('/api/owner/team-report?export=xlsx&period=' + period, `taxpolis_team_report_${new Date().toISOString().slice(0, 10)}.xlsx`).then(() => toast('Downloaded · logged'), e => toast(e.message, 'alert'))
  return (
    <>
      {head(<button className="btn" onClick={download}>Download Excel</button>)}
      <div className="muted" style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', marginBottom: 6 }}>Season to date</div>
      <Kpis items={d.season} />
      <div className="filt" style={{ marginTop: 6 }}><div className="chips">{d.periods.map(p => <button key={p.key} className={'chip' + (p.key === d.period ? ' on' : '')} onClick={() => setPeriod(p.key)}>{p.label}</button>)}</div></div>
      <div className="stack">
        {d.teams.map(t => {
          const best = t.rows.slice().sort((a, b) => (b[t.main] || 0) - (a[t.main] || 0))[0]
          return (
            <Panel flush key={t.team} title={`${t.title} · ${label}`}>
              {t.rows.length ? (
                <div className="tw"><table className="t dense">
                  <thead><tr><th>Person</th>{t.columns.map(c => <th key={c.key} className="r">{c.label}</th>)}</tr></thead>
                  <tbody>
                    {t.rows.map(r => (
                      <tr key={r.id} style={{ cursor: 'pointer' }} title={'Open ' + r.name} onClick={() => setWho(r.id)}><td><span className="nm">{r.name}</span>{best && best.id === r.id && (r[t.main] || 0) > 0 ? ' 🥇' : ''}</td>
                        {t.columns.map(c => <td key={c.key} className="r"><span className={'num' + (c.key === t.main ? ' b' : '')}>{show(r[c.key], c.kind)}</span></td>)}</tr>
                    ))}
                    <tr><td><b>Team total</b></td>{t.columns.map(c => <td key={c.key} className="r"><b className="num">{show(t.total[c.key], c.kind)}</b></td>)}</tr>
                  </tbody>
                </table></div>
              ) : <Empty title="Nobody in this team" />}
            </Panel>
          )
        })}
      </div>
      {who && <PersonPopup id={who} onGo={onGo} onClose={() => setWho(null)} />}
    </>
  )
}

const band = s => (s >= 80 ? ['Healthy', 'green'] : s >= 60 ? ['Watch', 'amber'] : ['At risk', 'red'])

// Owner → Employee health: attendance 40%, output against the team 40%, overdue work 20%, last 30 days.
export function Health({ head, onGo }) {
  const [d, setD] = useState(null)
  const [who, setWho] = useState(null)
  const [error, setError] = useState(null)
  const [team, setTeam] = useState('')
  const load = useCallback(() => apiGet('/api/owner/health').then(setD, setError), [])
  useEffect(() => { load() }, [load])
  if (error) return <>{head()}<Empty title="Employee health isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const H = d.rows.filter(x => !team || x.team === team)
  const n = (a, b) => H.filter(x => x.score >= a && x.score < b).length
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Healthy', v: n(80, 101), d: 'score 80+' }, { l: 'Watch', v: n(60, 80), d: '60 to 79' }, { l: 'At risk', v: n(0, 60), d: 'below 60' },
        { l: 'Average', v: H.length ? Math.round(H.reduce((a, x) => a + x.score, 0) / H.length) : '—' }]} />
      <div className="filt"><div className="chips">{[{ key: '', label: 'All teams' }, ...d.teams].map(t => <button key={t.key} className={'chip' + (team === t.key ? ' on' : '')} onClick={() => setTeam(t.key)}>{t.label}</button>)}</div></div>
      <Panel flush title="Leaderboard" sub="Click a person to see their numbers, attendance and recent work." right={<span className="muted" style={{ fontSize: 12 }}>last 30 days</span>}>
        {H.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr><th>#</th><th>Person</th><th>Team</th><th>Health</th><th>Attendance</th><th>Output</th><th>Overdue work</th></tr></thead>
            <tbody>{H.map((x, i) => {
              const b = band(x.score)
              return (
                <tr key={x.id} style={{ cursor: 'pointer' }} title={'Open ' + x.name} onClick={() => setWho(x.id)}>
                  <td><Rank i={i} /></td><td><span className="nm">{x.name}</span></td><td>{x.team_label}</td>
                  <td><span style={{ display: 'inline-block', width: 70, height: 8, borderRadius: 4, background: 'var(--line)', verticalAlign: 'middle', marginRight: 8 }}><i style={{ display: 'block', height: 8, borderRadius: 4, width: x.score + '%', background: `var(--${b[1]}, #888)` }} /></span><b className="num">{x.score}</b> <Pill tone={b[1]}>{b[0]}</Pill></td>
                  <td><span className="num">{x.days}</span> days · {x.hours} h/day{x.late ? <> · <span className="warn">{x.late} late</span></> : ''}{x.auto ? <> · <span className="bad">{x.auto} auto clock-out</span></> : ''}</td>
                  <td>{x.main_value} {x.main.toLowerCase()} <span className="muted" style={{ fontSize: 11 }}>({x.out_score}% of team best)</span></td>
                  <td>{x.overdue ? <span className="bad b">{x.overdue} overdue</span> : <span className="muted">None</span>}</td>
                </tr>
              )
            })}</tbody>
          </table></div>
        ) : <Empty title="Nobody here" />}
      </Panel>
      {who && <PersonPopup id={who} onGo={onGo} onClose={() => setWho(null)} />}
    </>
  )
}

// Owner → Leaderboards: the top three of every team for the period. "Open" goes to that team's full ranking.
const OPEN_BOARD = { agents: 'lbag', billing: 'lbbil', process: 'lbproc', cpa: 'lbcpa', support: 'lbsup' }
export function AllBoards({ head, onGo }) {
  const [period, setPeriod] = useState('30')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { setD(null); apiGet('/api/boards/all?period=' + period).then(setD, setError) }, [period])
  if (error) return <>{head()}<Empty title="Leaderboards aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  return (
    <>
      {head()}
      <div className="filt"><select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Period" value={d.period} onChange={e => setPeriod(e.target.value)}>{d.periods.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}</select></div>
      <div className="tb-grid">
        {d.cards.map(c => (
          <div className="tb-card" key={c.title}>
            <h4>{c.title}<button className="btn xs ghost" onClick={() => onGo(OPEN_BOARD[c.team])}>Open</button></h4>
            {c.rows.length ? c.rows.map((r, i) => <div className="r" key={r.name}><span>{MEDAL[i]} {r.name}</span><b className="num">{show(r.value, c.kind)}</b></div>) : <div className="muted" style={{ fontSize: 12.5 }}>No one yet</div>}
            <div className="tb-top">{c.label}</div>
          </div>
        ))}
      </div>
    </>
  )
}
