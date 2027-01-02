import { taxYear } from './util'
import amfi from './assets/brand/amfi.png'
import compliance from './assets/brand/compliance.png'
import nism from './assets/brand/nism.png'
import sebi from './assets/brand/sebi.png'

// The prototype's sign-in frame (#auth): blue brand panel left, form right.
const shield = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
const eye = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
const lock = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>

// The client portal sign-in shows Taxpolis's registrations, like the taxpolis.com payment pages (client's request, 31 Dec 2026).
function Certified() {
  return (
    <div className="au-cert">
      <h2>Taxpolis is Officially<br /><b>Registered &amp; Compliant</b></h2>
      <p>Compliant with <b>AMFI, NISM &amp; SEBI</b>. Returns e-filed by IRS-certified CPAs.</p>
      <div className="au-badges">
        <img src={amfi} alt="AMFI registered" width="84" height="84" />
        <img src={sebi} alt="SEBI compliant" width="84" height="84" />
        <img src={nism} alt="NISM certified" width="84" height="84" />
      </div>
      <div className="au-pillars">Compliance · Transparency · Trust</div>
    </div>
  )
}

// On a phone the blue panel is hidden, so the same registrations show as the white strip under the form.
export function CertifiedStrip() {
  return <img className="au-strip" src={compliance} alt="AMFI registered, SEBI compliant, NISM certified, IRS e-file by IRS-certified CPAs" width="1000" height="194" />
}

export default function AuthLayout({ topLink, children, certified = false }) {
  return (
    <div className="auth" id="auth">
      <aside className="au-brand">
        <div className="au-logo"><span className="logo">T</span>Taxpolis</div>
        {certified ? <Certified /> : <>
          <h2>One CRM from first call to IRS acceptance.</h2>
          <p>Calling, billing, documents, CPA review and support in one place, so every case moves to the next team on its own.</p>
          <div className="au-case">
            <div className="au-ctop"><b>Rohan Mehta · 1040 + FBAR</b><small>Tax Year {taxYear()}</small></div>
            <div className="au-track">
              <i className="d" /><i className="d" /><i className="d" /><i className="c" /><i /><i /><i /><i /><i />
            </div>
            <div className="lbl"><span>Documents · 6 of 9 received</span><span>Stage 4 of 9</span></div>
          </div>
        </>}
        <div className="au-trust">
          {!certified && <div>{shield}Two-factor sign-in for every staff account</div>}
          <div>{eye}SSN and bank details masked, every full view logged</div>
          <div>{lock}Encrypted storage with access logs and backups</div>
        </div>
      </aside>
      <section className="au-main">
        <div className="au-top">
          <div className="au-logo"><span className="logo">T</span>Taxpolis</div>
          <span>{topLink ?? <>Need help? <a className="au-link" href="mailto:support@taxpolis.com?subject=Help%20with%20signing%20in%20to%20Taxpolis" title="support@taxpolis.com">Contact support</a></>}</span>
        </div>
        <div className="au-form"><div className="au-step">{children}{certified && <div className="au-strip-wrap"><CertifiedStrip /></div>}</div></div>
        <div className="muted" style={{ fontSize: '11.5px', textAlign: 'center' }}>Test data only · never enter a real SSN</div>
      </section>
    </div>
  )
}
