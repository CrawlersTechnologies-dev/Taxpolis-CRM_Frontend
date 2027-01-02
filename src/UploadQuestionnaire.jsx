import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon, Pill } from './ui'

// show_if is [field, value] (applies when equal) or [field, 'not', value] (applies unless equal)
const applies = (item, vals) => !item.show_if || (item.show_if.length === 3 ? vals[item.show_if[0]] !== item.show_if[2] : vals[item.show_if[0]] === item.show_if[1])
const empty = v => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)
const required = (sections, vals) => sections.filter(s => applies(s, vals)).flatMap(s => s.fields.filter(f => f.required && applies(f, vals)))

// One question, drawn from the server's list. `value` is what the client has typed so far.
function Field({ f, value, onChange, error, vals, setVals, disabled, marked }) {
  const id = 'q_' + f.key
  const bad = error || (marked && f.required && empty(value))
  const hint = f.help && <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{f.help}</div>
  const label = <label htmlFor={id}>{f.label}{f.required && <span className="bad"> *</span>}</label>

  let input
  if (f.kind === 'list') {
    const rows = Array.isArray(value) ? value : []
    const set = next => onChange(next)
    return (
      <div className="field">
        <label>{f.label}</label>{hint}
        {rows.map((row, i) => (
          <div key={i} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 10, margin: '8px 0' }}>
            <div className="kv2" style={{ gap: 8 }}>
              {f.fields.map(sf => (
                <Field key={sf.key} f={sf} value={row[sf.key]} disabled={disabled} vals={vals} setVals={setVals}
                  onChange={v => set(rows.map((r, j) => (j === i ? { ...r, [sf.key]: v } : r)))} />
              ))}
            </div>
            {!disabled && <button type="button" className="btn xs ghost" onClick={() => set(rows.filter((_, j) => j !== i))}><Icon name="x" />Remove</button>}
          </div>
        ))}
        {!disabled && rows.length < f.max_rows && <button type="button" className="btn sm" onClick={() => set([...rows, {}])}><Icon name="plus" />{f.add}</button>}
        {error && <span className="err" role="alert">{error}</span>}
      </div>
    )
  }
  if (f.kind === 'select') {
    input = <select className="inp" id={id} value={value || ''} disabled={disabled} onChange={e => onChange(e.target.value)}><option value="">Choose…</option>{f.options.map(o => <option key={o}>{o}</option>)}</select>
  } else if (f.kind === 'yesno') {
    input = (
      <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <select className="inp" id={id} style={{ width: 120 }} value={value || ''} disabled={disabled} onChange={e => onChange(e.target.value)}>
          <option value="">Choose…</option><option value="yes">Yes</option><option value="no">No</option>
        </select>
        {value === 'yes' && f.detail && (
          <input className="inp" aria-label={f.label + ' details'} placeholder={f.detail} maxLength={200} disabled={disabled}
            value={vals[f.key + '_detail'] || ''} onChange={e => setVals(v => ({ ...v, [f.key + '_detail']: e.target.value }))} />
        )}
      </div>
    )
  } else if (f.kind === 'textarea') {
    input = <textarea className="inp" id={id} maxLength={2000} value={value || ''} disabled={disabled} onChange={e => onChange(e.target.value)} />
  } else if (f.sensitive) {
    const masked = typeof value === 'string' && value.startsWith('•')
    input = (
      <>
        <input className="inp mono" id={id} inputMode="numeric" autoComplete="off" placeholder="XXX-XX-XXXX" maxLength={11} disabled={disabled}
          value={value || ''} onFocus={e => masked && e.target.select()} onChange={e => onChange(e.target.value)} />
        {masked && <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>Saved securely. Type a new number to replace it.</div>}
      </>
    )
  } else {
    const type = { date: 'date', email: 'email', tel: 'tel', money: 'number' }[f.kind] || 'text'
    input = <input className="inp" id={id} type={type} {...(f.kind === 'money' ? { min: 0, step: '0.01', inputMode: 'decimal' } : { maxLength: 200 })}
      {...(f.kind === 'date' ? { max: new Date().toISOString().slice(0, 10) } : {})} value={value || ''} disabled={disabled} onChange={e => onChange(e.target.value)} />
  }
  return (
    <div className="field">
      {label}{input}{hint}
      {bad && <span className="err" role="alert">{error || 'Please answer this.'}</span>}
    </div>
  )
}

