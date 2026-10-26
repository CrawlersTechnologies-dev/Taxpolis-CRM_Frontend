import { AGENTS, DAY, HOUR } from './people'

// Sample support tickets, WhatsApp chats, articles, templates, client threads and team chats.
// Built on the shared cases and leads so names and numbers line up across screens.

const MIN = 60000
export const SLA_HOURS = { Urgent: 4, High: 8, Normal: 24 }
export const slaLeft = t => t.created + SLA_HOURS[t.priority] * HOUR - Date.now()

export const TPL_CH = { email: ['Email', 'mail', 'blue'], whatsapp: ['WhatsApp', 'wa', 'green'], sms: ['SMS', 'sms', 'amber'] }
export const TPL_CAT = ['Introduction', 'Follow-up', 'Documents', 'Invoice & payment', 'E-signature', 'Reminder', 'Support']
export const TPL_TEAMS = [['caller', 'Agents'], ['support', 'Support'], ['process', 'Process'], ['billing', 'Billing']]

// Everyone who can use Team chat (CPAs and Compliance don't).
export const CHAT_STAFF = [
  { id: 'o1', name: 'Upaad', role: 'Owner' }, ...AGENTS.map(a => ({ id: a.id, name: a.name, role: 'Calling agent' })),
  { id: 'p1', name: 'Nandini P.', role: 'Document process' }, { id: 'b1', name: 'Kiran B.', role: 'Billing' }, { id: 's1', name: 'Farah S.', role: 'Support' },
]
export const chatName = id => CHAT_STAFF.find(u => u.id === id)?.name || 'Someone'
export const chatRole = id => CHAT_STAFF.find(u => u.id === id)?.role || ''

