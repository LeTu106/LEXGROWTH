const DB_NAME = 'DigitalLibrary3S';
const DB_VERSION = 7;

class DatabaseService {
    constructor() { this.db = null; }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => { this.db = request.result; resolve(this.db); };
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                const stores = ['documents','chunks','chats','settings','bookmarks','history','ratings','comments','notes','notifications','collections','collectionItems','categories','activityLogs','searchLogs','topicAlerts','userRoles'];
                stores.forEach(name => {
                    if (!db.objectStoreNames.contains(name)) {
                        const store = db.createObjectStore(name, { keyPath: name === 'settings' ? 'key' : name === 'bookmarks' ? 'docId' : name === 'ratings' ? 'docId' : name === 'userRoles' ? 'id' : 'id', autoIncrement: name !== 'settings' && name !== 'bookmarks' && name !== 'ratings' && name !== 'userRoles' });
                        if (name === 'documents') store.createIndex('title', 'title', { unique: false });
                        if (name === 'chunks') store.createIndex('documentId', 'documentId', { unique: false });
                        if (name === 'history') store.createIndex('docId', 'docId', { unique: false });
                        if (name === 'comments') store.createIndex('docId', 'docId', { unique: false });
                        if (name === 'notes') store.createIndex('docId', 'docId', { unique: false });
                        if (name === 'collectionItems') store.createIndex('collectionId', 'collectionId', { unique: false });
                    }
                });
            };
        });
    }

    // Documents
    async addDocument(doc) { 
        const id = await this._tx('documents', 'rw', s => s.add({...doc, uploadDate: new Date().toISOString(), trained: false})); 
        await this.logActivity('upload', 'Uploaded: ' + (doc.title || doc.fileName), {docId: id});
        await this.checkTopicAlerts(doc);
        return id;
    }
    async getDocuments() { return this._tx('documents', 'r', s => s.getAll()); }
    async getDocument(id) { return this._tx('documents', 'r', s => s.get(id)); }
    async updateDocument(id, updates) { const doc = await this.getDocument(id); return this._tx('documents', 'rw', s => s.put({...doc, ...updates, id})); }
    async deleteDocument(id) { 
        const doc = await this.getDocument(id);
        await this._tx('documents', 'rw', s => s.delete(id)); 
        await this.logActivity('delete', 'Deleted: ' + (doc?.title || doc?.fileName || id), {docId: id});
    }

    // Chunks
    async addChunk(chunk) { return this._tx('chunks', 'rw', s => s.add(chunk)); }
    async getChunksByDocument(did) { return this._tx('chunks', 'r', s => s.index('documentId').getAll(did)); }
    async getAllChunks() { return this._tx('chunks', 'r', s => s.getAll()); }
    async deleteChunk(id) { return this._tx('chunks', 'rw', s => s.delete(id)); }

    // Chats
    async addChat(msg) { return this._tx('chats', 'rw', s => s.add({...msg, timestamp: new Date().toISOString()})); }
    async getChatHistory(limit=50) { const c = await this._tx('chats', 'r', s => s.getAll()); return c.slice(-limit); }
    async clearChatHistory() { return this._tx('chats', 'rw', s => s.clear()); }

    // Settings
    async setSetting(k, v) { return this._tx('settings', 'rw', s => s.put({key:k, value:v})); }
    async getSetting(k) { const r = await this._tx('settings', 'r', s => s.get(k)); return r?.value; }

    // Bookmarks
    async addBookmark(docId) { return this._tx('bookmarks', 'rw', s => s.put({docId: +docId, addedAt: new Date().toISOString()})); }
    async removeBookmark(docId) { return this._tx('bookmarks', 'rw', s => s.delete(+docId)); }
    async isBookmarked(docId) { const r = await this._tx('bookmarks', 'r', s => s.get(+docId)); return !!r; }
    async getBookmarks() { return this._tx('bookmarks', 'r', s => s.getAll()); }
    async getBookmarkedDocs() { const bm = await this.getBookmarks(); const docs = await this.getDocuments(); return docs.filter(d => bm.some(b => b.docId === d.id)); }

    // History
    async addToHistory(docId) { return this._tx('history', 'rw', s => s.add({docId: +docId, viewedAt: new Date().toISOString()})); }
    async getHistory(limit=20) { const h = await this._tx('history', 'r', s => s.getAll()); const m = new Map(); h.forEach(x => { if (!m.has(x.docId) || new Date(x.viewedAt)>new Date(m.get(x.docId).viewedAt)) m.set(x.docId, x); }); return Array.from(m.values()).sort((a,b) => new Date(b.viewedAt)-new Date(a.viewedAt)).slice(0, limit); }
    async getRecentDocs(limit=10) { const h = await this.getHistory(limit); const docs = await this.getDocuments(); return h.map(x => docs.find(d => d.id === x.docId)).filter(Boolean); }
    async getViewCount(docId) { const h = await this._tx('history', 'r', s => s.getAll()); return h.filter(x => x.docId === +docId).length; }
    async getTopViewed(limit=10) { const h = await this._tx('history', 'r', s => s.getAll()); const docs = await this.getDocuments(); const counts = {}; h.forEach(x => { counts[x.docId] = (counts[x.docId] || 0) + 1; }); return Object.entries(counts).sort((a,b) => b[1] - a[1]).slice(0, limit).map(([id, count]) => { const doc = docs.find(d => d.id === +id); return doc ? {...doc, viewCount: count} : null; }).filter(Boolean); }

    // Ratings
    async setRating(docId, r) { return this._tx('ratings', 'rw', s => s.put({docId: +docId, rating: r})); }
    async getRating(docId) { const r = await this._tx('ratings', 'r', s => s.get(+docId)); return r?.rating || 0; }

    // Comments
    async addComment(docId, text, author='Ẩn danh') { return this._tx('comments', 'rw', s => s.add({docId: +docId, text, author, createdAt: new Date().toISOString()})); }
    async getComments(docId) { const all = await this._tx('comments', 'r', s => s.getAll()); return all.filter(c => c.docId === +docId).sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt)); }
    async getAllComments() { return this._tx('comments', 'r', s => s.getAll()); }
    async deleteComment(id) { return this._tx('comments', 'rw', s => s.delete(id)); }

    // Notes
    async addNote(docId, text, page=0) { return this._tx('notes', 'rw', s => s.add({docId: +docId, text, page, createdAt: new Date().toISOString()})); }
    async getNotes(docId) { const all = await this._tx('notes', 'r', s => s.getAll()); return all.filter(n => n.docId === +docId).sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt)); }
    async deleteNote(id) { return this._tx('notes', 'rw', s => s.delete(id)); }

    // Notifications
    async addNotification(title, message, type='info') { return this._tx('notifications', 'rw', s => s.add({title, message, type, read: false, createdAt: new Date().toISOString()})); }
    async getNotifications() { return this._tx('notifications', 'r', s => s.getAll()); }
    async markNotificationRead(id) { const n = await this._tx('notifications', 'r', s => s.get(id)); if (n) return this._tx('notifications', 'rw', s => s.put({...n, read: true})); }
    async getUnreadCount() { const all = await this.getNotifications(); return all.filter(n => !n.read).length; }

    // Collections
    async createCollection(name, description='') { return this._tx('collections', 'rw', s => s.add({name, description, createdAt: new Date().toISOString()})); }
    async getCollections() { return this._tx('collections', 'r', s => s.getAll()); }
    async getCollection(id) { return this._tx('collections', 'r', s => s.get(id)); }
    async deleteCollection(id) { await this._tx('collections', 'rw', s => s.delete(id)); const items = await this._tx('collectionItems', 'r', s => s.getAll()); for (const item of items.filter(i => i.collectionId === id)) { await this._tx('collectionItems', 'rw', s => s.delete(item.id)); } }
    async addToCollection(collectionId, docId) { const items = await this._tx('collectionItems', 'r', s => s.getAll()); if (!items.some(i => i.collectionId === collectionId && i.docId === docId)) { return this._tx('collectionItems', 'rw', s => s.add({collectionId, docId: +docId, addedAt: new Date().toISOString()})); } }
    async removeFromCollection(collectionId, docId) { const items = await this._tx('collectionItems', 'r', s => s.getAll()); const item = items.find(i => i.collectionId === collectionId && i.docId === +docId); if (item) await this._tx('collectionItems', 'rw', s => s.delete(item.id)); }
    async getCollectionItems(collectionId) { const items = await this._tx('collectionItems', 'r', s => s.getAll()); const docs = await this.getDocuments(); return items.filter(i => i.collectionId === collectionId).map(i => docs.find(d => d.id === i.docId)).filter(Boolean); }
    async getDocCollections(docId) { const items = await this._tx('collectionItems', 'r', s => s.getAll()); const colls = await this.getCollections(); return items.filter(i => i.docId === +docId).map(i => colls.find(c => c.id === i.collectionId)).filter(Boolean); }

    // Categories
    async addCategory(name, icon='fas fa-folder', color='#2a9d8f') { return this._tx('categories', 'rw', s => s.add({name, icon, color, createdAt: new Date().toISOString()})); }
    async getCategories() { return this._tx('categories', 'r', s => s.getAll()); }
    async updateCategory(id, updates) { const cat = await this._tx('categories', 'r', s => s.get(id)); return this._tx('categories', 'rw', s => s.put({...cat, ...updates, id})); }
    async deleteCategory(id) { return this._tx('categories', 'rw', s => s.delete(id)); }

    // Activity Logs - Enhanced for Audit Trail
    async logActivity(type, message, details={}) { return this._tx('activityLogs', 'rw', s => s.add({type, message, details, timestamp: new Date().toISOString(), userAgent: navigator.userAgent})); }
    async getActivityLogs(limit=100) { const logs = await this._tx('activityLogs', 'r', s => s.getAll()); return logs.sort((a,b) => new Date(b.timestamp)-new Date(a.timestamp)).slice(0, limit); }
    async clearActivityLogs() { return this._tx('activityLogs', 'rw', s => s.clear()); }

    // Search Logs
    async logSearch(query) { return this._tx('searchLogs', 'rw', s => s.add({query, timestamp: new Date().toISOString()})); }
    async getPopularSearches(limit=10) { const logs = await this._tx('searchLogs', 'r', s => s.getAll()); const counts = {}; logs.forEach(l => { counts[l.query] = (counts[l.query] || 0) + 1; }); return Object.entries(counts).sort((a,b) => b[1] - a[1]).slice(0, limit).map(([query, count]) => ({query, count})); }

    // Topic Alerts
    async addTopicAlert(topic) { return this._tx('topicAlerts', 'rw', s => s.add({topic: topic.toLowerCase(), createdAt: new Date().toISOString(), enabled: true})); }
    async getTopicAlerts() { return this._tx('topicAlerts', 'r', s => s.getAll()); }
    async deleteTopicAlert(id) { return this._tx('topicAlerts', 'rw', s => s.delete(id)); }
    async toggleTopicAlert(id) { const a = await this._tx('topicAlerts', 'r', s => s.get(id)); if (a) return this._tx('topicAlerts', 'rw', s => s.put({...a, enabled: !a.enabled})); }
    async checkTopicAlerts(doc) {
        const alerts = await this.getTopicAlerts();
        const text = ((doc.title || '') + ' ' + (doc.fullText || '')).toLowerCase();
        for (const alert of alerts.filter(a => a.enabled)) {
            if (text.includes(alert.topic)) {
                await this.addNotification('📢 Tài liệu mới', `Có tài liệu mới về "${alert.topic}": ${doc.title || doc.fileName}`, 'success');
            }
        }
    }

    // User Roles
    async setUserRole(role) { await this.setSetting('user_role', role); await this.logActivity('role', 'Role set to: ' + role); }
    async getUserRole() { return (await this.getSetting('user_role')) || 'viewer'; }

    // Backup/Restore
    async exportAllData() {
        const stores = ['documents','chunks','chats','settings','bookmarks','history','ratings','comments','notes','notifications','collections','collectionItems','categories','activityLogs','searchLogs','topicAlerts'];
        const data = {};
        for (const store of stores) { try { data[store] = await this._tx(store, 'r', s => s.getAll()); } catch (e) { data[store] = []; } }
        data.exportDate = new Date().toISOString(); data.version = DB_VERSION;
        return data;
    }
    async importAllData(data) {
        const stores = ['documents','chunks','chats','bookmarks','history','ratings','comments','notes','notifications','collections','collectionItems','categories','activityLogs','searchLogs','topicAlerts'];
        for (const store of stores) { if (data[store] && Array.isArray(data[store])) { await this._tx(store, 'rw', s => s.clear()); for (const item of data[store]) { await this._tx(store, 'rw', s => s.add(item)); } } }
        if (data.settings) { for (const item of data.settings) { await this._tx('settings', 'rw', s => s.put(item)); } }
        await this.logActivity('import', 'Imported backup data');
    }

    // Search with RAG
    async searchChunks(q, limit=10) {
        await this.logSearch(q);
        const chunks = await this.getAllChunks();
        const ql = q.toLowerCase(), words = ql.split(/\s+/).filter(w => w.length > 2);
        const scored = chunks.map(c => { const cl = c.content.toLowerCase(); let s = cl.includes(ql) ? 100 : 0; words.forEach(w => { s += (cl.match(new RegExp(w,'gi')) || []).length * 10; }); return {...c, score: s}; });
        return scored.filter(x => x.score > 0).sort((a,b) => b.score - a.score).slice(0, limit);
    }

    // Stats for Reports
    async getStats() {
        const docs = await this.getDocuments();
        const history = await this._tx('history', 'r', s => s.getAll());
        const comments = await this.getAllComments();
        const collections = await this.getCollections();
        const chunks = await this.getAllChunks();
        const categories = await this.getCategories();
        
        // Group by date
        const viewsByDay = {};
        const uploadsByDay = {};
        history.forEach(h => { const d = h.viewedAt?.split('T')[0]; if (d) viewsByDay[d] = (viewsByDay[d] || 0) + 1; });
        docs.forEach(d => { const date = d.uploadDate?.split('T')[0]; if (date) uploadsByDay[date] = (uploadsByDay[date] || 0) + 1; });
        
        // Category distribution
        const catDist = {};
        docs.forEach(d => { const cat = d.category || 'Chưa phân loại'; catDist[cat] = (catDist[cat] || 0) + 1; });
        
        return { totalDocs: docs.length, totalChunks: chunks.length, trainedDocs: docs.filter(d => d.trained).length, totalViews: history.length, totalComments: comments.length, totalCollections: collections.length, totalCategories: categories.length, viewsByDay, uploadsByDay, categoryDistribution: catDist };
    }

    _tx(name, mode, cb) {
        return new Promise((res, rej) => {
            const tx = this.db.transaction(name, mode === 'rw' ? 'readwrite' : 'readonly');
            const req = cb(tx.objectStore(name));
            if (req instanceof IDBRequest) { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); }
            else { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }
        });
    }
}

const dbService = new DatabaseService();
