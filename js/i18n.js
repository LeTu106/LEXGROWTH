// Multi-language support
const translations = {
    vi: {
        // Header
        collections: 'Bộ sưu tập',
        legalAI: 'Legal AI',
        network: 'Network',
        admin: 'Quản lý',
        askAI: 'Hỏi AI',
        
        // Hero
        heroTitle: 'LEXGROWTH VIETNAM',
        heroSubtitle: 'Tra cứu tài liệu pháp lý thông minh với AI',
        searchPlaceholder: 'Nhập thông tin tìm kiếm...',
        searchBtn: 'TÌM KIẾM',
        
        // Categories
        contracts: 'Hợp Đồng',
        forms: 'Biểu Mẫu',
        references: 'Tài Liệu Tham Khảo',
        verdicts: 'Bản Án',
        businessLaw: 'Pháp Lý Kinh Doanh',
        news: 'Tin Tức',
        
        // AI Section
        aiTitle: 'Legal AI Assistant',
        aiDesc: 'Trợ lý pháp lý thông minh - Tìm kiếm & Trả lời từ toàn bộ thư viện',
        startBtn: 'Bắt đầu',
        
        // Documents
        recentDocs: 'Tài liệu mới cập nhật',
        popularDocs: 'Tài liệu quan tâm',
        
        // User
        bookmarks: 'Tài liệu yêu thích',
        history: 'Xem gần đây',
        
        // Quick Links
        followTopic: 'Theo dõi chủ đề',
        citationNetwork: 'Mạng lưới liên kết',
        
        // Footer
        copyright: '© 2024 LEXGROWTH VIETNAM. All rights reserved.',
        
        // Notifications
        notifications: 'Thông báo',
        markAllRead: 'Đánh dấu đã đọc',
        noNotifications: 'Không có thông báo'
    },
    en: {
        // Header
        collections: 'Collections',
        legalAI: 'Legal AI',
        network: 'Network',
        admin: 'Admin',
        askAI: 'Ask AI',
        
        // Hero
        heroTitle: 'LEXGROWTH VIETNAM',
        heroSubtitle: 'Smart legal document search with AI',
        searchPlaceholder: 'Enter search keywords...',
        searchBtn: 'SEARCH',
        
        // Categories
        contracts: 'Contracts',
        forms: 'Forms',
        references: 'References',
        verdicts: 'Verdicts',
        businessLaw: 'Business Law',
        news: 'News',
        
        // AI Section
        aiTitle: 'Legal AI Assistant',
        aiDesc: 'Smart legal assistant - Search & Answer from entire library',
        startBtn: 'Get Started',
        
        // Documents
        recentDocs: 'Recent Documents',
        popularDocs: 'Popular Documents',
        
        // User
        bookmarks: 'Bookmarks',
        history: 'Recently Viewed',
        
        // Quick Links
        followTopic: 'Follow Topics',
        citationNetwork: 'Citation Network',
        
        // Footer
        copyright: '© 2024 LEXGROWTH VIETNAM. All rights reserved.',
        
        // Notifications
        notifications: 'Notifications',
        markAllRead: 'Mark all read',
        noNotifications: 'No notifications'
    }
};

let currentLang = localStorage.getItem('library-lang') || 'vi';

function t(key) {
    return translations[currentLang]?.[key] || translations.vi[key] || key;
}

function setLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('library-lang', lang);
    updatePageLanguage();
}

function getLanguage() {
    return currentLang;
}

function updatePageLanguage() {
    // Update all elements with data-i18n attribute
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[currentLang]?.[key]) {
            el.textContent = translations[currentLang][key];
        }
    });
    
    // Update placeholders
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (translations[currentLang]?.[key]) {
            el.placeholder = translations[currentLang][key];
        }
    });
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    currentLang = localStorage.getItem('library-lang') || 'vi';
    updatePageLanguage();
    
    // Update lang buttons
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.classList.toggle('active', btn.textContent.toLowerCase() === currentLang);
    });
});
