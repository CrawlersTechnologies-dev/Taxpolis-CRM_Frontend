// Phone numbers as the team reads them: a 10-digit US number is shown as +1 (408) 555-0106. A hidden or masked number is shown as it came.
export const digits = v => (v || '').replace(/\D/g, '')
export const pretty = v => { const d = digits(v); return d.length === 10 ? `+1 (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : (v || '') }
export const telHref = v => { const d = digits(v); return d.length >= 10 ? 'tel:' + (d.length === 10 ? '+1' : '+') + d : null }
