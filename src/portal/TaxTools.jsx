import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { Empty, Icon, Panel } from '../ui'

// Tax tools (client portal): official IRS tools and forms, managed by the Owner in Admin → Quick links.
export default function TaxTools({ head }) {
  const [links, setLinks] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/quick-links').then(r => setLinks(r.links), setError) }, [])

  if (error) return <>{head()}<Empty title="Couldn’t load the tax tools">{error.message}</Empty></>
  if (!links) return <>{head()}<div className="skel" style={{ height: 240 }} /></>
  const groups = [...new Set(links.map(q => q.group))]

  return (
    <>
      {head()}
      {groups.length ? groups.map((g, n) => (
        <div key={g} style={{ marginTop: n ? 16 : 0 }}>
          <Panel title={g}>
            <div className="ql-grid">
              {links.filter(q => q.group === g).map(q => (
                <a className="ql-it" key={q.id} href={q.url} target="_blank" rel="noopener noreferrer">
                  <span className="ico"><Icon name={q.icon || 'link'} /></span>
                  <span style={{ minWidth: 0 }}><b>{q.label}</b><small>{q.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</small></span>
                </a>
              ))}
            </div>
          </Panel>
        </div>
      )) : <Empty title="No tools yet">Official tax tools will appear here.</Empty>}
    </>
  )
}
