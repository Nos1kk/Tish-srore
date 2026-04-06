((Admin) => {
    function renderTab(c) {
        const notifs = Admin.getNotifications();
        c.innerHTML = `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
                <div class="admin-card">
                    <h3 class="admin-card__title" style="margin-bottom:14px;">📢 Отправить</h3>
                    <div class="admin-form-group"><label class="admin-form-label">Тип</label><select class="input" id="notifType"><option value="info">ℹ️ Инфо</option><option value="promo">🎉 Акция</option><option value="warning">⚠️ Внимание</option></select></div>
                    <div class="admin-form-group"><label class="admin-form-label">Заголовок</label><input type="text" class="input" id="notifTitle" placeholder="Заголовок"></div>
                    <div class="admin-form-group"><label class="admin-form-label">Текст</label><textarea class="textarea" id="notifText" placeholder="Текст..." rows="3"></textarea></div>
                    <button class="btn btn-primary btn-sm" onclick="Admin.sendNotification()">📤 Отправить</button>
                </div>
                <div class="admin-card">
                    <h3 class="admin-card__title" style="margin-bottom:14px;">📋 История (${notifs.length})</h3>
                    <div class="admin-list" style="max-height:400px;overflow-y:auto;">
                        ${notifs.length === 0 ? '<p class="admin-empty-text">Пусто</p>' :
                        notifs.slice(0, 20).map(n => `
                            <div class="admin-list__item" style="padding:10px 0;"><div style="flex:1;"><div style="font-size:0.82rem;font-weight:600;">${n.title || '—'}</div><div style="font-size:0.75rem;color:var(--color-muted);">${n.text || ''}</div></div>
                            <div style="font-size:0.7rem;color:var(--color-muted);">${Admin.fmtDateTime(n.date)}</div></div>`).join('')}
                    </div>
                </div>
            </div>`;
    }

    function send() {
        const title = document.getElementById('notifTitle')?.value?.trim();
        const text = document.getElementById('notifText')?.value?.trim();
        if (!text && !title) { App.showToast('Текст', 'warning'); return; }
        const notifs = Admin.getNotifications();
        notifs.unshift({ id: Date.now(), title, text, type: document.getElementById('notifType')?.value || 'info', date: new Date().toISOString() });
        Admin.saveNotifications(notifs); Admin.logAction('Уведомление', title || text);
        App.showToast('📤 Отправлено!', 'success');
        document.getElementById('notifTitle').value = '';
        document.getElementById('notifText').value = '';
        Admin.render();
    }

    Admin.registerTab('notifications', renderTab);
    Admin.sendNotification = send;
})(Admin);