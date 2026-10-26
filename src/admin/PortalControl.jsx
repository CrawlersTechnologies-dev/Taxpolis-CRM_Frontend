import { useState } from 'react'
import { useDemo } from '../demo/store'
import { PB_AUD, PB_TONES, PC_PAGES, PC_SECTIONS, bannerLive } from '../demo/admin2'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'

const dateInput = t => (t ? new Date(t).toISOString().slice(0, 10) : '')
const fD = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

export function Banner({ b }) {
  return (
    <div className={'pbn ' + (b.tone || 'blue')}>
      <Icon name={b.tone === 'red' || b.tone === 'amber' ? 'alert' : b.tone === 'green' ? 'check' : 'mega'} style={{ width: 18, height: 18, flex: 'none', marginTop: 1 }} />
      <div><b>{b.title}</b>{b.text}{b.link && <> <a href={b.link} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', fontWeight: 600, textDecoration: 'underline' }}>{b.lt || 'Learn more'}</a></>}</div>
    </div>
  )
}

const Switch = ({ on, label, onChange }) => <label className="sw"><input type="checkbox" aria-label={label} checked={on} onChange={e => onChange(e.target.checked)} /><span /></label>

// Client portal (demo data): what clients see on their dashboard, which pages they get, and banner notices.
export default function PortalControl({ head, onGo }) {
  const [cfg, setCfg] = useDemo('portalCfg')
  const [, setAudit] = useDemo('audit')
  const [dialog, setDialog] = useState(null)
  const hidden = k => !!cfg.hide[k]
  const pageOff = p => !!cfg.pages[p[0]] || !!(p[3] && hidden(p[3]))
  const audit = (ev, rec) => setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: 'o1', ev, rec, res: 'ok', ip: '103.211.18.40' }, ...a])
  const setSection = (k, on) => { setCfg(c => ({ ...c, hide: { ...c.hide, [k]: !on } })); audit('Client portal section ' + (on ? 'shown' : 'hidden'), k) }
  const setPage = (p, on) => { setCfg(c => ({ ...c, pages: { ...c.pages, [p[0]]: !on }, hide: on && p[3] ? { ...c.hide, [p[3]]: false } : c.hide })); audit('Client portal page ' + (on ? 'on' : 'off'), p[0]) }
  const shown = PC_SECTIONS.filter(s => !hidden(s[0])).length

  return (
    <>
      {head(<button className="btn" onClick={() => toast('The client portal itself is built in step F9; you will be able to preview it here then.', 'info')}><Icon name="eye" />Preview as client</button>)}
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title="Dashboard sections" right={<Pill tone="blue">{shown} of {PC_SECTIONS.length} shown</Pill>}>
            {PC_SECTIONS.map(([k, l, d]) => (
              <div className="pc-row" key={k}><div className="t"><b>{l}</b><span>{d}</span></div><Pill tone={hidden(k) ? 'gray' : 'green'}>{hidden(k) ? 'Hidden' : 'Shown'}</Pill><Switch on={!hidden(k)} label={l} onChange={on => setSection(k, on)} /></div>
            ))}
          </Panel>
          <Panel title="Sidebar pages">
            {PC_PAGES.map(p => (
              <div className="pc-row" key={p[0]}>
                <div className="t"><b>{p[1]}</b><span>{p[2]}{p[3] && hidden(p[3]) ? ' · off because the section is hidden' : ''}</span></div>
                {p[0] === 'ptools' && <button className="btn xs soft" onClick={() => onGo('qlinks')}>Manage tools</button>}
                <Switch on={!pageOff(p)} label={p[1]} onChange={on => setPage(p, on)} />
              </div>
            ))}
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Banner notifications">
            {cfg.banners.length ? cfg.banners.map(b => {
              const live = bannerLive(b)
              return (
                <div key={b.id} style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 12, marginBottom: 10 }}>
                  <Banner b={b} />
                  <div className="row sb" style={{ fontSize: 12.5 }}>
                    <span className="muted">{PB_AUD.find(a => a[0] === b.aud)?.[1]}{b.from ? ' · from ' + fD(b.from) : ''}{b.to ? ' · until ' + fD(b.to) : ''}</span>
                    <span className="btns">
                      <Pill tone={live ? 'green' : 'gray'}>{live ? 'Live' : b.on ? 'Scheduled / ended' : 'Off'}</Pill>
                      <button className="btn xs" onClick={() => setCfg(c => ({ ...c, banners: c.banners.map(x => (x.id === b.id ? { ...x, on: !x.on } : x)) }))}>{b.on ? 'Turn off' : 'Turn on'}</button>
                      <button className="btn xs soft" onClick={() => setDialog({ edit: b })}>Edit</button>
                      <button className="btn xs ghost" onClick={() => setDialog({ del: b })}>Delete</button>
                    </span>
                  </div>
                </div>
              )
            }) : <Empty title="No banners">Post a notice that shows at the top of every client’s portal.</Empty>}
            <div style={{ marginTop: 6 }}><button className="btn pri" onClick={() => setDialog({ edit: {} })}><Icon name="plus" />New banner</button></div>
          </Panel>
          <Panel title="Tax tools">
            <div className="fg2" style={{ fontSize: 13 }}>Add, remove or reorder the IRS tools and forms clients see on the Tax tools page.</div>
            <div style={{ marginTop: 10 }}><button className="btn" onClick={() => onGo('qlinks')}>Open Quick links</button></div>
          </Panel>
        </div>
      </div>
      {dialog?.edit && <BannerForm b={dialog.edit} onClose={() => setDialog(null)} onSave={b => {
        setCfg(c => ({ ...c, banners: b.id ? c.banners.map(x => (x.id === b.id ? b : x)) : [...c.banners, { ...b, id: 'B' + Date.now().toString(36), on: true }] }))
        audit(b.id ? 'Portal banner edited' : 'Portal banner added', b.title); toast('Banner saved')
      }} />}
      {dialog?.del && (
        <Modal title="Delete banner?" submit="Delete" danger onClose={() => setDialog(null)} onSubmit={() => { setCfg(c => ({ ...c, banners: c.banners.filter(x => x.id !== dialog.del.id) })); toast('Banner deleted') }}>
          <div className="fg2">“{dialog.del.title}” will be removed from every client’s portal.</div>
        </Modal>
      )}
    </>
  )
}

