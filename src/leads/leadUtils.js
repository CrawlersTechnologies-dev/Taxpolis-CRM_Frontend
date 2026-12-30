// Lead statuses with the prototype's pill colours (LEAD_ST).
export const STATUS_TONE = {
  new: 'blue', no_answer: '', callback: 'amber', interested: 'green', not_interested: 'red',
  wrong: '', dnc: 'red', client: 'violet',
}

// The Filters panel's status choices (the prototype's LEAD_STS).
// "Awaiting documents" joins when cases arrive (Phase D).
export const FILTER_STATUSES = [
  ['new', 'New', 'blue'], ['no_answer', 'No answer', ''], ['callback', 'Call back', 'amber'],
  ['interested', 'Interested', 'green'], ['lost', 'Lost', 'red'],
]

export const ADDED = { today: 'Last 24 hours', 7: 'Last 7 days', 30: 'Last 30 days' }

export const emptyFilters = () => ({ st: [], agent: '', source: '', fileno: '', visa: '', state: '', added: '', stale: false })

export const filterCount = f => (f.st.length ? 1 : 0) + ['agent', 'source', 'fileno', 'visa', 'state', 'added', 'stale'].filter(k => f[k]).length

// Filters as API parameters for /api/leads.
export const filterParams = (f, q) => ({
  q, status: f.st.join(','), agent: f.agent, source: f.source, fileno: f.fileno, visa: f.visa, state: f.state,
  added: f.added, stale: f.stale,
})

// The removable tags under the filter bar (the prototype's fxTags()).
export function filterTags(f, meta) {
  const tags = []
  if (f.st.length) tags.push(['st', 'Status: ' + FILTER_STATUSES.filter(s => f.st.includes(s[0])).map(s => s[1]).join(', ')])
  if (f.agent) tags.push(['agent', 'Agent: ' + (f.agent === 'none' ? 'Unassigned' : meta.agents.find(a => String(a.id) === f.agent)?.name)])
  if (f.source) tags.push(['source', 'Source: ' + (meta.sources.find(s => s.prefix === f.source)?.name || f.source)])
  if (f.fileno) tags.push(['fileno', f.fileno === 'with' ? 'Has a file number' : 'No file number'])
  if (f.visa) tags.push(['visa', 'Visa: ' + f.visa])
  if (f.state) tags.push(['state', 'State: ' + f.state])
  if (f.added) tags.push(['added', 'Added: ' + ADDED[f.added]])
  if (f.stale) tags.push(['stale', 'Untouched 24h'])
  return tags
}

// Each state's main time zone, for "call back" times in the lead's own local time.
const ZONES = {
  'America/New_York': ['Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Indiana', 'Maine',
    'Maryland', 'Massachusetts', 'Michigan', 'New Hampshire', 'New Jersey', 'New York', 'North Carolina', 'Ohio',
    'Pennsylvania', 'Rhode Island', 'South Carolina', 'Vermont', 'Virginia', 'West Virginia', 'Kentucky'],
  'America/Chicago': ['Alabama', 'Arkansas', 'Illinois', 'Iowa', 'Kansas', 'Louisiana', 'Minnesota', 'Mississippi',
    'Missouri', 'Nebraska', 'North Dakota', 'Oklahoma', 'South Dakota', 'Tennessee', 'Texas', 'Wisconsin'],
  'America/Denver': ['Colorado', 'Idaho', 'Montana', 'New Mexico', 'Utah', 'Wyoming'],
  'America/Phoenix': ['Arizona'],
  'America/Los_Angeles': ['California', 'Nevada', 'Oregon', 'Washington'],
  'America/Anchorage': ['Alaska'],
  'Pacific/Honolulu': ['Hawaii'],
}
export const zoneOf = state => Object.keys(ZONES).find(z => ZONES[z].includes(state)) || 'America/New_York'

// The wall-clock date and time in a time zone, as numbers.
function partsIn(tz, t) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(new Date(t)).filter(p => p.type !== 'literal').map(p => [p.type, +p.value]))
}

// A moment (ms since 1970) for "dayOffset days from today at h:m" in a time zone.
export function zonedAt(tz, dayOffset, h, m) {
  const today = partsIn(tz, Date.now())
  const guess = Date.UTC(today.year, today.month - 1, today.day + dayOffset, h, m)
  // How far the zone's clock is from UTC at that moment, then correct for it.
  const there = partsIn(tz, guess)
  const offset = Date.UTC(there.year, there.month - 1, there.day, there.hour, there.minute) - guess
  return guess - offset
}

export const fmtIn = (t, tz) => new Date(t).toLocaleString('en-US', {
  timeZone: tz, weekday: 'short', hour: 'numeric', minute: '2-digit',
})
