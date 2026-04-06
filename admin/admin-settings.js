((Admin) => {
    function renderTab(c) {
        const s = Admin.getSiteSettings();
        const p = Admin.getProfile();
        const discounts = p.discounts || [];
        c.innerHTML = `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
                <div class="admin-card">
                    <h3 class="admin-card__title" style="margin-bottom:14px;">🎨 Общие</h3>
                    <div class="admin-form-group"><label class="admin-form-label">Название</label><input type="text" class="input" id="sName" value="${s.siteName || 'TISH STORE'}"></div>
                    <div class="admin-form-group"><label class="admin-form-label">SEO Title</label><input type="text" class="input" id="sSeoTitle" value="${s.seoTitle || ''}"></div>
                    <div class="admin-form-group"><label class="admin-form-label">SEO Description</label><textarea class="textarea" id="sSeoDesc" rows="2">${s.seoDescription || ''}</textarea></div>
                    <button class="btn btn-primary btn-sm" onclick="Admin.saveSiteSettingsForm()">💾 Сохранить</button>
                </div>
                <div class="admin-card">
                    <h3 class="admin-card__title" style="margin-bottom:14px;">🎫 Промокоды</h3>
                    <div style="display:flex;gap:8px;margin-bottom:12px;">
                        <input type="text" class="input" id="promoName" placeholder="Название" style="flex:1;">
                        <input type="number" class="input" id="promoPercent" placeholder="%" style="width:60px;">
                        <button class="btn btn-primary btn-sm" onclick="Admin.createPromo()">+</button>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px;">
                        ${[5, 10, 15, 20, 25, 50].map(v => `<button class="btn btn-ghost btn-sm" onclick="Admin.quickGift(${v})" style="font-size:0.72rem;">+${v}%</button>`).join('')}
                    </div>
                    <h4 style="font-size:0.85rem;font-weight:700;margin-bottom:8px;">Активные (${discounts.filter(d => d.active).length})</h4>
                    ${discounts.length === 0 ? '<p class="admin-empty-text">Нет</p>' : discounts.map(d => `
                        <div class="admin-list__item" style="padding:8px 0;">
                            <div style="width:36px;height:36px;border-radius:8px;background:linear-gradient(135deg,var(--purple-500),var(--magenta-500));color:white;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:0.75rem;">${d.percent}%</div>
                            <div style="flex:1;margin-left:8px;"><div style="font-weight:700;font-size:0.82rem;">${d.name}</div><div style="font-size:0.68rem;color:var(--color-muted);">${d.code || '—'} • ${d.active ? '✅' : '❌'}</div></div>
                            <button class="admin-table-btn admin-table-btn--danger" onclick="Admin.removeGift(${d.id})">${Admin.ic('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>')}</button>
                        </div>`).join('')}
                </div>
            </div>`;
    }

    function saveSite() {
        Admin.saveSiteSettings({ siteName: document.getElementById('sName')?.value, seoTitle: document.getElementById('sSeoTitle')?.value, seoDescription: document.getElementById('sSeoDesc')?.value });
        Admin.logAction('Настройки'); App.showToast('Сохранено!', 'success');
    }

    function createPromo() {
        const name = document.getElementById('promoName')?.value?.trim();
        const percent = parseInt(document.getElementById('promoPercent')?.value);
        if (!name || !percent) { App.showToast('Заполните', 'warning'); return; }
        addGift(name, percent);
        document.getElementById('promoName').value = '';
        document.getElementById('promoPercent').value = '';
    }

    function quickGift(percent) {
        addGift(`Скидка ${percent}%`, percent, 'ADMIN-' + percent + '-' + Math.random().toString(36).substr(2, 4).toUpperCase());
    }

    function addGift(name, percent, code) {
        code = code || 'GIFT-' + Math.random().toString(36).substr(2, 5).toUpperCase();
        const p = Admin.getProfile(); if (!p.discounts) p.discounts = [];
        p.discounts.push({ id: Date.now(), name, percent, source: 'Администратор', active: true, code });
        Admin.saveProfile(p); Admin.logAction('Подарок', `${name} (${percent}%)`);
        App.showToast(`"${name}" — ${code}`, 'success');
        Admin.render(); Admin.syncProfile();
    }

    function removeGift(id) {
        const p = Admin.getProfile(); if (p.discounts) p.discounts = p.discounts.filter(d => d.id !== id);
        Admin.saveProfile(p); App.showToast('Удалено', 'info');
        Admin.render(); Admin.syncProfile();
    }

    Admin.registerTab('settings', renderTab);
    Admin.saveSiteSettingsForm = saveSite;
    Admin.createPromo = createPromo;
    Admin.quickGift = quickGift;
    Admin.removeGift = removeGift;
})(Admin);