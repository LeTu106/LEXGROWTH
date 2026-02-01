class AIService {
    constructor() { this.apiKey = null; this.db = null; }

    async init(dbService) {
        this.db = dbService;
        this.apiKey = await dbService.getSetting('gemini_api_key');
    }

    async summarize(text) {
        if (!this.apiKey) throw new Error('Chưa cấu hình API Key');
        if (!text || text.length < 50) throw new Error('Nội dung quá ngắn');
        const prompt = `Tóm tắt nội dung sau bằng tiếng Việt, ngắn gọn, rõ ràng (3-5 điểm chính):\n\n${text.substring(0, 5000)}`;
        return this._call(prompt);
    }

    async extractTags(text) {
        if (!this.apiKey) throw new Error('Chưa cấu hình API Key');
        const prompt = `Trích xuất 5-8 từ khóa chính từ văn bản sau. Chỉ trả về các từ khóa, phân cách bằng dấu phẩy, không giải thích:\n\n${(text || '').substring(0, 3000)}`;
        const result = await this._call(prompt);
        return result.split(/[,\n]/).map(t => t.trim()).filter(t => t.length > 1 && t.length < 30).slice(0, 8);
    }

    async findRelated(doc, allDocs) {
        const otherDocs = allDocs.filter(d => d.id !== doc.id);
        if (otherDocs.length === 0) return [];
        const docTitle = (doc.title || doc.fileName || '').toLowerCase();
        const docText = (doc.fullText || '').toLowerCase().substring(0, 500);
        const scored = otherDocs.map(d => {
            const title = (d.title || d.fileName || '').toLowerCase();
            const text = (d.fullText || '').toLowerCase().substring(0, 500);
            let score = 0;
            docTitle.split(/\s+/).filter(w => w.length > 3).forEach(w => { if (title.includes(w) || text.includes(w)) score += 10; });
            return {...d, score};
        });
        return scored.filter(d => d.score > 20).sort((a,b) => b.score - a.score).slice(0, 5);
    }

    async askAboutDocument(question, context) {
        if (!this.apiKey) throw new Error('Chưa cấu hình API Key');
        const prompt = `Dựa vào nội dung tài liệu sau, hãy trả lời câu hỏi của người dùng bằng tiếng Việt:\n\n[NỘI DUNG TÀI LIỆU]\n${context}\n\n[CÂU HỎI]\n${question}\n\n[TRẢ LỜI]`;
        return this._call(prompt);
    }

    async autoCategory(text, categories) {
        if (!this.apiKey) throw new Error('Chưa cấu hình API Key');
        const catList = categories.map(c => c.name).join(', ');
        const prompt = `Dựa vào nội dung văn bản sau, hãy xác định danh mục phù hợp nhất trong danh sách: ${catList}. Chỉ trả về TÊN DANH MỤC, không giải thích:\n\n${(text || '').substring(0, 2000)}`;
        return (await this._call(prompt)).trim();
    }

    async translate(text, targetLang = 'en') {
        if (!this.apiKey) throw new Error('Chưa cấu hình API Key');
        const lang = targetLang === 'en' ? 'English' : 'Vietnamese';
        const prompt = `Translate the following text to ${lang}. Only provide the translation, no explanation:\n\n${(text || '').substring(0, 4000)}`;
        return this._call(prompt);
    }

    async legalAssistant(question, chunks) {
        if (!this.apiKey) throw new Error('Chưa cấu hình API Key');
        const context = chunks.map(c => c.content).join('\n\n').substring(0, 6000);
        const prompt = `Bạn là trợ lý pháp lý chuyên nghiệp. Dựa vào các tài liệu trong thư viện sau:\n\n${context}\n\nHãy trả lời câu hỏi của người dùng bằng tiếng Việt, chính xác và chuyên nghiệp:\n\n${question}`;
        return this._call(prompt);
    }

    async _call(prompt) {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${this.apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        if (!res.ok) {
            const error = await res.json().catch(() => ({}));
            throw new Error(error.error?.message || 'API Error: ' + res.status);
        }
        const data = await res.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text || 'Không có phản hồi';
    }
}

const aiService = new AIService();
