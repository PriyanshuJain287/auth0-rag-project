const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const cheerio = require('cheerio');

class FileProcessor {
  static async extractText(fileBuffer, mimeType, fileName) {
    try {
      let text = '';
      
      if (mimeType === 'application/pdf') {
        const pdfData = await pdfParse(fileBuffer);
        text = pdfData.text;
      }
      else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
               mimeType === 'application/msword') {
        const result = await mammoth.extractRawText({ buffer: fileBuffer });
        text = result.value;
      }
      else if (mimeType === 'text/plain' || 
               mimeType === 'text/markdown' || 
               fileName.endsWith('.txt') || 
               fileName.endsWith('.md')) {
        text = fileBuffer.toString('utf-8');
      }
      else if (mimeType === 'text/html' || fileName.endsWith('.html')) {
        const $ = cheerio.load(fileBuffer.toString('utf-8'));
        text = $('body').text();
      }
      else {
        throw new Error(`Unsupported file type: ${mimeType}`);
      }
      
      // Clean up text
      text = text.replace(/\s+/g, ' ').trim();
      
      if (!text || text.length < 10) {
        throw new Error('No readable text found in the document');
      }
      
      return text;
    } catch (error) {
      console.error('Error processing file:', error);
      throw new Error(`Failed to process file: ${error.message}`);
    }
  }
}

module.exports = FileProcessor;