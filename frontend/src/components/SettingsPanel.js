import React, { useState } from 'react';
import { useAuth0 } from '@auth0/auth0-react';

const SettingsPanel = ({ settings, onSettingsChange }) => {
  const { user, logout } = useAuth0();
  const [localSettings, setLocalSettings] = useState(settings);
  const [saving, setSaving] = useState(false);

  const handleSettingChange = (key, value) => {
    const newSettings = { ...localSettings, [key]: value };
    setLocalSettings(newSettings);
  };

  const saveSettings = () => {
    setSaving(true);
    // Simulate API call
    setTimeout(() => {
      if (onSettingsChange) {
        onSettingsChange(localSettings);
      }
      setSaving(false);
      alert('Settings saved successfully!');
    }, 500);
  };

  const resetSettings = () => {
    if (window.confirm('Reset all settings to defaults?')) {
      const defaults = {
        aiEnabled: true,
        autoClear: false,
        notifications: true,
        theme: 'light'
      };
      setLocalSettings(defaults);
      if (onSettingsChange) {
        onSettingsChange(defaults);
      }
    }
  };

  return (
    <div className="settings-container">
      <div className="card">
        <div className="card-header">
          <span className="card-icon">⚙️</span>
          <h2>Settings</h2>
        </div>

        <div className="settings-sections">
          {/* User Profile Section */}
          <div className="settings-section">
            <h3 className="section-title">
              <span className="section-icon">👤</span>
              User Profile
            </h3>
            <div className="user-profile">
              <div className="profile-avatar">
                {user.name ? user.name.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase()}
              </div>
              <div className="profile-info">
                <h4>{user.name || 'User'}</h4>
                <p>{user.email}</p>
                <p className="profile-meta">Logged in via Auth0</p>
              </div>
              <button 
                className="btn btn-outline"
                onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}
              >
                Log Out
              </button>
            </div>
          </div>

          {/* AI Settings */}
          <div className="settings-section">
            <h3 className="section-title">
              <span className="section-icon">🤖</span>
              AI Settings
            </h3>
            <div className="setting-item">
              <div className="setting-info">
                <h4>Enable AI Responses</h4>
                <p>Use Ollama for intelligent responses (fallback to rule-based if disabled)</p>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={localSettings.aiEnabled}
                  onChange={(e) => handleSettingChange('aiEnabled', e.target.checked)}
                />
                <span className="slider"></span>
              </label>
            </div>

            <div className="setting-item">
              <div className="setting-info">
                <h4>Response Length</h4>
                <p>Control how detailed AI responses should be</p>
              </div>
              <select 
                className="setting-select"
                value={localSettings.responseLength || 'medium'}
                onChange={(e) => handleSettingChange('responseLength', e.target.value)}
              >
                <option value="short">Short & Concise</option>
                <option value="medium">Medium (Recommended)</option>
                <option value="detailed">Detailed</option>
              </select>
            </div>
          </div>

          {/* Document Settings */}
          <div className="settings-section">
            <h3 className="section-title">
              <span className="section-icon">📄</span>
              Document Settings
            </h3>
            <div className="setting-item">
              <div className="setting-info">
                <h4>Auto-clear Documents</h4>
                <p>Automatically clear documents after each session</p>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={localSettings.autoClear}
                  onChange={(e) => handleSettingChange('autoClear', e.target.checked)}
                />
                <span className="slider"></span>
              </label>
            </div>

            <div className="setting-item">
              <div className="setting-info">
                <h4>Max File Size</h4>
                <p>Maximum file size for uploads (currently 5MB)</p>
              </div>
              <div className="setting-value">5 MB</div>
            </div>

            <div className="setting-item">
              <div className="setting-info">
                <h4>Supported Formats</h4>
                <p>File types you can upload</p>
              </div>
              <div className="setting-value">PDF, DOC, DOCX, TXT, MD, HTML</div>
            </div>
          </div>

          {/* Interface Settings */}
          <div className="settings-section">
            <h3 className="section-title">
              <span className="section-icon">🎨</span>
              Interface Settings
            </h3>
            <div className="setting-item">
              <div className="setting-info">
                <h4>Theme</h4>
                <p>Choose your preferred color theme</p>
              </div>
              <div className="theme-selector">
                {['light', 'dark', 'auto'].map(theme => (
                  <button
                    key={theme}
                    className={`theme-option ${localSettings.theme === theme ? 'active' : ''}`}
                    onClick={() => handleSettingChange('theme', theme)}
                  >
                    {theme.charAt(0).toUpperCase() + theme.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="setting-item">
              <div className="setting-info">
                <h4>Notifications</h4>
                <p>Show notifications for uploads and responses</p>
              </div>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={localSettings.notifications}
                  onChange={(e) => handleSettingChange('notifications', e.target.checked)}
                />
                <span className="slider"></span>
              </label>
            </div>
          </div>

          {/* System Information */}
          <div className="settings-section">
            <h3 className="section-title">
              <span className="section-icon">💻</span>
              System Information
            </h3>
            <div className="system-info-grid">
              <div className="info-item">
                <span className="info-label">Frontend Version</span>
                <span className="info-value">1.0.0</span>
              </div>
              <div className="info-item">
                <span className="info-label">Backend API</span>
                <span className="info-value">http://localhost:3001</span>
              </div>
              <div className="info-item">
                <span className="info-label">Ollama Status</span>
                <span className="info-value status-online">Connected</span>
              </div>
              <div className="info-item">
                <span className="info-label">Auth Provider</span>
                <span className="info-value">Auth0</span>
              </div>
            </div>
          </div>
        </div>

        <div className="settings-actions">
          <button 
            className="btn btn-outline" 
            onClick={resetSettings}
            disabled={saving}
          >
            Reset to Defaults
          </button>
          <button 
            className="btn btn-primary" 
            onClick={saveSettings}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPanel;