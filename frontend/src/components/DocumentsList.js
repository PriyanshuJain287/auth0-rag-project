import React, { useState, useEffect } from 'react';
import { useAuth0 } from '@auth0/auth0-react';

const DocumentsList = ({ onUpdate, onClear }) => {
  const { getAccessTokenSilently } = useAuth0();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDoc, setSelectedDoc] = useState(null);

  const fetchDocuments = async () => {
    try {
      const token = await getAccessTokenSilently();
      const response = await fetch('http://localhost:3001/api/documents', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setDocuments(data.documents || []);
      }
    } catch (error) {
      console.error('Failed to fetch documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const clearDocuments = async () => {
    if (!window.confirm('Are you sure you want to clear all documents?')) return;
    
    try {
      const token = await getAccessTokenSilently();
      const response = await fetch('http://localhost:3001/api/documents', {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setDocuments([]);
        if (onClear) onClear();
        if (onUpdate) onUpdate();
        alert('All documents cleared successfully!');
      }
    } catch (error) {
      console.error('Failed to clear documents:', error);
      alert('Failed to clear documents');
    }
  };

  const exportDocuments = async () => {
    try {
      const token = await getAccessTokenSilently();
      const response = await fetch('http://localhost:3001/api/export', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `documents-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed');
    }
  };

  const searchInDocuments = async () => {
    if (!searchTerm.trim()) {
      alert('Please enter a search term');
      return;
    }

    try {
      const token = await getAccessTokenSilently();
      const response = await fetch('http://localhost:3001/api/search', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ query: searchTerm })
      });
      const data = await response.json();
      if (data.success) {
        alert(`Found ${data.count} results for "${searchTerm}"`);
      }
    } catch (error) {
      console.error('Search failed:', error);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  if (loading) {
    return (
      <div className="card">
        <div className="card-header">
          <span className="card-icon">📁</span>
          <h2>Your Documents</h2>
        </div>
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading documents...</p>
        </div>
      </div>
    );
  }

  const filteredDocs = documents.filter(doc =>
    doc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    doc.text.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="documents-container">
      <div className="card">
        <div className="card-header">
          <span className="card-icon">📁</span>
          <h2>Document Management</h2>
          <div className="document-actions">
            <button className="btn btn-primary" onClick={fetchDocuments}>
              Refresh
            </button>
            <button className="btn btn-secondary" onClick={exportDocuments}>
              Export
            </button>
            <button className="btn btn-danger" onClick={clearDocuments}>
              Clear All
            </button>
          </div>
        </div>

        <div className="search-box">
          <input
            type="text"
            placeholder="Search in documents..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
          <button className="btn btn-primary" onClick={searchInDocuments}>
            Search
          </button>
        </div>

        <div className="documents-stats">
          <div className="stat">
            <span className="stat-value">{documents.length}</span>
            <span className="stat-label">Total Documents</span>
          </div>
          <div className="stat">
            <span className="stat-value">
              {documents.reduce((sum, doc) => sum + (doc.chunks || 0), 0)}
            </span>
            <span className="stat-label">Text Chunks</span>
          </div>
        </div>

        {filteredDocs.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">📄</span>
            <h3>No documents found</h3>
            <p>Upload your first document to get started!</p>
            {searchTerm && <p>No documents match your search.</p>}
          </div>
        ) : (
          <div className="documents-grid">
            {filteredDocs.map((doc, index) => (
              <div 
                key={index} 
                className={`document-card ${selectedDoc?.id === doc.id ? 'selected' : ''}`}
                onClick={() => setSelectedDoc(doc)}
              >
                <div className="document-card-header">
                  <span className="document-icon">
                    {doc.name.endsWith('.pdf') ? '📕' : 
                     doc.name.endsWith('.doc') || doc.name.endsWith('.docx') ? '📘' : '📄'}
                  </span>
                  <div className="document-title">
                    <h4>{doc.name}</h4>
                    <div className="document-meta">
                      <span className="badge badge-primary">{doc.chunks || 0} chunks</span>
                      <span className="document-date">
                        {new Date(doc.uploadedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="document-preview">
                  {doc.text.substring(0, 150)}...
                </div>
                {doc.type && (
                  <div className="document-type">
                    Type: <span className="badge">{doc.type.split('/')[1] || doc.type}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {selectedDoc && (
          <div className="document-detail-modal">
            <div className="modal-content">
              <div className="modal-header">
                <h3>{selectedDoc.name}</h3>
                <button className="close-btn" onClick={() => setSelectedDoc(null)}>×</button>
              </div>
              <div className="modal-body">
                <div className="detail-section">
                  <h4>Document Details</h4>
                  <div className="details-grid">
                    <div className="detail-item">
                      <span className="detail-label">Uploaded:</span>
                      <span className="detail-value">
                        {new Date(selectedDoc.uploadedAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">Chunks:</span>
                      <span className="detail-value">{selectedDoc.chunks || 0}</span>
                    </div>
                    {selectedDoc.type && (
                      <div className="detail-item">
                        <span className="detail-label">Type:</span>
                        <span className="detail-value">{selectedDoc.type}</span>
                      </div>
                    )}
                    {selectedDoc.size && (
                      <div className="detail-item">
                        <span className="detail-label">Size:</span>
                        <span className="detail-value">
                          {Math.round(selectedDoc.size / 1024)} KB
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="detail-section">
                  <h4>Content Preview</h4>
                  <div className="content-preview">
                    {selectedDoc.text}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DocumentsList;