import './seeds.js'
import QuickLinks from '../admin/QuickLinks.jsx'
import Analytics from '../leads/Analytics.jsx'
import Dialer from '../leads/Dialer.jsx'
import Referrals from '../leads/Referrals.jsx'

// Screens that run on demo data (in the browser) until their backend is built.
// Each front-end phase adds its screens here, keyed by the screen id.
export const DEMO = {
  qlinks: QuickLinks,
  dialer: Dialer,
  analytics: Analytics,
  agrefs: Referrals,
}
