import { useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'

const fD = t => new Date(t + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

// The notice at the top of a client's portal. Also used by the client portal itself.
export function Banner({ b }) {
  const linkText = b.link_text || b.lt
  return (
    <div className={'pbn ' + (b.tone || 'blue')}>
      <Icon name={b.tone === 'red' || b.tone === 'amber' ? 'alert' : b.tone === 'green' ? 'check' : 'mega'} style={{ width: 18, height: 18, flex: 'none', marginTop: 1 }} />
      <div><b>{b.title}</b>{b.text}{b.link && <> <a href={b.link} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', fontWeight: 600, textDecoration: 'underline' }}>{linkText || 'Learn more'}</a></>}</div>
    </div>
  )
}

const Switch = ({ on, label, onChange }) => <label className="sw"><input type="checkbox" aria-label={label} checked={on} onChange={e => onChange(e.target.checked)} /><span /></label>

// Client portal: what clients see on their dashboard, which pages they get, and banner notices. Owner only.
// A hidden section is left out of what the server sends, not just hidden on screen.
export default function PortalControl({ head, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = () => apiGet('/api/admin/portal').then(setD, setError)
  useEffect(() => { load() }, [])

  if (error) return <>{head()}<Empty title="Client portal settings aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 320 }} /></>

  const run = async (fn, msg) => { try { setD(await fn()); if (msg) toast(msg) } catch (e) { toast(e.message, 'alert') } }
  const shown = d.sections.filter(s => s.shown).length
  const aud = key => d.audiences.find(a => a.key === key)?.label

  return (
    <>
      {head()}
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title="Dashboard sections" right={<Pill tone="blue">{shown} of {d.sections.length} shown</Pill>}>
            {d.sections.map(s => (
              <div className="pc-row" key={s.key}><div className="t"><b>{s.label}</b><span>{s.desc}</span></div><Pill tone={s.shown ? 'green' : 'gray'}>{s.shown ? 'Shown' : 'Hidden'}</Pill>
                <Switch on={s.shown} label={s.label} onChange={on => run(() => apiPut('/api/admin/portal', { kind: 'section', key: s.key, on }), s.label + (on ? ' is shown' : ' is hidden'))} /></div>
            ))}
          </Panel>
          <Panel title="Sidebar pages">
            {d.pages.map(p => (
              <div className="pc-row" key={p.key}>
                <div className="t"><b>{p.label}</b><span>{p.desc}{p.blocked_by_section ? ' · off because its section is hidden' : ''}</span></div>
                {p.key === 'ptools' && <button className="btn xs soft" onClick={() => onGo('qlinks')}>Manage tools</button>}
                <Switch on={p.on} label={p.label} onChange={on => run(() => apiPut('/api/admin/portal', { kind: 'page', key: p.key, on }), p.label + (on ? ' is on' : ' is off'))} />
              </div>
            ))}
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Banner notifications">
            {d.banners.length ? d.banners.map(b => (
              <div key={b.id} style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 12, marginBottom: 10 }}>
                <Banner b={b} />
                <div className="row sb" style={{ fontSize: 12.5 }}>
                  <span className="muted">{aud(b.aud)}{b.starts ? ' · from ' + fD(b.starts) : ''}{b.ends ? ' · until ' + fD(b.ends) : ''}</span>
                  <span className="btns">
                    <Pill tone={b.live ? 'green' : 'gray'}>{b.live ? 'Live' : b.on ? 'Scheduled / ended' : 'Off'}</Pill>
                    <button className="btn xs" onClick={() => run(() => apiPut(`/api/admin/portal/banners/${b.id}`, { on: !b.on }))}>{b.on ? 'Turn off' : 'Turn on'}</button>
                    <button className="btn xs soft" onClick={() => setDialog({ edit: b })}>Edit</button>
                    <button className="btn xs ghost" onClick={() => setDialog({ del: b })}>Delete</button>
                  </span>
                </div>
              </div>
            )) : <Empty title="No banners">Post a notice that shows at the top of clients’ portals.</Empty>}
            <div style={{ marginTop: 6 }}><button className="btn pri" onClick={() => setDialog({ edit: {} })}><Icon name="plus" />New banner</button></div>
            <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>Clients can close a banner on their own device; it comes back on another device.</div>
          </Panel>
          <Panel title="Tax tools">
            <div className="fg2" style={{ fontSize: 13 }}>Add, remove or hide the IRS tools and forms clients see on the Tax tools page.</div>
            <div style={{ marginTop: 10 }}><button className="btn" onClick={() => onGo('qlinks')}>Open Quick links</button></div>
          </Panel>
        </div>
      </div>
      {dialog?.edit && <BannerForm b={dialog.edit} d={d} onClose={() => setDialog(null)}
        onSave={async body => { setD(await (dialog.edit.id ? apiPut(`/api/admin/portal/banners/${dialog.edit.id}`, body) : apiPost('/api/admin/portal/banners', body))); toast('Banner saved') }} />}
      {dialog?.del && (
        <Modal title="Delete banner?" submit="Delete" danger onClose={() => setDialog(null)} onSubmit={() => run(() => apiDelete(`/api/admin/portal/banners/${dialog.del.id}`), 'Banner deleted')}>
          <div className="fg2">“{dialog.del.title}” will be removed from every client’s portal.</div>
        </Modal>
      )}
    </>
  )
}

function BannerForm({ b, d, onClose, onSave }) {
  const [f, setF] = useState({ title: '', text: '', tone: 'blue', aud: 'all', starts: '', ends: '', link: '', link_text: '', ...b, starts: b.starts || '', ends: b.ends || '' })
  const set = p => setF(x => ({ ...x, ...p }))
  return (
    <Modal title={b.id ? 'Edit banner' : 'New banner'} onClose={onClose} onSubmit={async () => {
      if (!f.title.trim() || !f.text.trim()) return 'Add a title and a message.'
      if (f.link && !/^https:\/\//.test(f.link.trim())) return 'The link must start with https://'
      await onSave({ title: f.title.trim(), text: f.text.trim(), tone: f.tone, aud: f.aud, starts: f.starts, ends: f.ends, link: f.link.trim(), link_text: f.link_text.trim() })
    }}>
      <Field label="Title *"><input className="inp" value={f.title} maxLength={80} onChange={e => set({ title: e.target.value })} placeholder="e.g. Tax deadline: April 15" /></Field>
      <Field label="Message *"><textarea className="inp" style={{ minHeight: 70 }} maxLength={300} value={f.text} onChange={e => set({ text: e.target.value })} placeholder="e.g. Upload your documents by March 31 so we can file on time." /></Field>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="Style"><select className="inp" value={f.tone} onChange={e => set({ tone: e.target.value })}>{d.tones.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field>
        <Field label="Show to"><select className="inp" value={f.aud} onChange={e => set({ aud: e.target.value })}>{d.audiences.map(a => <option key={a.key} value={a.key}>{a.label}</option>)}</select></Field>
        <Field label="Start date"><input className="inp" type="date" value={f.starts} onChange={e => set({ starts: e.target.value })} /></Field>
        <Field label="End date"><input className="inp" type="date" value={f.ends} onChange={e => set({ ends: e.target.value })} /></Field>
        <Field label="Link (optional)"><input className="inp" value={f.link} onChange={e => set({ link: e.target.value })} placeholder="https://taxpolis.com/…" /></Field>
        <Field label="Link text"><input className="inp" value={f.link_text} maxLength={40} onChange={e => set({ link_text: e.target.value })} placeholder="Learn more" /></Field>
      </div>
      <div className="sub-h">Preview</div>
      <Banner b={f} />
    </Modal>
  )
}
