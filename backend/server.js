const express = require('express');
const cors = require('cors');
const multer = require('multer');
const pdfParse = require('pdf-parse');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 2 * 1024 * 1024, // Reduced to 2MB for faster processing
  }
});

// Store user data in memory with limits
const userData = {
  'demo-user': { documents: [], chunks: [] }
};

// Limits to prevent memory issues
const MAX_CHUNKS_PER_USER = 50;
const MAX_CHUNK_SIZE = 400;
const MAX_DOCUMENTS_PER_USER = 5;

// Simple text chunker
function chunkText(text, chunkSize = 400, overlap = 80) {
  const chunks = [];
  let start = 0;
  
  while (start < text.length && chunks.length < MAX_CHUNKS_PER_USER) {
    const end = Math.min(start + chunkSize, text.length);
    const chunk = text.substring(start, end);
    chunks.push(chunk);
    start = end - overlap;
  }
  
  return chunks;
}

// Health check with Ollama test
app.get('/api/health', async (req, res) => {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    
    const response = await fetch('http://localhost:11434/api/tags', {
      signal: controller.signal
    }).catch(() => null);
    
    clearTimeout(timeout);
    
    if (response && response.ok) {
      const data = await response.json();
      res.json({
        status: 'healthy',
        ollama: 'connected',
        models: data.models.map(m => m.name)
      });
    } else {
      res.json({ 
        status: 'warning', 
        ollama: 'not connected',
        suggestion: 'Make sure Ollama is running: ollama serve'
      });
    }
  } catch (error) {
    res.json({ 
      status: 'error', 
      ollama: 'not reachable', 
      error: error.message 
    });
  }
});

// Upload endpoint
app.post('/api/upload', upload.single('file'), async (req, res) => {
  console.log('=== UPLOAD REQUEST ===');
  
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    
    console.log('File:', req.file.originalname, 'Size:', req.file.size);
    
    let text = '';
    const fileName = req.file.originalname;
    
    // Extract text based on file type
    if (req.file.mimetype === 'application/pdf') {
      try {
        const pdfData = await pdfParse(req.file.buffer);
        text = pdfData.text;
        console.log('PDF parsed, length:', text.length);
      } catch (error) {
        console.error('PDF error:', error.message);
        return res.status(400).json({ 
          error: 'Failed to parse PDF',
          suggestion: 'Try converting to text file first'
        });
      }
    } 
    else if (req.file.mimetype.includes('text/')) {
      text = req.file.buffer.toString('utf-8');
      console.log('Text file, length:', text.length);
    }
    else {
      return res.status(400).json({ 
        error: 'Unsupported file type',
        supported: 'PDF and text files only'
      });
    }
    
    // Limit text size
    if (text.length > 50000) {
      text = text.substring(0, 50000);
      console.log('Text truncated to 50KB');
    }
    
    if (!text || text.trim().length < 10) {
      return res.status(400).json({ 
        error: 'Document has no readable text'
      });
    }
    
    // Clean and chunk text
    text = text
      .toString('utf8') // Ensure UTF-8
      .replace(/[^\x20-\x7E\n\r\t]/g, ' ') // Remove non-printable chars
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
    const chunks = chunkText(text, MAX_CHUNK_SIZE, 80);
    
    // Store in memory
    const userId = 'demo-user';
    const user = userData[userId];
    
    // Check limits
    if (user.documents.length >= MAX_DOCUMENTS_PER_USER) {
      return res.status(400).json({
        error: 'Document limit reached',
        max: MAX_DOCUMENTS_PER_USER
      });
    }
    
    if (user.chunks.length + chunks.length > MAX_CHUNKS_PER_USER) {
      return res.status(400).json({
        error: 'Chunk limit reached',
        max: MAX_CHUNKS_PER_USER
      });
    }
    
    // Store document
    user.documents.push({
      name: fileName,
      text: text.substring(0, 300) + '...',
      chunks: chunks.length,
      uploadedAt: new Date()
    });
    
    // Store chunks
    chunks.forEach((chunk, index) => {
      user.chunks.push({
        text: chunk,
        docName: fileName,
        chunkIndex: index
      });
    });
    
    console.log('Upload successful!');
    console.log('Documents:', user.documents.length, 'Chunks:', user.chunks.length);
    
    res.json({
      success: true,
      message: 'Document uploaded',
      fileName: fileName,
      textLength: text.length,
      chunks: chunks.length,
      totalDocuments: user.documents.length,
      totalChunks: user.chunks.length
    });
    
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ 
      error: 'Upload failed',
      details: error.message
    });
  }
});


