import React, { useState, useEffect, useRef } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import DocumentUpload from './components/DocumentUpload';
import ChatInterface from './components/ChatInterface';
import DocumentsList from './components/DocumentsList';
import StatsDashboard from './components/StatsDashboard';
import ModelSelector from './components/ModelSelector';
import SettingsPanel from './components/SettingsPanel';
import './App.css';

function App() {
  const { loginWithRedirect, logout, isAuthenticated, user, isLoading, getAccessTokenSilently } = useAuth0();
  const [activeTab, setActiveTab] = useState('chat');
  const [backendHealth, setBackendHealth] = useState(null);
  const [stats, setStats] = useState({ documents: 0, chunks: 0, queries: 0 });
  const [settings, setSettings] = useState({
    aiEnabled: true,
    autoClear: false,
    notifications: true,
    theme: 'light'
  });

  const fetchBackendHealth = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/health');
      const data = await response.json();
      setBackendHealth(data);
    } catch (error) {
      console.error('Health check failed:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const token = await getAccessTokenSilently();
      const response = await fetch('http://localhost:3001/api/documents', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setStats(prev => ({
          ...prev,
          documents: data.count,
          chunks: data.chunks || 0
        }));
      }
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  const incrementQueryCount = () => {
    setStats(prev => ({ ...prev, queries: prev.queries + 1 }));
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchBackendHealth();
      fetchStats();
      const interval = setInterval(fetchBackendHealth, 30000); // Update every 30s
      return () => clearInterval(interval);
    }
  }, [isAuthenticated]);

  if (isLoading) {
    return (
      <div className="loading-screen">
        <div className="logo">
          <span className="logo-icon">🤖</span>
          <h1>Secure Document Q&A</h1>
        </div>
        <div className="spinner"></div>
        <p>Loading your secure workspace...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="App">
        <header>
          <div className="header-content">
            <div className="logo">
              <span className="logo-icon">🤖</span>
              <h1>Secure Document Q&A</h1>
            </div>
            <button className="auth-button" onClick={() => loginWithRedirect()}>
              Log In / Sign Up
            </button>
          </div>
        </header>

        <main>
          <div className="hero-section">
            <div className="hero-content">
              <h2>Ask Questions About Your Documents</h2>
              <p className="hero-subtitle">
                Upload documents, ask questions, and get AI-powered answers with enterprise-grade security.
              </p>
              
              <div className="hero-features">
                <div className="feature">
                  <span className="feature-icon">🔒</span>
                  <h3>Secure Authentication</h3>
                  <p>Protected by Auth0 with enterprise-grade security</p>
                </div>
                <div className="feature">
                  <span className="feature-icon">🤖</span>
                  <h3>Local AI Processing</h3>
                  <p>Your data never leaves your machine with Ollama</p>
                </div>
                <div className="feature">
                  <span className="feature-icon">📁</span>
                  <h3>Multiple Formats</h3>
                  <p>Supports PDF, Word, Text, Markdown, and HTML</p>
                </div>
              </div>

              <button 
                className="cta-button"
                onClick={() => loginWithRedirect()}
              >
                <span>Get Started Free</span>
                <span className="arrow">→</span>
              </button>
            </div>

            <div className="hero-preview">
              <div className="preview-card">
                <div className="preview-header">
                  <div className="preview-avatar">👤</div>
                  <div>
                    <div className="preview-name">User</div>
                    <div className="preview-time">Just now</div>
                  </div>
                </div>
                <div className="preview-message">
                  What are the key points in my document?
                </div>
                <div className="preview-header assistant">
                  <div className="preview-avatar">🤖</div>
                  <div>
                    <div className="preview-name">Assistant</div>
                    <div className="preview-time">Just now</div>
                  </div>
                </div>
                <div className="preview-message assistant">
                  Based on your document, the key points are...
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="App">
      <header>
        <div className="header-content">
          <div className="logo">
            <span className="logo-icon">🤖</span>
            <h1>Document Q&A</h1>
            {backendHealth && (
              <div className="status-badge">
                <span className={`status-dot ${backendHealth.ollama === 'connected' ? 'connected' : 'disconnected'}`}></span>
                {backendHealth.ollama === 'connected' ? 'AI Ready' : 'AI Offline'}
              </div>
            )}
          </div>
          
          <div className="user-info">
            <div className="user-details">
              <div className="user-name">{user.name || user.email}</div>
              <div className="user-email">{user.email}</div>
            </div>
            <div className="user-avatar">
              {user.name ? user.name.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase()}
            </div>
            <button 
              className="auth-button"
              onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}
            >
              Log Out
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Navigation Tabs */}
        <div className="tabs-container">
          <div className="tabs">
            <button 
              className={`tab ${activeTab === 'chat' ? 'active' : ''}`}
              onClick={() => setActiveTab('chat')}
            >
              <span className="tab-icon">💬</span>
              Chat
            </button>
            <button 
              className={`tab ${activeTab === 'documents' ? 'active' : ''}`}
              onClick={() => setActiveTab('documents')}
            >
              <span className="tab-icon">📁</span>
              Documents
            </button>
            <button 
              className={`tab ${activeTab === 'stats' ? 'active' : ''}`}
              onClick={() => setActiveTab('stats')}
            >
              <span className="tab-icon">📊</span>
              Analytics
            </button>
            <button 
              className={`tab ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <span className="tab-icon">⚙️</span>
              Settings
            </button>
          </div>
        </div>

        {/* Stats Dashboard (always visible) */}
        <StatsDashboard stats={stats} health={backendHealth} />

        {/* Main Content based on Active Tab */}
        <div className="tab-content">
          {activeTab === 'chat' && (
            <div className="dashboard">
              <div className="left-panel">
                <DocumentUpload onUploadSuccess={fetchStats} />
                <ModelSelector />
              </div>
              <div className="right-panel">
                <ChatInterface 
                  onQuery={incrementQueryCount}
                  aiEnabled={settings.aiEnabled}
                />
              </div>
            </div>
          )}

          {activeTab === 'documents' && (
            <DocumentsList 
              onUpdate={fetchStats}
              onClear={() => setStats(prev => ({ ...prev, documents: 0, chunks: 0 }))}
            />
          )}

          {activeTab === 'stats' && (
            <div className="analytics-dashboard">
              <div className="card">
                <div className="card-header">
                  <span className="card-icon">📈</span>
                  <h2>Usage Analytics</h2>
                </div>
                <div className="analytics-grid">
                  <div className="metric">
                    <div className="metric-value">{stats.documents}</div>
                    <div className="metric-label">Documents</div>
                  </div>
                  <div className="metric">
                    <div className="metric-value">{stats.chunks}</div>
                    <div className="metric-label">Text Chunks</div>
                  </div>
                  <div className="metric">
                    <div className="metric-value">{stats.queries}</div>
                    <div className="metric-label">Queries</div>
                  </div>
                  <div className="metric">
                    <div className="metric-value">
                      {backendHealth?.ollama === 'connected' ? 'Online' : 'Offline'}
                    </div>
                    <div className="metric-label">AI Status</div>
                  </div>
                </div>
              </div>
              
              <div className="card">
                <div className="card-header">
                  <span className="card-icon">🤖</span>
                  <h2>AI Models</h2>
                </div>
                <div className="models-list">
                  {backendHealth?.models?.map((model, index) => (
                    <div key={index} className="model-item">
                      <span className="model-name">{model}</span>
                      <span className="badge badge-success">Available</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <SettingsPanel 
              settings={settings}
              onSettingsChange={setSettings}
            />
          )}
        </div>
      </main>

      <footer>
        <div className="footer-content">
          <p>© 2024 Secure Document Q&A • Powered by Auth0 & Ollama</p>
          <div className="footer-links">
            <a href="#" onClick={(e) => { e.preventDefault(); fetchBackendHealth(); }}>
              Refresh Status
            </a>
            <a href="#" onClick={(e) => { e.preventDefault(); window.open('https://ollama.ai', '_blank'); }}>
              Ollama Docs
            </a>
            <a href="#" onClick={(e) => { e.preventDefault(); window.open('https://auth0.com', '_blank'); }}>
              Auth0 Docs
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;