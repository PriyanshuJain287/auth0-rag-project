const { RecursiveCharacterTextSplitter } = require('langchain/text_splitter');
const { MemoryVectorStore } = require('langchain/vectorstores/memory');
const { ChatOllama } = require('@langchain/community/chat_models/ollama');
const { OllamaEmbeddings } = require('@langchain/community/embeddings/ollama');
const { createStuffDocumentsChain } = require('langchain/chains/combine_documents');
const { createRetrievalChain } = require('langchain/chains/retrieval');
const { PromptTemplate } = require('@langchain/core/prompts');

class RAGService {
  constructor() {
    console.log('Initializing RAG Service with Ollama...');
    
    // Initialize embeddings
    this.embeddings = new OllamaEmbeddings({
      baseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
      model: process.env.EMBEDDING_MODEL || 'nomic-embed-text'
    });
    
    // Initialize chat model
    this.llm = new ChatOllama({
      baseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
      model: process.env.OLLAMA_MODEL || 'llama2:7b',
      temperature: 0.1,
      numCtx: 4096,
    });
    
    // Store user sessions with their vector stores
    this.userSessions = new Map();
    
    // Text splitter configuration
    this.textSplitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
      separators: ['\n\n', '\n', '.', '!', '?', ',', ' ', ''],
    });
    
    console.log('RAG Service initialized');
  }

  async initializeUserSession(userId) {
    if (!this.userSessions.has(userId)) {
      this.userSessions.set(userId, {
        vectorStore: null,
        documents: [],
        createdAt: new Date()
      });
      console.log(`Created new session for user: ${userId}`);
    }
    return this.userSessions.get(userId);
  }

  async processDocument(text, userId, documentName) {
    try {
      const userSession = await this.initializeUserSession(userId);
      
      // Split text into chunks
      console.log(`Splitting text for user ${userId}...`);
      const docs = await this.textSplitter.createDocuments(
        [text],
        [{ 
          userId, 
          documentName,
          timestamp: new Date().toISOString(),
          chunkIndex: 0
        }]
      );
      
      // Add metadata to each chunk
      docs.forEach((doc, index) => {
        doc.metadata.chunkIndex = index;
        doc.metadata.totalChunks = docs.length;
      });
      
      // Create or update vector store
      if (userSession.vectorStore === null) {
        console.log(`Creating new vector store for user ${userId}`);
        userSession.vectorStore = await MemoryVectorStore.fromDocuments(
          docs,
          this.embeddings
        );
      } else {
        console.log(`Adding ${docs.length} chunks to existing vector store for user ${userId}`);
        await userSession.vectorStore.addDocuments(docs);
      }
      
      // Store documents in session
      userSession.documents.push({
        name: documentName,
        chunks: docs.length,
        addedAt: new Date()
      });
      
      console.log(`Processed document for user ${userId}: ${documentName} (${docs.length} chunks)`);
      return {
        success: true,
        chunks: docs.length,
        documentName,
        totalDocuments: userSession.documents.length
      };
    } catch (error) {
      console.error('Error processing document:', error);
      throw new Error(`Failed to process document: ${error.message}`);
    }
  }

  async query(question, userId, conversationHistory = []) {
    try {
      const userSession = this.userSessions.get(userId);
      
      if (!userSession || !userSession.vectorStore) {
        return {
          answer: "No documents found. Please upload documents first.",
          sources: [],
          isError: true
        };
      }
      
      console.log(`Querying for user ${userId}: "${question}"`);
      
      // Create retriever
      const retriever = userSession.vectorStore.asRetriever({
        k: 5,
        searchType: "similarity",
      });
      
      // Create prompt with conversation history
      const historyText = conversationHistory.length > 0 
        ? `Previous conversation:\n${conversationHistory.map(msg => `${msg.role}: ${msg.content}`).join('\n')}\n\n`
        : '';
      
      const prompt = PromptTemplate.fromTemplate(`
        ${historyText}
        You are a helpful assistant answering questions based on the provided context.
        
        Context from uploaded documents:
        {context}
        
        User's question: {input}
        
        Instructions:
        1. Answer based ONLY on the context provided
        2. If the answer is not in the context, say "I don't have enough information to answer that question based on the uploaded documents."
        3. Be concise but thorough
        4. If referring to specific information, mention which document it might be from
        
        Answer:`);
      
      // Create document chain
      const documentChain = await createStuffDocumentsChain({
        llm: this.llm,
        prompt,
      });
      
      // Create retrieval chain
      const retrievalChain = await createRetrievalChain({
        combineDocsChain: documentChain,
        retriever,
      });
      
      // Execute query
      const result = await retrievalChain.invoke({
        input: question
      });
      
      // Get source documents
      const sourceDocs = result.context || [];
      const sources = sourceDocs.map(doc => ({
        content: doc.pageContent.substring(0, 200) + '...',
        metadata: doc.metadata
      }));
      
      return {
        answer: result.answer,
        sources: sources,
        isError: false
      };
      
    } catch (error) {
      console.error('Error in query:', error);
      return {
        answer: `I encountered an error: ${error.message}. Please try again.`,
        sources: [],
        isError: true
      };
    }
  }

  getUserDocuments(userId) {
    const userSession = this.userSessions.get(userId);
    return userSession ? userSession.documents : [];
  }

  clearUserDocuments(userId) {
    if (this.userSessions.has(userId)) {
      this.userSessions.delete(userId);
      return true;
    }
    return false;
  }
}

module.exports = new RAGService();