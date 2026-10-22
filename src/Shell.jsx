import { useEffect, useState } from 'react'
import { apiGet } from './api'

// The sidebar comes from Django (/api/me), built from the person's role.
// Opening a screen asks Django again, which refuses screens the role may not open.
export default function Shell({ me, onSignOut }) {
  const allowed = me.sidebar.flatMap(s => s.items.map(i => i.key))
  const fromHash = () => {
    const key = window.location.hash.replace(/^#\/?/, '')
    return allowed.includes(key) ? key : me.home
  }
  const [screen, setScreen] = useState(fromHash)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onHash = () => setScreen(fromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  })

  const open = key => {
    window.location.hash = '/' + key
    setMenuOpen(false)
  }

  return (
    <div className="shell">
      <header className="topbar">
        <button className="btn ghost sm menu-btn" onClick={() => setMenuOpen(v => !v)} aria-label="Menu">☰</button>
        <div className="logo-row"><span className="logo">T</span>Taxpolis</div>
        <div className="me">
          <span className="avatar">{me.full_name.slice(0, 1).toUpperCase()}</span>
          <span className="who"><b>{me.full_name}</b><small>{me.role_label}</small></span>
          <button className="btn sm" onClick={onSignOut}>Sign out</button>
        </div>
      </header>
      <nav className={'sidebar' + (menuOpen ? ' open' : '')} aria-label="Main">
        {me.sidebar.map(section => (
          <div className="nav-group" key={section.key}>
            {section.items.length > 1 && <div className="nav-head">{section.label}</div>}
            {section.items.map(item => (
              <button key={item.key} className={'nav-item' + (item.key === screen ? ' on' : '')}
                aria-current={item.key === screen ? 'page' : undefined} onClick={() => open(item.key)}>
                {item.label}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <main className="content">
        <Screen key={screen} screen={screen} me={me} />
      </main>
    </div>
  )
}

function Screen({ screen, me }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    apiGet(`/api/screens/${screen}`).then(setData, setError)
  }, [screen])

  if (error) return <div className="card"><h1>Not available</h1><p className="muted">{error.message}</p></div>
  if (!data) return <p className="muted">Loading…</p>
  return (
    <div className="card">
      <h1>{data.label}</h1>
      <p className="muted">
        This screen is coming in a later step. You can open it because your role
        is <b>{me.role_label}</b>, and the server checked that.
      </p>
    </div>
  )
}