function BannerForm({ b, onClose, onSave }) {
  const [d, setD] = useState({ title: '', text: '', tone: 'blue', aud: 'all', from: '', to: '', link: '', lt: '', ...b, from: dateInput(b.from), to: dateInput(b.to) })
  const set = p => setD(x => ({ ...x, ...p }))
  return (
    <Modal title={b.id ? 'Edit banner' : 'New banner'} onClose={onClose} onSubmit={() => {
      if (!d.title.trim() || !d.text.trim()) return 'Add a title and a message.'
      if (d.link && !/^https:\/\//.test(d.link.trim())) return 'The link must start with https://'
      onSave({ ...b, ...d, title: d.title.trim(), text: d.text.trim(), link: d.link.trim(), lt: d.lt.trim(), from: d.from ? new Date(d.from + 'T00:00').getTime() : null, to: d.to ? new Date(d.to + 'T00:00').getTime() : null, on: b.on ?? true })
    }}>
      <Field label="Title *"><input className="inp" value={d.title} onChange={e => set({ title: e.target.value })} placeholder="e.g. Tax deadline: April 15" /></Field>
      <Field label="Message *"><textarea className="inp" style={{ minHeight: 70 }} value={d.text} onChange={e => set({ text: e.target.value })} placeholder="e.g. Upload your documents by March 31 so we can file on time." /></Field>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="Style"><select className="inp" value={d.tone} onChange={e => set({ tone: e.target.value })}>{PB_TONES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Show to"><select className="inp" value={d.aud} onChange={e => set({ aud: e.target.value })}>{PB_AUD.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Start date"><input className="inp" type="date" value={d.from} onChange={e => set({ from: e.target.value })} /></Field>
        <Field label="End date"><input className="inp" type="date" value={d.to} onChange={e => set({ to: e.target.value })} /></Field>
        <Field label="Link (optional)"><input className="inp" value={d.link} onChange={e => set({ link: e.target.value })} placeholder="https://taxpolis.com/…" /></Field>
        <Field label="Link text"><input className="inp" value={d.lt} onChange={e => set({ lt: e.target.value })} placeholder="Learn more" /></Field>
      </div>
      <div className="sub-h">Preview</div>
      <Banner b={d} />
    </Modal>
  )
}
