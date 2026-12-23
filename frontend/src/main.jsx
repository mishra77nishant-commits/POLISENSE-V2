import React, { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("Vikasit Kanpur UI caught an error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0B2447", color: "#FFFFFF", padding: "20px", textAlign: "center", fontFamily: "sans-serif" }}>
          <h2 style={{ fontSize: "24px", fontWeight: "bold", marginBottom: "10px" }}>Vikasit Kanpur Platform</h2>
          <p style={{ color: "rgba(255,255,255,0.7)", maxWidth: "500px", marginBottom: "20px" }}>
            An unexpected error occurred while loading the application interface.
          </p>
          <button
            onClick={() => { window.localStorage.clear(); window.location.reload(); }}
            style={{ padding: "10px 20px", borderRadius: "8px", background: "#FF9933", color: "#0B2447", border: "none", fontWeight: "bold", cursor: "pointer" }}
          >
            Reload Platform
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </StrictMode>,
)
