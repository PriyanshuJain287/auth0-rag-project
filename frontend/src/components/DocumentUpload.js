import React, { useState } from 'react';
import { useAuth0 } from '@auth0/auth0-react';

const DocumentUpload = ({ onUploadSuccess }) => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const { getAccessTokenSilently } = useAuth0();

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      // Validate file size (10MB limit)
      if (selectedFile.size > 10 * 1024 * 1024) {
        setMessage({ type: 'error', text: 'File size must be less than 10MB' });
        setFile(null);
        return;
      }
      
      // Validate file type
      const allowedTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'text/plain',
        'text/markdown',
        'text/html'
      ];
      
      if (!allowedTypes.includes(selectedFile.type) && 
          !selectedFile.name.match(/\.(pdf|doc|docx|txt|md|html)$/i)) {
        setMessage({ type: 'error', text: 'Invalid file type. Only PDF, Word, and text files are allowed.' });
        setFile(null);
        return;
      }
      
      setFile(selectedFile);
      setMessage({ type: '', text: '' });
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setMessage({ type: 'error', text: 'Please select a file first' });
      return;
    }
    
    setUploading(true);
    setMessage({ type: '', text: '' });
    
    try {
      const token = await getAccessTokenSilently();
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      
      const data = await response.json();
      
      if (response.ok) {
        setMessage({ 
          type: 'success', 
          text: `✅ Document "${file.name}" uploaded successfully! Processed ${data.chunks} chunks.` 
        });
        setFile(null);
        document.querySelector('input[type="file"]').value = '';
        
        if (onUploadSuccess) {
          onUploadSuccess();
        }
      } else {
        setMessage({ 
          type: 'error', 
          text: data.details || 'Upload failed. Please try again.' 
        });
      }
    } catch (error) {
      console.error('Upload error:', error);
      setMessage({ 
        type: 'error', 
        text: 'Network error. Please check your connection and try again.' 
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-section">
      <h3>📄 Upload Documents</h3>
      <p>Supported formats: PDF, Word (.doc, .docx), Text (.txt), Markdown (.md), HTML</p>
      <p>Max file size: 10MB</p>
      
      <div style={{ margin: '1rem 0' }}>
        <input
          type="file"
          onChange={handleFileChange}
          accept=".pdf,.doc,.docx,.txt,.md,.html"
          className="file-input"
          disabled={uploading}
        />
      </div>
      
      {file && (
        <div style={{ margin: '1rem 0', padding: '0.5rem', background: '#f0f0f0', borderRadius: '5px' }}>
          <strong>Selected file:</strong> {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
        </div>
      )}
      
      <button 
        onClick={handleUpload} 
        disabled={!file || uploading}
        style={{ width: '100%' }}
      >
        {uploading ? '📤 Uploading...' : '📤 Upload Document'}
      </button>
      
      {message.text && (
        <div className={message.type === 'error' ? 'error' : 'success'}>
          {message.text}
        </div>
      )}
    </div>
  );
};

export default DocumentUpload;