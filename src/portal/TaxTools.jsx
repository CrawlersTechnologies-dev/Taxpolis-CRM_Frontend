import { useDemo } from '../demo/store'
import { Icon, Panel } from '../ui'
import { usePortal } from './shared'

// Tax tools (client portal, demo data): official IRS tools and forms, managed in Admin → Quick links.
export default function TaxTools({ head, me }) {
  const p = usePortal(me)
  const [links] = useDemo('qlinks')
  const shown = links.filter(q => q.on)
  const groups = [...new Set(shown.map(q => q.g))]
  return (
    <>
      {p.bar}
      {head()}
      {groups.map((g, n) => (
        <div key={g} style={{ marginTop: n ? 16 : 0 }}>
          <Panel title={g}>
            <div className="ql-grid">
              {shown.filter(q => q.g === g).map(q => (
                <a className="ql-it" key={q.id} href={q.u} target="_blank" rel="noopener noreferrer">
                  <span className="ico"><Icon name={q.i || 'link'} /></span>
                  <span style={{ minWidth: 0 }}><b>{q.l}</b><small>{q.u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</small></span>
                </a>
              ))}
            </div>
          </Panel>
        </div>
      ))}
    </>
  )
}
