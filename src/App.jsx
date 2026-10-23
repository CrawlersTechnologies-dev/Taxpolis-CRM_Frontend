import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { apiGet } from './api'
import AuthLayout from './AuthLayout.jsx'
import SignIn from './SignIn.jsx'
import Shell from './Shell.jsx'
import TwoFactor from './TwoFactor.jsx'
import { Toasts } from './ui'

export default function App() {
  return <><Main /><Toasts /></>
}

function Main() {
  // undefined = still checking, null = signed out
  const [session, setSession] = useState(undefined)
  const [me, setMe] = useState(null)
  const [meError, setMeError] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  // Ask Django who this is (role, sidebar, two-factor state) for each new
  // token: a new sign-in, or the upgrade after the authenticator code.
  const userId = session?.user?.id
  const token = session?.access_token
  useEffect(() => {
    setMe(null)
  }, [userId])
  useEffect(() => {
    setMeError(null)
    if (!token) return
    apiGet('/api/me').then(setMe, setMeError)
  }, [token])

  const signOut = () => supabase.auth.signOut()

  if (session === undefined) return <Splash />
  if (!session) return <SignIn />
  if (meError) return <AccessProblem error={meError} onSignOut={signOut} />
  if (!me) return <Splash />
  if (me.two_factor_required) return <TwoFactor me={me} onSignOut={signOut} />
  return <Shell me={me} onSignOut={signOut} />
}

function Splash() {
  return <div className="splash" aria-busy="true"><span className="logo">T</span></div>
}

function AccessProblem({ error, onSignOut }) {
  return (
    <AuthLayout>
      <h1>Can’t open the CRM</h1>
      <p className="lede">{error.message}</p>
      <button className="btn pri au-btn" onClick={onSignOut}>Sign out</button>
    </AuthLayout>
  )
}
