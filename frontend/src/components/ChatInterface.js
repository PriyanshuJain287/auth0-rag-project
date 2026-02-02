import React, { useState, useRef, useEffect } from 'react';
import { useAuth0 } from '@auth0/auth0-react';

const ChatInterface = () => {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sources, setSources] = useState([]);
  const { getAccessTokenSilently } = useAuth0();
  
  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!question.trim() || loading) return;
    
    const userQuestion = question.trim();
    setQuestion('');
    
    // Add user message to chat
    const userMessage = { 
      role: 'user', 
      content: userQuestion,
      timestamp: new Date().toISOString() 
    };
    setMessages(prev => [...prev, userMessage]);
    setLoading(true);
    setSources([]);

    try {
      const token = await getAccessTokenSilently();
      
      // Prepare conversation history (last 5 messages)
      const recentHistory = messages.slice(-5).map(msg => ({
        role: msg.role,
        content: msg.content
      }));
      
      const response = await fetch('/api/query', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          question: userQuestion,
          history: recentHistory
        })
      });
      
      const data = await response.json();
      
      if (response.ok && data.success) {
        // Add assistant response to chat
        const assistantMessage = { 
          role: 'assistant', 
          content: data.answer,
          timestamp: new Date().toISOString(),
          isError: data.isError
        };
        setMessages(prev => [...prev, assistantMessage]);
        setSources(data.sources || []);
      } else {
        throw new Error(data.error || 'Failed to get response');
      }
    } catch (error) {
      console.error('Query error:', error);
      const errorMessage = { 
        role: 'assistant', 
        content: `Sorry, I encountered an error: ${error.message}. Please try again.`,
        timestamp: new Date().toISOString(),
        isError: true
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setSources([]);
  };

  return (
    <div className="chat-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3>💬 Ask Questions About Your Documents</h3>
        {messages.length > 0 && (
          <button 
            onClick={clearChat}
            style={{ padding: '0.25rem 0.75rem', fontSize: '0.9rem' }}
          >
            Clear Chat
          </button>
        )}
      </div>
      
      <div className="chat-history">
        {messages.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>
            <p>💡 Upload documents first, then ask questions about them!</p>
            <p>Examples:</p>
            <ul style={{ textAlign: 'left', display: 'inline-block', marginTop: '0.5rem' }}>
              <li>"What are the main points in my document?"</li>
              <li>"Summarize the key findings"</li>
              <li>"Find information about [topic]"</li>
            </ul>
          </div>
        ) : (
          messages.map((msg, index) => (
            <div 
              key={index} 
              className={`message ${msg.role}`}
              style={{ 
                background: msg.isError ? '#ffebee' : msg.role === 'user' ? '#e3f2fd' : '#f5f5f5',
                color: msg.isError ? '#d32f2f' : 'inherit'
              }}
            >
              <div style={{ fontWeight: 'bold', marginBottom: '0.25rem' }}>
                {msg.role === 'user' ? 'You' : 'Assistant'}
                <span style={{ fontSize: '0.8rem', color: '#666', marginLeft: '1rem' }}>
                  {new Date(msg.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
            </div>
          ))
        )}
        {loading && (
          <div className="message assistant">
            <div className="loading">
              <span>Thinking</span>
              <span className="dot-animation">...</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>
      
      <form onSubmit={handleSubmit} className="chat-input">
        <input
          ref={inputRef}
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Ask a question about your uploaded documents..."
          disabled={loading}
          style={{ flex: 1 }}
        />
        <button type="submit" disabled={!question.trim() || loading}>
          {loading ? '...' : 'Ask'}
        </button>
      </form>
      
      {sources.length > 0 && (
        <div className="sources">
          <h4>📚 Sources ({sources.length}):</h4>
          {sources.map((source, index) => (
            <div key={index} className="source-item">
              <div style={{ fontSize: '0.8rem', color: '#666', marginBottom: '0.25rem' }}>
                <strong>Document:</strong> {source.document}
                {source.via && ` • Via: ${source.via}`}
              </div>
              <div style={{ 
                background: '#f8f9fa', 
                padding: '0.5rem', 
                borderRadius: '4px',
                fontSize: '0.9rem',
                fontFamily: 'monospace',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word'
              }}>
                {source.preview.replace(/[^\x20-\x7E\n\r\t]/g, ' ')} {/* Clean display */}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ChatInterface;