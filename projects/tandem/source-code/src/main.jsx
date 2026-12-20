import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null } }
  static getDerivedStateFromError(e) { return { error: e } }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: '24px', fontFamily: 'monospace', color: '#AA0808', backgroundColor: '#FFEAF4', margin: '20px', borderRadius: '8px', border: '1px solid #FFC1DF' }}>
          <strong>Runtime Error:</strong>
          <pre style={{ marginTop: '8px', whiteSpace: 'pre-wrap', fontSize: '13px' }}>{this.state.error?.message}\n\n{this.state.error?.stack}</pre>
        </div>
      )
    }
    return this.props.children
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
)