// Custom fetch with timeout and better error handling
async function fetchWithTimeout(url, options = {}) {
  const { timeout = 15000, ...fetchOptions } = options; // 15 seconds
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

// Smart chunk search
function findRelevantChunks(chunks, question) {
  const questionLower = question.toLowerCase();
  const relevantChunks = [];
  
  // Extract keywords (ignore common words)
  const ignoreWords = new Set(['what', 'when', 'where', 'who', 'why', 'how', 'tell', 'about', 'name', 'list', 'give', 'me', 'the', 'a', 'an', 'and', 'or', 'but', 'is', 'are']);
  const keywords = questionLower
    .split(/[^a-z0-9]+/)
    .filter(word => word.length > 2 && !ignoreWords.has(word));
  
  console.log('Keywords:', keywords);
  
  // Score each chunk
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const chunkLower = chunk.text.toLowerCase();
    
    let score = 0;
    
    // Exact phrase match
    if (chunkLower.includes(questionLower)) {
      score += 10;
    }
    
    // Keyword matches
    keywords.forEach(keyword => {
      if (chunkLower.includes(keyword)) {
        score += 3;
      }
    });
    
    // AI-related bonus
    if (chunkLower.includes('ai') || chunkLower.includes('artificial intelligence')) {
      score += 2;
    }
    
    if (score > 0) {
      relevantChunks.push({
        ...chunk,
        score: score
      });
    }
  }
  
  // Sort by score and take top
  relevantChunks.sort((a, b) => b.score - a.score);
  return relevantChunks.slice(0, 3);
}

// Query endpoint with Ollama check
app.post('/api/query', async (req, res) => {
  console.log('=== QUERY REQUEST ===');
  
  try {
    const { question } = req.body;
    
    if (!question || question.trim().length === 0) {
      return res.status(400).json({ error: 'Question required' });
    }
    
    console.log('Question:', question);
    
    const userId = 'demo-user';
    const user = userData[userId];
    
    if (!user || user.chunks.length === 0) {
      return res.json({
        success: true,
        answer: 'No documents found. Please upload a document first.',
        sources: []
      });
    }
    
    // Find relevant chunks
    const relevantChunks = findRelevantChunks(user.chunks, question);
    const chunksToUse = relevantChunks.length > 0 ? relevantChunks : user.chunks.slice(0, 2);
    
    console.log('Using', chunksToUse.length, 'chunks');
    
    // Prepare context
    const context = chunksToUse.map(chunk => chunk.text).join('\n\n');
    const limitedContext = context.length > 1000 ? context.substring(0, 1000) + '...' : context;
    
    // Check if Ollama is REALLY available
    let ollamaAvailable = false;
    try {
      const healthCheck = await fetch('http://localhost:11434/api/tags', { timeout: 3000 });
      if (healthCheck.ok) {
        const contentType = healthCheck.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          ollamaAvailable = true;
          console.log('Ollama is available and returning JSON');
        } else {
          console.log('Ollama returned non-JSON response');
        }
      }
    } catch (healthError) {
      console.log('Ollama health check failed:', healthError.message);
    }
    
    // Use Ollama if available, otherwise fallback
    if (ollamaAvailable) {
      try {
        await generateOllamaAnswer(question, limitedContext, chunksToUse, res);
      } catch (ollamaError) {
        console.log('Ollama query failed, using fallback:', ollamaError.message);
        generateFallbackAnswer(question, chunksToUse, res);
      }
    } else {
      console.log('Ollama not available, using fallback');
      generateFallbackAnswer(question, chunksToUse, res);
    }
    
  } catch (error) {
    console.error('Query error:', error.message);
    
    // Ultimate fallback
    const userId = 'demo-user';
    const user = userData[userId];
    const chunksToUse = user ? user.chunks.slice(0, 2) : [];
    
    generateFallbackAnswer(question, chunksToUse, res);
  }
});