// "A few questions": the tax questionnaire. Saves a draft on its own a moment after each change, so the client can leave and come back.
export default function UploadQuestionnaire({ call, token, locked, onComplete, onData, title = 'A few questions', intro = 'These help your CPA prepare the return. Your answers are saved as you go and stored encrypted.', lockedLabel = 'Submitted', searchable = false }) {
  const [q, setQ] = useState(null)
  const [find, setFind] = useState('') // staff: jump straight to a question (Take details) instead of opening every section
  const [vals, setVals] = useState({})
  const [errors, setErrors] = useState({})
  const [open, setOpen] = useState('personal')
  const [state, setState] = useState('') // '', 'saving', 'saved', 'error'
  const [marked, setMarked] = useState(false)
  const [message, setMessage] = useState('')
  const dirty = useRef(false)
  const latest = useRef(vals)
  latest.current = vals

  useEffect(() => { call('GET', token, '/questionnaire').then(r => { setQ(r); setVals(r.answers); onData?.(r) }, e => setMessage(e.message)) }, [call, token])

  const save = useCallback(async () => {
    if (!dirty.current) return true
    dirty.current = false
    setState('saving')
    try {
      const r = await call('PUT', token, '/questionnaire', null, { answers: latest.current })
      setErrors({})
      setQ(r)
      onData?.(r)
      setState('saved')
      setMessage('')
      onComplete(r.complete)
      return true
    } catch (e) {
      dirty.current = true
      setState('error')
      setMessage(e.message)
      if (e.data?.errors) setErrors(e.data.errors)
      return false
    }
  }, [call, token, onComplete])

  useEffect(() => {
    if (!dirty.current || locked) return undefined
    const t = setTimeout(save, 1800)
    return () => clearTimeout(t)
  }, [vals, locked, save])

  if (!q) return message ? <span className="err" role="alert">{message}</span> : null
  const set = key => v => { dirty.current = true; setState(''); setVals(x => ({ ...x, [key]: v })) }
  const setAll = fn => { dirty.current = true; setState(''); setVals(fn) }
  const left = required(q.sections, vals).filter(f => empty(vals[f.key])).length
  const words = find.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const hit = (f, s) => { const text = `${f.label} ${f.help || ''} ${s.title}`.toLowerCase(); return words.every(w => text.includes(w)) }
  // Nothing visible matches, but a question that shows only after an earlier answer does (spouse → filing status Married): say which answer.
  const label = key => q.sections.flatMap(x => x.fields).find(f => f.key === key)?.label || key
  const unlock = item => item.show_if && (item.show_if.length === 3 ? `${label(item.show_if[0])} is not “${item.show_if[2]}”` : `${label(item.show_if[0])} is “${item.show_if[1]}”`)
  const shown = words.length ? q.sections.filter(s => applies(s, vals)).some(s => s.fields.some(f => applies(f, vals) && hit(f, s))) : true
  const hidden = shown ? [] : [...new Set(q.sections.flatMap(s => s.fields.filter(f => hit(f, s)).map(f => unlock(!applies(s, vals) ? s : f)).filter(Boolean)))]

  return (
    <section style={{ marginTop: 22 }}>
      <div className="row sb" style={{ alignItems: 'baseline' }}>
        <h2 style={{ fontSize: 17, margin: 0 }}>{title}</h2>
        {locked ? <Pill tone="green">{lockedLabel}</Pill> : left ? <Pill tone="amber">{left} required left</Pill> : <Pill tone="green" dot>All answered</Pill>}
      </div>
      <p className="muted" style={{ fontSize: 13, margin: '4px 0 10px' }}>{intro}</p>
      {searchable && <div className="search-in" style={{ marginBottom: 10 }}><Icon name="search" />
        <input placeholder="Search a question, e.g. spouse, W-2, address, dependents" value={find} onChange={e => setFind(e.target.value)} aria-label="Search the questions" /></div>}
      {searchable && !shown && <div className="muted" role="status" style={{ fontSize: 13, margin: '0 0 10px' }}>
        {hidden.length ? <>Questions about “{find.trim()}” appear once {hidden.slice(0, 3).join(' or ')}.</> : <>No question matches “{find.trim()}”. Try another word, e.g. address, W-2, bank, dependents.</>}
      </div>}
      {q.sections.filter(s => applies(s, vals)).filter(s => !find.trim() || s.fields.some(f => applies(f, vals) && hit(f, s))).map(s => {
        const isOpen = open === s.id || !!find.trim()
        const todo = s.fields.filter(f => f.required && applies(f, vals) && empty(vals[f.key])).length
        return (
          <div key={s.id} style={{ border: '1px solid var(--line)', borderRadius: 12, marginBottom: 8 }}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : s.id)}
              style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'none', border: 0, cursor: 'pointer', font: 'inherit', fontWeight: 600, color: 'inherit' }}>
              <span>{s.title}</span>
              <span className="muted" style={{ fontSize: 12.5, fontWeight: 500 }}>{todo ? `${todo} to answer` : 'Done'} <Icon name="down" style={{ width: 13, height: 13, transform: isOpen ? 'rotate(180deg)' : 'none' }} /></span>
            </button>
            {isOpen && (
              <div style={{ padding: '0 14px 12px' }}>
                {s.fields.filter(f => applies(f, vals) && (!find.trim() || hit(f, s))).map(f => (
                  <Field key={f.key} f={f} value={vals[f.key]} onChange={set(f.key)} error={errors[f.key]} vals={vals} setVals={setAll} disabled={locked} marked={marked} />
                ))}
              </div>
            )}
          </div>
        )
      })}
      <div className="row" style={{ gap: 10, alignItems: 'center', marginTop: 6 }}>
        {!locked && <button type="button" className="btn" onClick={async () => { setMarked(true); await save() }}>Save draft</button>}
        <span className="muted" style={{ fontSize: 12.5 }}>{state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : ''}</span>
      </div>
      {message && <span className="err" role="alert" style={{ display: 'block', marginTop: 8 }}>{message}</span>}
    </section>
  )
}

export { applies }
