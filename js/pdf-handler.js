/**
 * PDF Handler - Extract text from PDF files
 * Uses PDF.js library
 * 3S LAW - Digital Library
 */

// PDF.js CDN
const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';

class PDFHandler {
    constructor() {
        this.pdfjsLib = null;
    }

    async init() {
        if (this.pdfjsLib) return;

        // Load PDF.js dynamically
        await this.loadScript(`${PDFJS_CDN}/pdf.min.js`);
        this.pdfjsLib = window.pdfjsLib;
        this.pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS_CDN}/pdf.worker.min.js`;
    }

    loadScript(src) {
        return new Promise((resolve, reject) => {
            if (document.querySelector(`script[src="${src}"]`)) {
                resolve();
                return;
            }
            const script = document.createElement('script');
            script.src = src;
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }

    async extractText(file, onProgress = () => {}) {
        await this.init();

        const arrayBuffer = await file.arrayBuffer();
        const pdf = await this.pdfjsLib.getDocument({ data: arrayBuffer }).promise;

        const numPages = pdf.numPages;
        const pages = [];
        let fullText = '';

        for (let i = 1; i <= numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            
            const pageText = textContent.items
                .map(item => item.str)
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim();

            pages.push({
                pageNumber: i,
                text: pageText
            });

            fullText += pageText + '\n\n';
            onProgress(Math.round((i / numPages) * 100));
        }

        // Get metadata
        const metadata = await pdf.getMetadata().catch(() => ({}));

        return {
            pages,
            fullText: fullText.trim(),
            pageCount: numPages,
            metadata: {
                title: metadata?.info?.Title || file.name.replace('.pdf', ''),
                author: metadata?.info?.Author || 'Unknown',
                subject: metadata?.info?.Subject || '',
                creator: metadata?.info?.Creator || ''
            }
        };
    }

    chunkText(text, chunkSize = 1000, overlap = 200) {
        const chunks = [];
        const sentences = text.split(/(?<=[.!?])\s+/);
        
        let currentChunk = '';
        let currentLength = 0;

        for (const sentence of sentences) {
            if (currentLength + sentence.length > chunkSize && currentChunk) {
                chunks.push(currentChunk.trim());
                
                const words = currentChunk.split(' ');
                const overlapWords = words.slice(-Math.floor(overlap / 5));
                currentChunk = overlapWords.join(' ') + ' ' + sentence;
                currentLength = currentChunk.length;
            } else {
                currentChunk += ' ' + sentence;
                currentLength += sentence.length;
            }
        }

        if (currentChunk.trim()) {
            chunks.push(currentChunk.trim());
        }

        return chunks;
    }

    async processAndSave(file, dbService, onProgress = () => {}, driveFileId = null) {
        // Extract text
        onProgress({ stage: 'extracting', progress: 0 });
        const extracted = await this.extractText(file, (p) => {
            onProgress({ stage: 'extracting', progress: p });
        });

        // Save document
        onProgress({ stage: 'saving', progress: 0 });
        const docData = {
            title: extracted.metadata.title,
            fileName: file.name,
            fileSize: file.size,
            pageCount: extracted.pageCount,
            author: extracted.metadata.author,
            fullText: extracted.fullText
        };
        
        // Add Drive file ID if uploaded to Drive
        if (driveFileId) {
            docData.driveFileId = driveFileId;
        }
        
        const docId = await dbService.addDocument(docData);

        // Chunk and save for AI
        onProgress({ stage: 'chunking', progress: 0 });
        const chunks = this.chunkText(extracted.fullText);
        
        for (let i = 0; i < chunks.length; i++) {
            await dbService.addChunk({
                documentId: docId,
                documentTitle: extracted.metadata.title,
                content: chunks[i],
                chunkIndex: i
            });
            onProgress({ stage: 'chunking', progress: Math.round(((i + 1) / chunks.length) * 100) });
        }

        // Mark as trained
        await dbService.updateDocument(docId, { trained: true });

        onProgress({ stage: 'complete', progress: 100 });

        return {
            documentId: docId,
            title: extracted.metadata.title,
            pageCount: extracted.pageCount,
            chunkCount: chunks.length
        };
    }
}

// Export singleton
const pdfHandler = new PDFHandler();
