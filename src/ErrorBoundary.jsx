import { Component } from 'react'

// If one screen breaks (for example the server sends something the screen did not expect), only that screen shows this message.
// The sidebar and the rest of the app keep working, and moving to another screen clears it.
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) { return { error } }

  componentDidCatch(error, info) { console.error('Screen crashed:', error, info?.componentStack) }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="view">
        <div className="empty" role="alert" style={{ padding: 32, textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>This screen hit a problem</h2>
          <p className="muted">Nothing was lost. You can try again, or go to another screen from the menu.</p>
          <button className="btn pri" onClick={() => this.setState({ error: null })}>Try again</button>
          <details style={{ marginTop: 16, fontSize: 12 }}><summary>Details for support</summary><code>{String(this.state.error?.message || this.state.error)}</code></details>
        </div>
      </div>
    )
  }
}