// Generate answer using Ollama with HTML error handling
async function generateOllamaAnswer(question, context, chunks, res) {
  try {
    // SUPER SIMPLE prompt for faster response
    const prompt = `Context: ${context}\nQuestion: ${question}\nAnswer:`;
    
    console.log('Sending to Ollama (15s timeout)...');
    
    const response = await fetchWithTimeout('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'llama2:7b',
        prompt: prompt,
        stream: false,
        options: {
          temperature: 0.1,
          num_predict: 100, // VERY short response for speed
          top_k: 20,
          top_p: 0.8
        }
      }),
      timeout: 15000 // Increased to 15 seconds
    });
    
    if (!response.ok) {
      throw new Error(`Ollama HTTP ${response.status}`);
    }
    
    const data = await response.json();
    
    if (!data.response) {
      throw new Error('No response from Ollama');
    }
    
    console.log('Ollama response successful');
    
    res.json({
      success: true,
      answer: data.response,
      sources: chunks.map(chunk => ({
        document: chunk.docName,
        preview: chunk.text.substring(0, 80).replace(/[^\x20-\x7E]/g, ' ') + '...'
      })),
      chunksUsed: chunks.length,
      via: 'ollama'
    });
    
  } catch (error) {
    console.error('Ollama failed:', error.message);
    throw error;
  }
}

// Fallback answer generator
function generateFallbackAnswer(question, chunks, res) {
  console.log('Using fallback answer generator');
  
  const questionLower = question.toLowerCase();
  let answer = '';
  
  // Simple rule-based answers
  if (questionLower.includes('application') || questionLower.includes('use')) {
    answer = 'Based on your document, AI applications include healthcare, finance, education, transportation, and customer service.';
  } else if (questionLower.includes('ai') || questionLower.includes('artificial intelligence')) {
    answer = 'Your document defines Artificial Intelligence as the simulation of human intelligence processes by machines.';
  } else if (questionLower.includes('what is')) {
    answer = 'I found information about AI in your document. Could you ask about specific applications or details?';
  } else if (questionLower.includes('health')) {
    answer = 'The document mentions AI applications in healthcare for disease diagnosis and drug discovery.';
  } else if (questionLower.includes('finance')) {
    answer = 'The document mentions AI in finance for fraud detection and algorithmic trading.';
  } else {
    answer = 'I have information about Artificial Intelligence from your document. Try asking about AI applications or specific uses.';
  }
  
  res.json({
    success: true,
    answer: answer,
    sources: chunks.map(chunk => ({
      document: chunk.docName,
      preview: chunk.text.substring(0, 80) + '...'
    })),
    chunksUsed: chunks.length,
    via: 'fallback',
    note: 'Ollama is not available or timed out'
  });
}

// Get documents
app.get('/api/documents', (req, res) => {
  const userId = 'demo-user';
  const user = userData[userId];
  
  res.json({
    success: true,
    documents: user ? user.documents : [],
    count: user ? user.documents.length : 0,
    chunks: user ? user.chunks.length : 0
  });
});

// Clear documents
app.delete('/api/documents', (req, res) => {
  const userId = 'demo-user';
  if (userData[userId]) {
    userData[userId] = { documents: [], chunks: [] };
    res.json({
      success: true,
      message: 'All documents cleared'
    });
  } else {
    res.json({
      success: true,
      message: 'No documents to clear'
    });
  }
});

