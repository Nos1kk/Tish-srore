/* =====================================================
   ADMIN — Orders Module
   ===================================================== */

((Admin) => {
    function renderOrdersTab(c) {
        const orders = Admin.getOrders();
        c.innerHTML = `
            <div class="admin-card__header" style="margin-bottom:20px;">
                <h3 class="admin-card__title">📦 Заказы (${orders.length})</h3>
                <select class="input" id="orderStatusFilter" onchange="Admin.filterOrders()" style="width:auto;font-size:0.82rem;">
                    <option value="all">Все</option>
                    ${Object.entries(Admin.STATUS).map(([k, v]) => `<option value="${k}">${v.icon} ${v.label}</option>`).join('')}
                </select>
            </div>
            <div id="ordersListContent">${renderTable(orders)}</div>`;
    }

    function filterOrders() {
        const f = document.getElementById('orderStatusFilter')?.value || 'all';
        let orders = Admin.getOrders();
        if (f !== 'all') orders = orders.filter(o => o.status === f);
        const c = document.getElementById('ordersListContent');
        if (c) c.innerHTML = renderTable(orders);
    }

    function renderTable(orders) {
        if (!orders.length) return '<div class="admin-empty"><p>Нет заказов</p></div>';
        return `<div class="admin-table-wrapper"><table class="admin-table">
            <thead><tr><th>ID</th><th>Товар</th><th>Цена</th><th>Статус</th><th>Дата</th><th></th></tr></thead>
            <tbody>${orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(o => {
                const st = Admin.STATUS[o.status] || { label: o.status, color: '#6b7280', icon: '❓' };
                return `<tr>
                    <td><code style="font-family:var(--font-mono);font-size:0.72rem;font-weight:700;color:var(--purple-600);">${o.id}</code></td>
                    <td><div class="admin-product-cell"><div class="admin-product-cell__preview" style="background:${o.productGradient || 'var(--purple-100)'}">${Admin.ic('<polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/>')}</div><div class="admin-product-cell__name">${o.productName || 'Товар'}${o.isUrgent ? ' 🚨' : ''}</div></div></td>
                    <td><strong>$${o.price || 0}</strong></td>
                    <td><span style="padding:4px 12px;border-radius:20px;font-size:0.72rem;font-weight:700;background:${st.color}15;color:${st.color};">${st.icon} ${st.label}</span></td>
                    <td style="font-size:0.78rem;color:var(--color-muted);">${Admin.fmtDate(o.createdAt)}</td>
                    <td>${renderActions(o)}</td>
                </tr>`;
            }).join('')}</tbody></table></div>`;
    }

    function renderActions(o) {
        const s = 'font-size:0.72rem;padding:6px 12px;';
        let b = '';
        switch (o.status) {
            case 'pending_prepayment':
                b = `<button class="btn btn-sm btn-primary admin-action-btn" onclick="Admin.confirmPrepayment('${o.id}')" style="${s}" data-tooltip="Подтвердить предоплату">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                </button>`;
                break;
            case 'prepaid':
                b = `<button class="btn btn-sm btn-primary admin-action-btn" onclick="Admin.startWork('${o.id}')" style="${s}" data-tooltip="Начать работу">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
                </button>
                <button class="btn btn-sm btn-ghost admin-action-btn" onclick="Admin.openOrderChat('${o.id}')" style="${s}" data-tooltip="Открыть чат">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </button>`;
                break;
            case 'in_progress':
                b = `<button class="btn btn-sm btn-primary admin-action-btn" onclick="Admin.openInvoiceForm('${o.id}')" style="${s}" data-tooltip="Выст��вить счёт">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                </button>
                <button class="btn btn-sm btn-ghost admin-action-btn" onclick="Admin.openOrderChat('${o.id}')" style="${s}" data-tooltip="Чат">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </button>`;
                break;
            case 'invoice_sent':
                b = `<span class="admin-status-waiting" data-tooltip="Ожидание оплаты">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#f59e0b" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                </span>
                <button class="btn btn-sm btn-ghost admin-action-btn" onclick="Admin.openOrderChat('${o.id}')" style="${s}" data-tooltip="Чат">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </button>`;
                break;
            case 'paid':
                b = `<button class="btn btn-sm admin-action-btn" onclick="Admin.completeOrder('${o.id}')" style="${s}background:#22c55e;color:white;border:none;" data-tooltip="Завершить заказ">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
                </button>
                <button class="btn btn-sm btn-ghost admin-action-btn" onclick="Admin.openOrderChat('${o.id}')" style="${s}" data-tooltip="Чат">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                </button>`;
                break;
            case 'completed':
                b = `<span style="color:#16a34a;font-weight:700;" data-tooltip="Завершён">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#16a34a" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                </span>`;
                break;
        }
        return `<div style="display:flex;gap:6px;align-items:center;">${b}</div>`;
    }

    // ===== ORDER ACTIONS =====
    function confirmPrepayment(id) {
        const orders = Admin.getOrders(); const o = orders.find(x => x.id === id); if (!o) return;
        o.status = 'prepaid'; o.prepaidAt = new Date().toISOString(); o.chatId = 'chat_' + o.id;
        Admin.saveOrders(orders); Admin.logAction('Предоплата', o.productName);
        App.showToast('Предоплата подтверждена!', 'success');
        Admin.render(); Admin.syncProfile();
    }

    function startWork(id) {
        if (typeof Chat !== 'undefined' && Chat.adminStartWork) Chat.adminStartWork(id);
        else {
            const orders = Admin.getOrders();
            const o = orders.find(x => x.id === id);
            if (o) { o.status = 'in_progress'; Admin.saveOrders(orders); }
        }
        Admin.logAction('Работа начата', id);
        App.showToast('Работа над проектом начата!', 'success', 4000);
        Admin.render();
    }

    function completeOrder(id) {
        if (typeof Chat !== 'undefined' && Chat.adminConfirmPayment) Chat.adminConfirmPayment(id);
        else {
            const orders = Admin.getOrders();
            const o = orders.find(x => x.id === id);
            if (o) { o.status = 'completed'; o.completedAt = new Date().toISOString(); Admin.saveOrders(orders); }
        }
        Admin.logAction('Заказ завершён', id);
        App.showToast('Заказ завершён! Клиент получит уведомление.', 'success', 4000);
        Admin.render();
        Admin.syncProfile();
    }

    function openInvoiceForm(id) {
        const orders = Admin.getOrders(); const o = orders.find(x => x.id === id); if (!o) return;
        const remaining = (o.price || 0) - (o.prepayment || 0);
        Admin.showAdminModal({
            title: '📄 Выставить счёт',
            body: `
                <div style="padding:14px;background:var(--color-bg-muted);border-radius:12px;margin-bottom:16px;">
                    <div style="font-weight:700;">${o.productName}</div>
                    <div style="font-size:0.82rem;color:var(--color-muted);">Цена: $${o.price} • Предоплата: $${o.prepayment} • Остаток: <strong>$${remaining}</strong></div>
                </div>
                <div class="admin-form-group"><label class="admin-form-label">Сумма ($)</label><input type="number" class="input" id="invoiceAmount" value="${remaining}" min="1"></div>
                <div class="admin-form-group"><label class="admin-form-label">Описание</label><textarea class="textarea" id="invoiceDesc" rows="2">${o.productName}</textarea></div>`,
            confirmText: 'Выставить',
            onConfirm: () => {
                const amount = parseInt(document.getElementById('invoiceAmount')?.value);
                if (!amount || amount <= 0) { App.showToast('Сумма', 'warning'); return; }
                if (typeof Chat !== 'undefined' && Chat.adminSendInvoice) Chat.adminSendInvoice(id, amount, document.getElementById('invoiceDesc')?.value || '');
                else { const orders = Admin.getOrders(); const o = orders.find(x => x.id === id); if (o) { o.invoiceAmount = amount; o.status = 'invoice_sent'; Admin.saveOrders(orders); } }
                Admin.logAction('Счёт', `$${amount}`);
                Admin.closeAdminModal(); App.showToast(`Счёт $${amount}!`, 'success'); Admin.render();
            }
        });
    }

    function completeOrder(id) {
        if (typeof Chat !== 'undefined' && Chat.adminConfirmPayment) Chat.adminConfirmPayment(id);
        else { const orders = Admin.getOrders(); const o = orders.find(x => x.id === id); if (o) { o.status = 'completed'; o.completedAt = new Date().toISOString(); Admin.saveOrders(orders); } }

        const orders = Admin.getOrders(); const o = orders.find(x => x.id === id);
        if (o && typeof Subscription !== 'undefined' && Subscription.recordPurchase) {
            const catMap = { 'Веб / IT': 'web', 'Дизайн': 'design', 'Видео': 'video', 'Маркетинг': 'marketing' };
            Subscription.recordPurchase(catMap[o.category] || 'web', o.productName, (o.price || 0) * 100);
        }
        Admin.logAction('Завершён', id); App.showToast('🎉', 'success');
        Admin.render(); Admin.syncProfile();
    }

    function openOrderChat(id) {
        const o = Admin.getOrders().find(x => x.id === id);
        if (!o?.chatId) { App.showToast('Нет чата', 'warning'); return; }
        App.showPage('chat');
        setTimeout(() => { if (typeof Chat !== 'undefined') Chat.openChat(o.chatId); }, 300);
    }

    Admin.registerTab('orders', renderOrdersTab);
    Admin.filterOrders = filterOrders;
    Admin.confirmPrepayment = confirmPrepayment;
    Admin.startWork = startWork;
    Admin.openInvoiceForm = openInvoiceForm;
    Admin.completeOrder = completeOrder;
    Admin.openOrderChat = openOrderChat;
})(Admin);