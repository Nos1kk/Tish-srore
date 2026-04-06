/* =====================================================
   ADMIN — Users Module
   ===================================================== */

((Admin) => {
    function renderUsersTab(c) {
        const p = Admin.getProfile();
        c.innerHTML = `
            <div class="admin-card">
                <div class="admin-card__header"><h3 class="admin-card__title">👥 Профиль пользователя</h3></div>
                <div class="admin-user-grid">
                    ${[
                        { l: 'Имя', v: p.name || '—' }, { l: 'Username', v: '@' + (p.username || '—') },
                        { l: 'Уровень', v: p.level || 1, c: 'var(--purple-600)' }, { l: 'TISHARA', v: (p.tishara || 0) + ' ✦', c: 'var(--purple-600)' },
                        { l: 'XP', v: p.xp || 0 }, { l: 'Заказов', v: p.stats?.purchases || 0 },
                        { l: 'Потрачено', v: '$' + (p.stats?.spent || 0) }, { l: 'NFT', v: (p.nftCollection || []).length },
                        { l: 'Верификация', v: p.verified ? '✅' : '❌' }
                    ].map(i => `<div class="admin-info-cell"><div class="admin-info-cell__label">${i.l}</div><div class="admin-info-cell__value" ${i.c ? `style="color:${i.c}"` : ''}>${i.v}</div></div>`).join('')}
                </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:20px;">
                <div class="admin-card">
                    <h3 class="admin-card__title" style="margin-bottom:14px;">💰 Начислить TISHARA</h3>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <div class="admin-currency-input" style="flex:1;min-width:120px;"><span class="admin-currency-input__symbol">✦</span>
                        <input type="number" class="admin-currency-input__field" id="adminTisharaAmount" placeholder="100" min="1"></div>
                        <input type="text" class="input" id="adminTisharaReason" placeholder="Причина" style="flex:1;min-width:80px;">
                        <button class="btn btn-primary btn-sm" onclick="Admin.addTisharaToUser()">+</button>
                    </div>
                    <div style="display:flex;gap:6px;margin-top:8px;">${[10, 50, 100, 500].map(v => `<button class="btn btn-ghost btn-sm" onclick="Admin.quickTishara(${v})" style="font-size:0.72rem;">+${v}</button>`).join('')}</div>
                </div>
                <div class="admin-card">
                    <h3 class="admin-card__title" style="margin-bottom:14px;">⚡ Уровень и статус</h3>
                    <div style="display:flex;gap:8px;align-items:center;margin-bottom:14px;">
                        <input type="number" class="input" id="adminSetLevel" value="${p.level || 1}" min="1" max="10" style="width:70px;text-align:center;">
                        <button class="btn btn-secondary btn-sm" onclick="Admin.setUserLevel()">Уровень</button>
                    </div>
                    <button class="btn btn-sm ${p.verified ? 'btn-secondary' : 'btn-primary'}" onclick="Admin.toggleVerify()">
                        ${p.verified ? '❌ Снять верификацию' : '✅ Верифицировать'}
                    </button>
                </div>
            </div>`;
    }

    function addTishara() {
        const amount = parseInt(document.getElementById('adminTisharaAmount')?.value);
        const reason = document.getElementById('adminTisharaReason')?.value?.trim() || 'Бонус от админа';
        if (!amount || amount <= 0) { App.showToast('Введите количество', 'warning'); return; }
        const p = Admin.getProfile();
        p.tishara = (p.tishara || 0) + amount;
        if (!p.tisharaHistory) p.tisharaHistory = [];
        p.tisharaHistory.unshift({ type: reason, label: reason, value: amount, date: new Date().toISOString().split('T')[0] });
        Admin.saveProfile(p);
        document.getElementById('adminTisharaAmount').value = '';
        document.getElementById('adminTisharaReason').value = '';
        Admin.logAction('TISHARA', `+${amount}`);
        App.showToast(`+${amount} TISHARA ✦`, 'success');
        Admin.render(); Admin.syncProfile();
    }

    function quickTishara(amount) {
        const p = Admin.getProfile();
        p.tishara = (p.tishara || 0) + amount;
        if (!p.tisharaHistory) p.tisharaHistory = [];
        p.tisharaHistory.unshift({ type: 'Бонус', label: 'Бонус от админа', value: amount, date: new Date().toISOString().split('T')[0] });
        Admin.saveProfile(p);
        Admin.logAction('TISHARA', `+${amount}`);
        App.showToast(`+${amount} TISHARA ✦`, 'success');
        Admin.render(); Admin.syncProfile();
    }

    function setUserLevel() {
        const level = parseInt(document.getElementById('adminSetLevel')?.value);
        if (!level || level < 1 || level > 10) { App.showToast('1-10', 'warning'); return; }
        const p = Admin.getProfile(); p.level = level; Admin.saveProfile(p);
        Admin.logAction('Уровень', `→ ${level}`);
        App.showToast(`Уровень: ${level}`, 'success');
        Admin.render(); Admin.syncProfile();
    }

    function toggleVerify() {
        const p = Admin.getProfile(); p.verified = !p.verified; Admin.saveProfile(p);
        Admin.logAction(p.verified ? 'Верификация' : 'Снятие');
        App.showToast(p.verified ? '✅' : 'Снята', 'success');
        Admin.render(); Admin.syncProfile();
    }

    Admin.registerTab('users', renderUsersTab);
    Admin.addTisharaToUser = addTishara;
    Admin.quickTishara = quickTishara;
    Admin.setUserLevel = setUserLevel;
    Admin.toggleVerify = toggleVerify;
})(Admin);