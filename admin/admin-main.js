/* =====================================================
   TISH STORE — ADMIN CORE (admin-main.js)
   Auth, layout, tabs, universal modal, data helpers
   ===================================================== */

const Admin = (() => {
    let currentTab = 'dashboard';
    const ADMIN_PASSWORD = 'tish2024';
    let isAuthenticated = false;

    // ===== AUTH =====
    function checkAuth() {
        isAuthenticated = localStorage.getItem('tish_admin_auth') === 'true';
        return isAuthenticated;
    }

    function openAdmin() {
        checkAuth() ? App.showPage('admin') : login();
    }

    function login() {
        showAdminModal({
            title: '🔐 Вход в админ-панель',
            body: `<div class="admin-form-group"><label class="admin-form-label">Пароль</label>
                   <input type="password" class="input" id="adminPasswordInput" placeholder="Введите пароль" autofocus></div>`,
            confirmText: 'Войти',
            onConfirm: () => {
                const pwd = document.getElementById('adminPasswordInput')?.value;
                if (pwd === ADMIN_PASSWORD) {
                    isAuthenticated = true;
                    localStorage.setItem('tish_admin_auth', 'true');
                    logAction('Вход в админ-панель');
                    closeAdminModal();
                    App.showToast('Вход в админ-панель ✅', 'success');
                    App.showPage('admin');
                } else {
                    App.showToast('Неверный пароль', 'error');
                }
            }
        });
    }

    function logout() {
        isAuthenticated = false;
        localStorage.removeItem('tish_admin_auth');
        App.showPage('catalog');
        App.showToast('Вышли из админ-панели', 'info');
    }

    // ===== UNIVERSAL MODAL =====
    function showAdminModal(opts) {
        let modal = document.getElementById('adminUniversalModal');
        if (modal) modal.remove();

        modal = document.createElement('div');
        modal.className = 'profile-modal is-open';
        modal.id = 'adminUniversalModal';
        modal.innerHTML = `
            <div class="profile-modal__backdrop" onclick="Admin.closeAdminModal()"></div>
            <div class="profile-modal__container" style="max-width:${opts.width || '520px'}">
                <div class="profile-modal__header">
                    <div class="profile-modal__title">${opts.title || 'Действие'}</div>
                    <button class="profile-modal__close" onclick="Admin.closeAdminModal()">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                </div>
                <div class="profile-modal__body">${opts.body || ''}</div>
                ${opts.hideFooter ? '' : `
                <div class="profile-modal__footer">
                    <button class="btn btn-secondary btn-sm" onclick="Admin.closeAdminModal()">Отмена</button>
                    <button class="btn btn-primary btn-sm" id="adminModalConfirmBtn">${opts.confirmText || 'Подтвердить'}</button>
                </div>`}
            </div>`;
        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';

        if (opts.onConfirm) {
            document.getElementById('adminModalConfirmBtn')?.addEventListener('click', opts.onConfirm);
        }
        setTimeout(() => {
            const inp = modal.querySelector('input:not([type=hidden]),textarea,select');
            if (inp) inp.focus();
        }, 100);

        if (opts.onConfirm) {
            modal.addEventListener('keydown', e => {
                if (e.key === 'Enter' && !e.target.matches('textarea')) {
                    e.preventDefault();
                    opts.onConfirm();
                }
            });
        }
    }

    function closeAdminModal() {
        const m = document.getElementById('adminUniversalModal');
        if (m) { m.remove(); document.body.style.overflow = ''; }
    }

    // ===== DATA HELPERS (shared across all modules) =====
    const _sync = (k, v) => { if (typeof Storage !== 'undefined' && Storage.set) Storage.set(k, v); };
    function getOrders() { return JSON.parse(localStorage.getItem('tish_orders') || '[]'); }
    function saveOrders(o) { localStorage.setItem('tish_orders', JSON.stringify(o)); _sync('tish_orders', o); }
    function getProfile() { return JSON.parse(localStorage.getItem('tish_profile') || '{}'); }
    function saveProfile(p) { localStorage.setItem('tish_profile', JSON.stringify(p)); _sync('tish_profile', p); }
    function getProducts() { return JSON.parse(localStorage.getItem('tish_admin_products') || '[]'); }
    function saveProducts(p) { localStorage.setItem('tish_admin_products', JSON.stringify(p)); _sync('tish_admin_products', p); }
    function getAdminLog() { return JSON.parse(localStorage.getItem('tish_admin_log') || '[]'); }
    function saveAdminLog(l) { localStorage.setItem('tish_admin_log', JSON.stringify(l)); _sync('tish_admin_log', l); }
    function getAdminNfts() { return JSON.parse(localStorage.getItem('tish_admin_nfts') || '[]'); }
    function saveAdminNfts(n) { localStorage.setItem('tish_admin_nfts', JSON.stringify(n)); _sync('tish_admin_nfts', n); }
    function getAdminCollections() { return JSON.parse(localStorage.getItem('tish_admin_collections') || '[]'); }
    function saveAdminCollections(c) { localStorage.setItem('tish_admin_collections', JSON.stringify(c)); _sync('tish_admin_collections', c); }
    function getAdminCases() { return JSON.parse(localStorage.getItem('tish_admin_cases') || '[]'); }
    function saveAdminCases(c) { localStorage.setItem('tish_admin_cases', JSON.stringify(c)); _sync('tish_admin_cases', c); }
    function getAchievements() { return JSON.parse(localStorage.getItem('tish_admin_achievements') || '[]'); }
    function saveAchievements(a) { localStorage.setItem('tish_admin_achievements', JSON.stringify(a)); _sync('tish_admin_achievements', a); }
    function getNotifications() { return JSON.parse(localStorage.getItem('tish_admin_notifs') || '[]'); }
    function saveNotifications(n) { localStorage.setItem('tish_admin_notifs', JSON.stringify(n)); _sync('tish_admin_notifs', n); }
    function getSiteSettings() { return JSON.parse(localStorage.getItem('tish_site_settings') || '{}'); }
    function saveSiteSettings(s) { localStorage.setItem('tish_site_settings', JSON.stringify(s)); _sync('tish_site_settings', s); }
    function getRefSettings() { return JSON.parse(localStorage.getItem('tish_ref_settings') || '{"regBonus":50,"firstPurchaseBonus":100,"percentFromPurchases":5,"maxReferrals":50}'); }
    function saveRefSettings(s) { localStorage.setItem('tish_ref_settings', JSON.stringify(s)); _sync('tish_ref_settings', s); }

    function logAction(action, details) {
        const log = getAdminLog();
        log.unshift({ id: Date.now(), action, details: details || '', date: new Date().toISOString() });
        if (log.length > 200) log.length = 200;
        saveAdminLog(log);
    }

    function fmtDate(d) {
        if (!d) return '';
        const dt = new Date(d);
        const m = ['Янв','Фев','Мар','Апр','Май','Июн','Июл','Авг','Сен','Окт','Ноя','Дек'];
        return `${dt.getDate()} ${m[dt.getMonth()]}`;
    }

    function fmtDateTime(d) {
        if (!d) return '';
        const dt = new Date(d);
        return `${fmtDate(d)} ${dt.getHours().toString().padStart(2,'0')}:${dt.getMinutes().toString().padStart(2,'0')}`;
    }

    function syncProfile() {
        if (typeof Profile !== 'undefined' && Profile.renderAll) Profile.renderAll();
    }

    function ic(svg) {
        return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${svg}</svg>`;
    }

    // ===== STATUS CONFIG =====
    const STATUS = {
        'pending_prepayment': { label: 'Ожидает предоплату', color: '#f59e0b', icon: '⏳' },
        'prepaid': { label: 'Предоплачен', color: '#3b82f6', icon: '💳' },
        'in_progress': { label: 'В работе', color: '#8b5cf6', icon: '🔨' },
        'invoice_sent': { label: 'Счёт выставлен', color: '#f59e0b', icon: '📄' },
        'paid': { label: 'Оплачен', color: '#22c55e', icon: '✅' },
        'completed': { label: 'Завершён', color: '#16a34a', icon: '🎉' }
    };

    // ===== TABS CONFIG =====
    const TABS = [
        { id:'dashboard', label:'Дашборд', icon:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>' },
        { id:'products', label:'Товары', icon:'<polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/>' },
        { id:'nft', label:'NFT', icon:'<polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/><line x1="12" y1="22" x2="12" y2="15.5"/>' },
        { id:'users', label:'Пользователи', icon:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/>' },
        { id:'orders', label:'Заказы', icon:'<path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/>' },
        { id:'achievements', label:'Достижения', icon:'<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>' },
        { id:'reviews', label:'Отзывы', icon:'<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>' },
        { id:'notifications', label:'Уведомления', icon:'<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>' },
        { id:'referrals', label:'Рефералы', icon:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>' },
        { id:'settings', label:'Настройки', icon:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.82 1.17V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1.08H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82V4.68a2 2 0 1 1 2.83-2.83l.06.06c.5.5 1.21.71 1.82.33H9c.49-.19.85-.63.91-1.13V3a2 2 0 0 1 4 0v.09c.06.5.42.94.91 1.13.5.18 1.1.01 1.52-.41l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06c-.42.42-.59 1.02-.41 1.52.18.49.63.85 1.13.91H21a2 2 0 0 1 0 4h-.09c-.5.06-.94.42-1.13.91z"/>' },
        { id:'analytics', label:'Аналитика', icon:'<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>' },
    ];

    // ===== MAIN RENDER =====
    function render() {
        const container = document.querySelector('#page-admin .container');
        if (!container) return;

        if (!checkAuth()) {
            container.innerHTML = `
                <div style="text-align:center;padding:100px 20px;">
                    <div style="width:80px;height:80px;margin:0 auto 20px;border-radius:50%;background:var(--purple-50);display:flex;align-items:center;justify-content:center;">
                        ${ic('<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>')}
                    </div>
                    <h2 style="font-family:var(--font-mono);font-weight:800;font-size:1.5rem;margin-bottom:8px;">Админ-панель</h2>
                    <p style="color:var(--color-muted);margin-bottom:24px;">Введите пароль для входа</p>
                    <button class="btn btn-primary" onclick="Admin.login()">Войти</button>
                </div>`;
            return;
        }

        container.innerHTML = `
            <div class="admin-page">
                <div class="admin-header">
                    <div>
                        <h1 class="admin-header__title">Панель управления</h1>
                        <p style="color:var(--color-muted);font-size:0.85rem;margin-top:4px;">TISH STORE Admin</p>
                    </div>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <span class="admin-header__badge">${ic('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>')} ADMIN</span>
                        <button class="btn btn-ghost btn-sm" onclick="Admin.logout()" style="color:#ef4444;">
                            ${ic('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>')} Выйти
                        </button>
                    </div>
                </div>
                <div class="admin-layout">
                    <div class="admin-sidebar" id="adminSidebar">
                        ${TABS.map(t => `
                            <button class="admin-sidebar__item ${currentTab===t.id?'active':''}" data-tab="${t.id}" onclick="Admin.switchTab('${t.id}')">
                                ${ic(t.icon)}<span>${t.label}</span>
                            </button>
                        `).join('')}
                    </div>
                    <div class="admin-content" id="adminTabContent"></div>
                </div>
            </div>`;
        renderTab();
    }

    function switchTab(tab) {
        currentTab = tab;
        document.querySelectorAll('.admin-sidebar__item').forEach(t =>
            t.classList.toggle('active', t.dataset.tab === tab)
        );
        renderTab();
    }

    function renderTab() {
        const c = document.getElementById('adminTabContent');
        if (!c) return;

        // Each module registers its renderer
        const renderers = Admin._renderers || {};
        const fn = renderers[currentTab];
        if (fn) {
            fn(c);
        } else {
            c.innerHTML = `<div class="admin-empty"><p>Модуль "${currentTab}" не загружен</p></div>`;
        }
    }

    // Module registration system
    const _renderers = {};
    function registerTab(tabId, renderFn) {
        _renderers[tabId] = renderFn;
    }

    // ===== INIT =====
    function init() { render(); }

    // ===== PUBLIC API =====
    return {
        // Core
        init, login, logout, openAdmin, checkAuth, switchTab, render,
        showAdminModal, closeAdminModal,
        registerTab,
        _renderers,

        // Data helpers (used by all sub-modules)
        getOrders, saveOrders,
        getProfile, saveProfile,
        getProducts,saveProducts,
        getAdminLog, saveAdminLog,
        getAdminNfts, saveAdminNfts,
        getAdminCollections, saveAdminCollections,
        getAdminCases, saveAdminCases,
        getAchievements, saveAchievements,
        getNotifications, saveNotifications,
        getSiteSettings, saveSiteSettings,
        getRefSettings, saveRefSettings,
        logAction, fmtDate, fmtDateTime,
        syncProfile, ic, STATUS, TABS,

        // Product modal (delegated)
        openAddProduct: () => { const m = document.getElementById('adminProductModal'); if(m){m.classList.add('is-open');document.body.style.overflow='hidden';} },
        closeProductModal: () => { const m = document.getElementById('adminProductModal'); if(m){m.classList.remove('is-open');document.body.style.overflow='';} },
        saveProduct: () => {
            const form = document.getElementById('adminProductForm');
            if (!form) return;
            const title = form.querySelector('[name=title]')?.value?.trim();
            if (!title) { App.showToast('Введите название','warning'); return; }
            Admin.logAction('Товар создан', title);
            App.showToast(`Товар "${title}" создан ✅`, 'success');
            Admin.closeProductModal();
        }
    };
})();