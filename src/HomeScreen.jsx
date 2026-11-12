import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from './api'
import WarningBanners from './compliance/WarningBanners.jsx'
import AllUpdates from './work/AllUpdates.jsx'
import { CpaHomePanel, ProcessHomePanel } from './work/HomePanels.jsx'
import { Empty, Icon, Panel, ago, toast } from './ui'

const fdt = iso => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// The prototype's My work: greeting, the role's summary cards, Tasks and Updates.
export default function HomeScreen({ me, onGo }) {
  const [home, setHome] = useState(null)
  const [allUpdates, setAllUpdates] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(() => apiGet('/api/work/home').then(setHome, setError), [])
  useEffect(() => { load() }, [load])

  const h = new Date().getHours()
  const greeting = `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}, ${me.full_name.split(' ')[0]}`
  const day = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  async function toggle(task) {
    try {
      await apiPost(`/api/work/tasks/${task.id}/toggle`)
      load()
    } catch (err) { toast(err.message, 'alert') }
  }

  return (
    <>
      <div className="ph-head"><div className="tt">
        <h1>{greeting}</h1>
        <p className="lede">{day}{home && ` · ${home.open_tasks} open task${home.open_tasks === 1 ? '' : 's'}`}</p>
      </div></div>
      <WarningBanners />
      {error && <Empty title="Couldn’t load your work">{error.message}</Empty>}
      {!home && !error && <div className="skel" style={{ height: 240 }} />}
      {home && <>
        {home.cards.length > 0 && (
          <div className="kpis">
            {home.cards.map(([label, value]) => (
              <div key={label} className="kpi"><div className="l">{label}</div><div className="v">{value}</div></div>
            ))}
          </div>
        )}
        {me.role === 'cpa' && <div style={{ marginBottom: 16 }}><CpaHomePanel me={me} onGo={onGo} /></div>}
        {me.role === 'process' && <div style={{ marginBottom: 16 }}><ProcessHomePanel me={me} onGo={onGo} /></div>}
        <div className="grid g31">
          <Panel title="Tasks" right={<span className="muted num">{home.open_tasks} open</span>}>
            {home.tasks.length ? home.tasks.map(t => {
              const overdue = !t.done && t.due_at && new Date(t.due_at) < new Date()
              return (
                <div key={t.id} className={'task' + (t.done ? ' done' : '')}>
                  <input type="checkbox" className="chk" checked={t.done} aria-label={t.done ? 'Mark not done' : 'Mark done'}
                    onChange={() => toggle(t)} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="b">{t.title}</div>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {t.done ? 'Done' : t.due_at ? <>{overdue ? <><span className="bad b">Overdue</span> · </> : 'Due '}{fdt(t.due_at)}</> : 'No due date'}
                    </div>
                  </div>
                  {t.link && <button className="btn xs soft" onClick={() => onGo(t.link)}>Open</button>}
                </div>
              )
            }) : <Empty title="All clear">No tasks assigned to you.</Empty>}
          </Panel>
          <Panel title="Updates" right={<button className="btn xs ghost" onClick={() => setAllUpdates(true)}>View all</button>}>
            {home.updates.length ? (
              <div className="list">
                {home.updates.map(n => (
                  <button key={n.id} className="li" style={{ width: '100%', textAlign: 'left' }} onClick={() => n.link && onGo(n.link)}>
                    <Icon name="bolt" style={{ color: 'var(--brand)' }} />
                    <div className="grow"><div style={{ fontSize: 13 }}>{n.text}</div><div className="s">{ago(n.at)}</div></div>
                  </button>
                ))}
              </div>
            ) : <Empty title="Nothing new" />}
          </Panel>
        </div>
      </>}
      {allUpdates && <AllUpdates onGo={onGo} onClose={() => setAllUpdates(false)} />}
    </>
  )
}
