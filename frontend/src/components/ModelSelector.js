import React, { useState, useEffect } from 'react';

const ModelSelector = () => {
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState('llama2:7b');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchModels();
  }, []);

  const fetchModels = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/health');
      const data = await response.json();
      if (data.models) {
        setModels(data.models);
      }
    } catch (error) {
      console.error('Failed to fetch models:', error);
    }
  };

  const handleModelChange = async (model) => {
    setLoading(true);
    setSelectedModel(model);
    // You would typically send this to backend
    setTimeout(() => setLoading(false), 500);
  };

  return (
    <div className="card">
      <div className="card-header">
        <span className="card-icon">🤖</span>
        <h2>AI Model</h2>
      </div>
      
      <div className="model-selector">
        <div className="selected-model">
          <span className="model-name">{selectedModel}</span>
          {loading && <span className="loading-dots">Updating<span>.</span><span>.</span><span>.</span></span>}
        </div>
        
        <div className="model-options">
          {models.map((model, index) => (
            <button
              key={index}
              className={`model-option ${selectedModel === model ? 'selected' : ''}`}
              onClick={() => handleModelChange(model)}
              disabled={loading}
            >
              {model}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ModelSelector;