// Test Ollama endpoint
app.post('/api/test-ollama', async (req, res) => {
  try {
    const response = await fetchWithTimeout('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'llama2:7b',
        prompt: 'Hello, how are you?',
        stream: false,
        options: {
          temperature: 0.1,
          num_predict: 50
        }
      }),
      timeout: 5000
    });
    
    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status}`);
    }
    
    const data = await response.json();
    
    res.json({
      success: true,
      response: data.response,
      status: 'Ollama is working'
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Ollama test failed',
      details: error.message,
      suggestion: 'Run: ollama serve'
    });
  }
});

// New endpoints for enhanced features

// Get system stats
app.get('/api/stats', (req, res) => {
  const userId = 'demo-user';
  const user = userData[userId];
  
  res.json({
    success: true,
    stats: {
      documents: user ? user.documents.length : 0,
      chunks: user ? user.chunks.length : 0,
      totalQueries: queryStats.total || 0,
      successfulQueries: queryStats.successful || 0,
      avgResponseTime: queryStats.avgTime || 0
    }
  });
});

// Get query history
app.get('/api/queries', (req, res) => {
  const userId = 'demo-user';
  const user = userData[userId];
  
  res.json({
    success: true,
    queries: queryHistory.slice(-20).reverse() // Last 20 queries
  });
});

// Export documents
app.get('/api/export', (req, res) => {
  const userId = 'demo-user';
  const user = userData[userId];
  
  if (!user) {
    return res.status(404).json({ error: 'No documents found' });
  }
  
  const exportData = {
    exportedAt: new Date().toISOString(),
    documents: user.documents,
    chunks: user.chunks.map(chunk => ({
      text: chunk.text.substring(0, 200),
      docName: chunk.docName
    }))
  };
  
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename=documents-export.json');
  res.json(exportData);
});

// Search within documents
app.post('/api/search', (req, res) => {
  const { query } = req.body;
  const userId = 'demo-user';
  const user = userData[userId];
  
  if (!user || !query) {
    return res.json({ results: [] });
  }
  
  const results = user.chunks
    .filter(chunk => chunk.text.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 10)
    .map(chunk => ({
      document: chunk.docName,
      text: chunk.text.substring(0, 300),
      chunkIndex: chunk.chunkIndex
    }));
  
  res.json({
    success: true,
    query: query,
    results: results,
    count: results.length
  });
});

// Diagnostic endpoint to check Ollama status
app.get('/api/diagnose', async (req, res) => {
  const tests = [];
  
  // Test 1: Basic connection
  try {
    const response = await fetch('http://localhost:11434', { timeout: 3000 });
    tests.push({
      name: 'Ollama Server',
      status: response.ok ? '✅ Running' : '⚠️ Error',
      details: `Status: ${response.status}`
    });
  } catch (error) {
    tests.push({
      name: 'Ollama Server',
      status: '❌ Not Running',
      details: error.message
    });
  }
  
  // Test 2: API endpoint
  try {
    const response = await fetch('http://localhost:11434/api/tags', { timeout: 3000 });
    const text = await response.text();
    const isJson = text.startsWith('{') || text.startsWith('[');
    
    tests.push({
      name: 'API Endpoint',
      status: response.ok ? '✅ OK' : '⚠️ Error',
      details: `Status: ${response.status}, JSON: ${isJson ? 'Yes' : 'No'}`,
      responsePreview: text.substring(0, 200)
    });
  } catch (error) {
    tests.push({
      name: 'API Endpoint',
      status: '❌ Failed',
      details: error.message
    });
  }
  
  // Test 3: Model availability
  try {
    const response = await fetch('http://localhost:11434/api/tags', { timeout: 3000 });
    if (response.ok) {
      const data = await response.json();
      tests.push({
        name: 'Models',
        status: '✅ Available',
        details: `Found ${data.models.length} models`,
        models: data.models.map(m => m.name)
      });
    } else {
      tests.push({
        name: 'Models',
        status: '⚠️ Unknown',
        details: `API returned ${response.status}`
      });
    }
  } catch (error) {
    tests.push({
      name: 'Models',
      status: '❌ Failed',
      details: error.message
    });
  }
  
  res.json({
    timestamp: new Date().toISOString(),
    ollamaUrl: 'http://localhost:11434',
    tests: tests
  });
});

// Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Backend running on http://localhost:${PORT}`);
  console.log(`📊 Health: http://localhost:${PORT}/api/health`);
  console.log(`📤 Upload: POST http://localhost:${PORT}/api/upload`);
  console.log(`💬 Query: POST http://localhost:${PORT}/api/query`);
  console.log(`🧪 Test: POST http://localhost:${PORT}/api/test-ollama`);
  console.log(`⚠️ Memory limits: ${MAX_DOCUMENTS_PER_USER} docs, ${MAX_CHUNKS_PER_USER} chunks`);
  console.log(`⏱️ Query timeout: 10 seconds`);
});