export function buildSupport(cases, leads) {
  const now = Date.now()
  const c = i => cases[i % cases.length]
  const tk = (n, i, subject, channel, category, priority, ageH, o = {}) => ({
    id: 'TK-' + (1001 + n), subject, client: c(i).clientName, clientId: c(i).id, channel, category, priority, created: now - ageH * HOUR,
    firstResp: o.closed || o.resp ? now - ageH * HOUR + (o.resp || 20) * MIN : null, owner: o.owner || 's1', status: o.closed ? 'closed' : 'open',
    csat: o.closed ? o.csat : null, raisedBy: o.by || { k: 'client', l: 'Client · ' + channel },
    msgs: [{ from: 'client', text: o.body || subject, t: now - ageH * HOUR }, ...(o.reply ? [{ from: 'agent', by: o.owner || 's1', text: o.reply, t: now - ageH * HOUR + 30 * MIN }] : [])],
  })
  const tickets = [
    tk(0, 0, 'Where is my refund?', 'WhatsApp', 'Refund status', 'High', 6, { body: 'Hi, I filed 3 weeks ago. Any update on my federal refund?', resp: 15 }),
    tk(1, 3, 'IRS notice CP2000 received', 'Email', 'IRS notice', 'Urgent', 2, { body: 'I got a letter from the IRS about unreported income. What should I do?' }),
    tk(2, 4, 'Cannot upload W-2', 'Portal', 'Document issue', 'Normal', 20, { body: 'The upload button keeps spinning for my W-2 PDF.', resp: 45, reply: 'Please try a smaller file or send it on WhatsApp and we will attach it.' }),
    tk(3, 7, 'Invoice amount question', 'Call', 'Billing', 'Normal', 30, { by: { k: 'billing', l: 'Billing team' }, body: 'Client asked why the FBAR fee is added to the invoice.', owner: 'b1', resp: 60 }),
    tk(4, 5, 'Need copy of filed return', 'Email', 'Other', 'Normal', 70, { closed: true, csat: 5, body: 'Please send me a copy of my filed 2025 return.', reply: 'Done. The copy is in your portal under Documents.' }),
    tk(5, 8, 'State refund delay', 'WhatsApp', 'Refund status', 'Normal', 100, { closed: true, csat: 4, body: 'My state refund has not arrived.', reply: 'The state shows it as processed. Expect it within 5 working days.' }),
    tk(6, 9, 'Change bank account for refund', 'Portal', 'Billing', 'High', 5, { by: { k: 'agent', l: 'Agent · ' + AGENTS[0].name }, body: 'Client wants to change the refund account before filing.' }),
    tk(7, 10, 'Update mailing address', 'Email', 'Other', 'Normal', 12, { body: 'I moved last month. Please update my address for the IRS.', resp: 90 }),
    tk(8, 4, 'Form 8879 not received', 'Email', 'Document issue', 'High', 7, { by: { k: 'cpa', l: 'CPA · Meera Rao' }, body: 'Client says the signature email never arrived.' }),
    tk(9, 2, 'FBAR question', 'Call', 'Other', 'Normal', 150, { closed: true, csat: 5, body: 'Do I need to report my NRE account?', reply: 'Yes. We have added FBAR to your return.' }),
  ]

  const chat = (i, minutesAgo, ...lines) => ({
    key: c(i).id, name: c(i).clientName, optIn: true, unread: 0,
    msgs: lines.map(([from, text], n) => ({ from, text, t: now - (minutesAgo - n * 7) * MIN, by: from === 'agent' ? 's1' : null })),
  })
  const chats = [
    { ...chat(0, 90, ['client', 'Hi, when will my return be filed?'], ['agent', 'Hi! Your CPA is preparing it now. We will update you today.'], ['client', 'Thank you!']), unread: 1 },
    chat(3, 300, ['client', 'Can I pay the invoice from my India bank account?'], ['agent', 'Yes, bank transfer and Wise both work. The link is in your portal.']),
    { ...chat(4, 40, ['client', 'I did not get the signature email.'], ['agent', 'Checking now. I will resend it.']), unread: 2 },
    chat(7, 1500, ['client', 'Sent the 1099 on email.'], ['agent', 'Received, thank you.']),
    { key: 'prospect-1', name: 'Rahul Verma (new)', optIn: false, unread: 0, msgs: [{ from: 'client', text: 'Do you file for F1 students?', t: now - 3 * DAY, by: null }] },
  ]

  const kb = [
    { t: 'Where is my refund?', body: 'Federal refunds usually arrive 2–3 weeks after the IRS accepts your return. Check status on the IRS "Where’s My Refund?" page with your SSN, filing status and exact refund amount.', lang: 'EN, HI', u: 41 },
    { t: 'How to e-sign Form 8879', body: 'Open the email from Taxpolis titled "Sign your return", press Review and sign, check the details, and type your full name. It takes about two minutes.', lang: 'EN, HI', u: 33 },
    { t: 'What is FBAR?', body: 'If your total foreign account balance went over $10,000 at any time in the year, you must file FinCEN 114 (FBAR). This includes NRE and NRO accounts in India.', lang: 'EN, HI', u: 27 },
    { t: 'Documents needed for H1B filing', body: 'W-2, passport and visa (I-797), prior-year return, 1099-INT/DIV if any, and India bank balances if you hold accounts there.', lang: 'EN', u: 24 },
    { t: 'Payment options from India', body: 'You can pay by bank transfer, Wise, Razorpay or Zelle. Share the transfer reference with your agent so Billing can confirm it quickly.', lang: 'EN, HI', u: 19 },
    { t: 'What is FATCA 8938?', body: 'Form 8938 reports specified foreign financial assets above set limits. We check this for every client with foreign accounts.', lang: 'EN', u: 11 },
    { t: 'How long does filing take?', body: 'Once documents are approved and the invoice is paid, most returns are filed within 3 working days.', lang: 'EN, HI', u: 16 },
    { t: 'Amending a return', body: 'If you need to correct a filed return, we prepare Form 1040-X. Send the original return and any IRS letter, and a CPA will quote the amendment.', lang: 'EN', u: 7 },
  ]

  const mk = (n, name, channel, cat, teams, body, subject = '', o = {}) => ({
    id: 'TPL-' + n, name, channel, cat, teams, subject, body, status: o.status || 'active', approval: channel === 'whatsapp' ? (o.approval || 'approved') : null,
    uses: o.uses || 0, updated: now - (o.age || 5) * DAY,
  })
  const templates = [
    mk(1, 'First contact', 'whatsapp', 'Introduction', ['caller', 'support'], 'Hi {{first_name}}, this is {{sender_name}} from {{company}}. We file US tax returns for H1B, green card and NRI clients, including FBAR and India income. Is now a good time for a quick call?', '', { uses: 42, age: 20 }),
    mk(2, 'Missed call follow-up', 'sms', 'Follow-up', ['caller'], 'Hi {{first_name}}, {{sender_name}} from {{company}} tried calling about your {{tax_year}} US tax return. Reply with a good time to call back.', '', { uses: 18, age: 14 }),
    mk(3, 'Upload your documents', 'email', 'Documents', ['caller', 'support', 'process'], 'Hi {{first_name}},\n\nThanks for choosing {{company}} for your {{tax_year}} US tax return. Please upload your documents using your secure link:\n{{doc_link}}\n\nIt takes about 5 minutes. Your agent {{agent_name}} is here if you have questions.\n\nTeam {{company}}', 'Upload your tax documents', { uses: 35, age: 12 }),
    mk(4, 'Document link (WhatsApp)', 'whatsapp', 'Documents', ['caller', 'support'], 'Hi {{first_name}}, here is your secure link to upload your tax documents: {{doc_link}} · Please avoid sending your SSN on WhatsApp.', '', { uses: 27, age: 10 }),
    mk(5, 'Documents need correction', 'email', 'Documents', ['process', 'caller'], 'Hi {{first_name}},\n\nWe reviewed your documents and a few need to be uploaded again. Please use the same link:\n{{doc_link}}\n\nThank you,\n{{sender_name}}, {{company}}', 'Some documents need to be uploaded again', { uses: 9, age: 9 }),
    mk(6, 'Invoice ready', 'email', 'Invoice & payment', ['billing'], 'Hi {{first_name}},\n\nYour invoice for the {{tax_year}} tax return is ready. Amount due: {{invoice_amount}}.\nYou can pay securely from your client portal.\n\n{{sender_name}}, Billing · {{company}}', 'Your Taxpolis invoice is ready', { uses: 21, age: 8 }),
    mk(7, 'Payment reminder', 'whatsapp', 'Invoice & payment', ['billing'], 'Hi {{first_name}}, a reminder that your invoice of {{invoice_amount}} is pending. Pay from your client portal so the CPA can start your return.', '', { uses: 6, age: 4, approval: 'pending' }),
    mk(8, 'Sign your return', 'sms', 'E-signature', ['support'], 'Hi {{first_name}}, your {{tax_year}} return is ready to sign. Check your email from {{company}} and sign Form 8879 today.', '', { uses: 11, age: 3 }),
    mk(9, 'Holiday hours', 'email', 'Support', ['support'], 'Hi {{first_name}},\n\nOur office is closed for the holiday. We reply to all messages the next working day.\n\n{{company}} Support', 'Holiday hours', { status: 'draft', age: 2 }),
  ]
  const integrations = {
    email: { on: true, name: 'Gmail / SMTP', acct: 'support@taxpolis.com' },
    whatsapp: { on: true, name: 'WhatsApp Business API', acct: '+1 (469) 555-0100' },
    sms: { on: false, name: 'SMS gateway (Twilio)', acct: '' },
  }

  // Client threads: messages by lead id (calls come from the lead's own call history).
  const threads = {}
  leads.slice(0, 12).forEach((l, i) => {
    const first = l.name.split(' ')[0]
    const m = (ch, dir, body, minAgo, extra = {}) => ({ kind: 'msg', ch, dir, body, t: now - minAgo * MIN, by: dir === 'out' ? l.owner : null, seen: true, ...extra })
    threads[l.id] = [
      m('WhatsApp', 'out', `Hi ${first}, this is ${AGENTS.find(a => a.id === l.owner).name} from Taxpolis. We file US tax returns for NRIs. Is now a good time for a quick call?`, 3 * 24 * 60 - i * 30, { tpl: 'First contact' }),
      m('WhatsApp', 'in', i % 2 ? 'Yes, call me after 6 PM please.' : 'Can you send details on the pricing?', 3 * 24 * 60 - i * 30 - 50),
      ...(i % 3 === 0 ? [m('Email', 'out', `Hi ${first},\n\nThanks for choosing Taxpolis. Please upload your documents using your secure link.\n\nTeam Taxpolis`, 2 * 24 * 60, { subject: 'Upload your tax documents', tpl: 'Upload your documents' })] : []),
      ...(i % 4 === 1 ? [m('SMS', 'out', `Hi ${first}, we tried calling about your 2025 US tax return. Reply with a good time to call back.`, 20 * 60, { tpl: 'Missed call follow-up' })] : []),
      ...(i % 5 === 0 ? [m('WhatsApp', 'in', 'Thanks, I will upload tonight.', 90, { seen: false })] : []),
    ]
  })

  // A few messages that break the rules, so the Compliance screens have something to catch.
  const risky = (idx, ch, body, minAgo, subject = '') => threads[leads[idx].id].push({ kind: 'msg', ch, dir: 'out', subject, body, t: now - minAgo * MIN, by: leads[idx].owner, seen: true })
  risky(3, 'WhatsApp', 'Don’t worry, we guarantee a bigger refund than anyone else. Send me your SSN here and I will start today.', 5 * 60)
  risky(6, 'SMS', 'Last chance, act now! Pay me directly on PayPal and I will waive the fee.', 30 * 60)
  risky(9, 'Email', 'We offer free filing for first-time clients, no fee at all.', 2 * 24 * 60, 'Your offer')
  risky(1, 'WhatsApp', 'Why are you so useless at sending documents? Do it today.', 50)

  // Team chat: channels, messages and when each person last read each channel.
  const ids = CHAT_STAFF.map(u => u.id)
  const channels = [
    { id: 'ch1', type: 'group', name: 'All staff', members: ids, by: 'o1', created: now - 30 * DAY },
    { id: 'ch2', type: 'group', name: 'Agents', members: ['o1', ...AGENTS.map(a => a.id)], by: 'o1', created: now - 30 * DAY },
    { id: 'ch3', type: 'group', name: 'Agents + Process', members: ['o1', ...AGENTS.map(a => a.id), 'p1'], by: 'p1', created: now - 20 * DAY },
    { id: 'ch4', type: 'group', name: 'Billing + Support', members: ['o1', 'b1', 's1'], by: 'b1', created: now - 15 * DAY },
    { id: 'ch5', type: 'dm', name: '', members: ['a1', 'p1'], by: 'a1', created: now - 10 * DAY },
    { id: 'ch6', type: 'dm', name: '', members: ['o1', 'a1'], by: 'o1', created: now - 10 * DAY },
    { id: 'ch7', type: 'dm', name: '', members: ['b1', 's1'], by: 'b1', created: now - 5 * DAY },
  ]
  const msg = (chId, n, by, text, minAgo) => ({ id: `${chId}-${n}`, t: now - minAgo * MIN, by, text })
  const msgs = {
    ch1: [msg('ch1', 0, 'o1', 'Morning team. Target this week: 40 document links shared and every invoice older than 7 days followed up.', 26 * 60), msg('ch1', 1, 's1', 'E-sign volume is up. If a client asks about Form 8879, send them to Support.', 4 * 60)],
    ch2: [msg('ch2', 0, 'a2', `${c(2).clientName} asked for a callback tomorrow 10 AM CT. Logged it.`, 6 * 60), msg('ch2', 1, 'a1', `@Rahul M. nice. I have ${c(6).clientName} interested, sending the link after the call tonight.`, 150), msg('ch2', 2, 'o1', 'Good. Keep calls inside 8 AM–9 PM local time for each client.', 120)],
    ch3: [msg('ch3', 0, 'p1', `Returned ${c(8).id} (${c(8).clientName}): W-2 is blurry. Agent please ask for a clear copy.`, 20 * 60), msg('ch3', 1, 'a2', 'On it, calling now.', 19 * 60)],
    ch4: [msg('ch4', 0, 'b1', `${c(7).clientName} (${c(7).id}) says they will pay by Friday. If they contact Support, please remind them.`, 2 * 24 * 60), msg('ch4', 1, 's1', `${c(4).clientName} still has not signed. Sent an SMS today.`, 5 * 60)],
    ch5: [msg('ch5', 0, 'a1', `Hi Nandini, ${leads[6].name} (${leads[6].id}) will share the W-2 on WhatsApp.`, 100), msg('ch5', 1, 'p1', 'Sure. Please also attach the passport page with the visa stamp.', 95)],
    ch6: [msg('ch6', 0, 'o1', 'Great week on calls. Can you help Vikram with the callback list today?', 8 * 60), msg('ch6', 1, 'a1', 'Yes, will do.', 8 * 60 - 10)],
    ch7: [msg('ch7', 0, 's1', 'Does the last client need anything else after payment?', 3 * 60), msg('ch7', 1, 'b1', 'No, payment confirmed. CPA assigned.', 3 * 60 - 12)],
  }
  const read = {}
  ids.forEach(u => { read[u] = {}; channels.forEach(ch => { if (ch.members.includes(u)) read[u][ch.id] = now - 5 * 60 * MIN }) })
  read.a1.ch2 = now - 7 * 60 * MIN // so there is something unread for the first agent

  return { tickets, chats, kb, templates, integrations, threads, tchat: { channels, msgs, read } }
}
