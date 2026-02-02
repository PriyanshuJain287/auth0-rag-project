import React from 'react';

const StatsDashboard = ({ stats, health }) => {
  return (
    <div className="stats-grid">
      <div className="stat-card">
        <div className="stat-value">{stats.documents}</div>
        <div className="stat-label">Documents</div>
      </div>
      <div className="stat-card">
        <div className="stat-value">{stats.chunks}</div>
        <div className="stat-label">Text Chunks</div>
      </div>
      <div className="stat-card">
        <div className="stat-value">{stats.queries}</div>
        <div className="stat-label">Queries</div>
      </div>
      <div className="stat-card">
        <div className="stat-value">
          <span className={`status-indicator ${health?.ollama === 'connected' ? 'online' : 'offline'}`}></span>
          {health?.ollama === 'connected' ? 'AI Ready' : 'AI Offline'}
        </div>
        <div className="stat-label">AI Status</div>
      </div>
    </div>
  );
};

export default StatsDashboard;