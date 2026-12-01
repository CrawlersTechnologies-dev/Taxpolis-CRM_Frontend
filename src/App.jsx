import { Suspense, lazy, useEffect, useState } from 'react'
import { apiGet } from './api'
import { clearToken, getToken } from './authToken'
import AuthLayout from './AuthLayout.jsx'
import SignIn from './SignIn.jsx'
import UploadPage, { uploadToken } from './UploadPage.jsx'
const Shell = lazy(() => import('./Shell.jsx')) // not needed on the sign-in page
import { Toasts } from './ui'

export default function App() {
  // A client's secure upload link opens its own page: no staff or portal sign-in.
  if (uploadToken()) return <><UploadPage /><Toasts /></>
  return <><Main /><Toasts /></>
}

function Main() {
  const [token, setTokenState] = useState(getToken)
  const [me, setMe] = useState(null)
  const [meError, setMeError] = useState(null)

  // The token changes on sign-in, sign-out and expiry (authToken.js tells us).
  useEffect(() => {
    const onAuth = () => setTokenState(getToken())
    window.addEventListener('tx:auth', onAuth)
    return () => window.removeEventListener('tx:auth', onAuth)
  }, [])

  // Ask Django who this is (role and sidebar) for each new token.
  useEffect(() => {
    setMe(null)
    setMeError(null)
    if (!token) return
    apiGet('/api/me').then(setMe, setMeError)
  }, [token])

  const signOut = () => {
    clearToken()
    window.google?.accounts?.id?.disableAutoSelect()
  }

  if (!token) return <SignIn />
  if (meError) return <AccessProblem error={meError} onSignOut={signOut} />
  if (!me) return <Splash />
  return <Suspense fallback={<div className="view" aria-busy="true"><div className="skel" style={{ height: 24, width: '40%', margin: 24 }} /></div>}><Shell me={me} onSignOut={signOut} /></Suspense>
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
