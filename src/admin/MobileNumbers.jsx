import { useDemo } from '../demo/store'
import { PH_MODES, PH_ROLES, maskPhone } from '../demo/admin2'
import { Panel, Pill, toast } from '../ui'

const EXAMPLE = '+1 (201) 555-0118'

// Mobile numbers (demo data): which teams see clients' full mobile numbers.
export default function MobileNumbers({ head }) {
  const [cfg, setCfg] = useDemo('phVis')
  const [, setAudit] = useDemo('audit')
  const set = (role, mode) => {
    setCfg(c => ({ ...c, [role]: mode }))
    setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: 'o1', ev: 'Mobile number visibility changed', rec: `${role} → ${mode}`, res: 'ok', ip: '103.211.18.40' }, ...a])
    toast(`Saved · ${PH_ROLES.find(r => r[0] === role)[1]}: ${PH_MODES.find(m => m[0] === mode)[1]}`, 'lock')
  }
  return (
    <>
      {head()}
      <div className="grid g31" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title="Who sees client mobile numbers">
            {PH_ROLES.map(([r, l]) => (
              <div className="pc-row" key={r}>
                <div className="t"><b>{l}</b><span>Shows as: <span className="mono">{maskPhone(EXAMPLE, cfg[r])}</span></span></div>
                <select className="inp" aria-label={l} style={{ height: 34, width: 'auto' }} value={cfg[r]} onChange={e => set(r, e.target.value)}>{PH_MODES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
              </div>
            ))}
            <div className="pc-row"><div className="t"><b>Owner / Admin</b><span>Always sees the full number</span></div><Pill tone="green">Full number</Pill></div>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="How it works">
            <div className="fg2" style={{ fontSize: 13, lineHeight: 1.55 }}>
              Applies on the case page, Billing’s Auto dialer and Conversations. In the full CRM it also covers every list and call popup.<br /><br />
              <b>Last 4 digits</b> is enough to confirm the client on a call. <b>Hidden</b> removes the number but the Call button still works, so the number never leaves the CRM.<br /><br />
              Every change is saved in the audit log.
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
