/**
 * Digital Library - App.js
 * LEXGROWTH VIETNAM
 */

const sampleDocuments = {
    recent: [
        { id: 1001, title: "Hoàn thiện quy trình thẩm định giá trị tài sản đảm bảo trong hoạt động cho vay tại ngân hàng", category: "Tài Liệu Tham Khảo" },
        { id: 1002, title: "Thực trạng hoạt động chuyển giá của các công ty đa quốc gia tại Việt Nam", category: "Bản Án" },
        { id: 1003, title: "Chiến lược phát triển sản phẩm mới cho ngành du lịch Việt Nam", category: "Tài Liệu Tham Khảo" },
        { id: 1004, title: "Phân tích và đánh giá chiến lược cạnh tranh trong ngành bán lẻ", category: "Pháp Lý Kinh Doanh" },
        { id: 1005, title: "Pháp luật về bảo vệ quyền lợi người tiêu dùng trong thương mại điện tử", category: "Hợp Đồng" },
        { id: 1006, title: "Nghiên cứu các yếu tố ảnh hưởng đến quyết định đầu tư chứng khoán", category: "Pháp Lý Kinh Doanh" }
    ],
    popular: [
        { id: 2001, title: "Pháp luật về lãi do chậm thanh toán trong hợp đồng thương mại", category: "Hợp Đồng" },
        { id: 2002, title: "Pháp luật về bảo vệ quyền lợi người tiêu dùng trong thương mại điện tử", category: "Biểu Mẫu" },
        { id: 2003, title: "Tiếp nhận, giải quyết tin báo, tố giác tội phạm và kiến nghị khởi tố", category: "Bản Án" },
        { id: 2004, title: "Tội phạm trên địa bàn các quận nội thành của thành phố Hồ Chí Minh", category: "Bản Án" },
        { id: 2005, title: "Giải quyết tranh chấp hợp đồng mua bán hàng hóa quốc tế theo công ước Viên", category: "Hợp Đồng" },
        { id: 2006, title: "Bình luận khoa học Bộ luật Hình sự năm 2015", category: "Tài Liệu Tham Khảo" }
    ]
};

document.addEventListener('DOMContentLoaded', () => initApp());

async function initApp() {
    initTheme();
    await loadDocuments();
    initCategories();
    initBackToTop();
}

function initTheme() {
    const saved = localStorage.getItem('library-theme') || 'light';
    document.body.setAttribute('data-theme', saved);
    document.querySelectorAll('.theme-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.theme === saved);
        btn.addEventListener('click', () => {
            document.body.setAttribute('data-theme', btn.dataset.theme);
            localStorage.setItem('library-theme', btn.dataset.theme);
            document.querySelectorAll('.theme-btn').forEach(b => b.classList.toggle('active', b.dataset.theme === btn.dataset.theme));
        });
    });
}

async function loadDocuments() {
    const recentContainer = document.getElementById('recentDocuments');
    const popularContainer = document.getElementById('popularDocuments');
    
    if (!recentContainer) return;

    let uploadedHtml = '';
    let uploadedCount = 0;
    
    // Load uploaded documents from IndexedDB
    if (typeof dbService !== 'undefined') {
        try {
            await dbService.init();
            const uploadedDocs = await dbService.getDocuments();
            
            if (uploadedDocs && uploadedDocs.length > 0) {
                uploadedDocs.sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate));
                uploadedCount = uploadedDocs.length;
                
                uploadedHtml = uploadedDocs.map((doc, index) => {
                    const displayTitle = doc.title || extractTitleFromContent(doc.fullText) || doc.fileName;
                    return `
                        <div class="document-item" onclick="location.href='document.html?id=${doc.id}'">
                            <span class="document-number" style="background: linear-gradient(135deg, #2a9d8f, #1f7a6f);">${index + 1}</span>
                            <span class="document-title">${displayTitle}</span>
                        </div>
                    `;
                }).join('');
            }
        } catch (e) {
            console.warn('Could not load uploaded docs:', e);
        }
    }
    
    // Sample docs - always show these
    const sampleRecentHtml = sampleDocuments.recent.map((doc, i) => `
        <div class="document-item">
            <span class="document-number">${uploadedCount + i + 1}</span>
            <span class="document-title">${doc.title}</span>
        </div>
    `).join('');
    
    const samplePopularHtml = sampleDocuments.popular.map((doc, i) => `
        <div class="document-item">
            <span class="document-number">${i + 1}</span>
            <span class="document-title">${doc.title}</span>
        </div>
    `).join('');
    
    // Uploaded first, then samples
    recentContainer.innerHTML = uploadedHtml + sampleRecentHtml;
    
    if (popularContainer) {
        popularContainer.innerHTML = samplePopularHtml;
    }
}

function extractTitleFromContent(content) {
    if (!content) return null;
    const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 5);
    if (lines.length === 0) return null;
    let title = lines[0].replace(/^(chapter|chương|mục|phần|bài|i\.|ii\.|iii\.|1\.|2\.|3\.)/i, '').trim();
    return title.length > 100 ? title.substring(0, 100) + '...' : (title.length > 5 ? title : null);
}

function initCategories() {
    document.querySelectorAll('.category-card').forEach(card => {
        card.addEventListener('click', () => location.href = 'search.html?category=' + card.dataset.category);
    });
}

function initBackToTop() {
    const btn = document.getElementById('backToTop');
    if (btn) window.addEventListener('scroll', () => btn.classList.toggle('visible', window.scrollY > 300));
}

function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
function performSearch() { const q = document.getElementById('searchInput')?.value?.trim(); if (q) location.href = 'search.html?q=' + encodeURIComponent(q); }
