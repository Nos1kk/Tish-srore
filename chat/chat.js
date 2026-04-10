/* =====================================================
   TISH STORE — CHAT MODULE v6 (All Bugs Fixed)
   Fixes:
   1. Реакции не смещаются (правильное позиционирование)
   2. После отзыва можно писать (инпут не блокируется)
   3. FAQ панель скрываемая с кнопкой-подсказкой
   4. callAdmin отправляет уведомление админу на сервер
   5. Удаление чатов
   6. Архив чатов
   7. Пересланные сообщения с меткой "Переслано"
===================================================== */

const Chat = (() => {
  let activeChatId = null;
  let isRecording = false;
  let recordingTimer = null;
  let recordingSeconds = 0;
  let mediaRecorder = null;
  let audioChunks = [];
  let attachments = [];
  let _noAutoScroll = false;
  let faqPanelOpen = true; // FAQ panel state
  // ===== CONTEXT MENU =====
  let replyingTo = null;
  let selectedMessages = new Set();
  let pinnedMessages = [];
  let _pinnedChats = JSON.parse(localStorage.getItem('tish_pinned_chats') || '["support"]');

  function _withScrollLock(fn) {
    const c = document.getElementById('chatMessages');
    if (!c) { try { fn(); } catch(e) {} return; }
    const saved = c.scrollTop;
    _noAutoScroll = true;
    try { fn(); } catch(e) {}
    c.scrollTop = saved;
    requestAnimationFrame(() => { c.scrollTop = saved; });
    [30, 80, 150, 300, 500].forEach(t =>
      setTimeout(() => { if (c) c.scrollTop = saved; }, t)
    );
    setTimeout(() => { _noAutoScroll = false; }, 600);
  }

  // ===== SVG ICONS =====
  const IC = {
    fire: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f97316" stroke-width="2"><path d="M12 22c-4.97 0-9-2.69-9-6 0-4 5-11 9-14 4 3 9 10 9 14 0 3.31-4.03 6-9 6z"/></svg>',
    rocket: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#8b5cf6" stroke-width="2"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#d946ef" stroke-width="2"><path d="M12 2l2.09 6.26L20 10.27l-4.74 3.74L16.18 22 12 18.56 7.82 22l.92-7.99L4 10.27l5.91-1.01z"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#22c55e" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>',
    alert: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#ef4444" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#8b5cf6" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    file: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    image: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/></svg>',
    invoice: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    money: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#22c55e" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    gift: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#d946ef" stroke-width="2"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/></svg>',
    support: '<span class="support-neon-t">T</span>',
    clock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f59e0b" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f97316" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    star: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f59e0b" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#ec4899" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
    thumbsUp: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#3b82f6" stroke-width="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    forward: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 14 20 9 15 4"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/></svg>',
    archive: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    unarchive: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><polyline points="10 16 12 14 14 16"/><line x1="12" y1="14" x2="12" y2="21"/></svg>',
    chevronDown: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>',
    bellRing: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/><circle cx="18" cy="8" r="3" fill="#ef4444" stroke="none"/></svg>'
  };

  // ===== REACTIONS =====
  const REACTIONS = [
    { emoji: IC.heart, name: 'heart', label: 'Love' },
    { emoji: IC.thumbsUp, name: 'thumbsUp', label: 'Like' },
    { emoji: IC.fire, name: 'fire', label: 'Fire' },
    { emoji: IC.sparkle, name: 'sparkle', label: 'Wow' },
    { emoji: IC.check, name: 'check', label: 'Done' }
  ];

  // ===== FAQ =====
  const FAQ_ITEMS = [
    { q: 'Как оформить заказ?', a: 'Выберите товар в каталоге, нажмите "Заказать", внесите предоплату 30% и ожидайте начала работы.' },
    { q: 'Сколько стоит работа?', a: 'Цены указаны на карточках товаров. Точная стоимость зависит от сложности.' },
    { q: 'Какие сроки?', a: 'Стандарт: 3-7 дней. Для срочных заказов есть приоритетная обработка.' },
    { q: 'Как оплатить?', a: 'Оплата в чате заказа. Админ выставит счёт после выполнения.' },
    { q: 'Возврат денег?', a: 'Возврат предоплаты возможен до начала работы. После — индивидуально.' },
    { q: 'Как получить скидку?', a: 'Через TISHARA бонусы, реферальную программу, или подписку Tishara Club.' }
  ];

  // ===== STORAGE =====
  function getMessages(chatId) {
    const data = localStorage.getItem('chat_' + chatId);
    return data ? JSON.parse(data) : [];
  }

  function saveMessages(chatId, msgs) {
    localStorage.setItem('chat_' + chatId, JSON.stringify(msgs));
    // Sync to server
    if (typeof Storage !== 'undefined' && Storage.set) {
      Storage.set('chat_' + chatId, msgs);
    }
  }

  function formatTime(date) {
    if (!(date instanceof Date)) date = new Date(date);
    return date.getHours().toString().padStart(2,'0') + ':' +
      date.getMinutes().toString().padStart(2,'0');
  }

  // ===== ARCHIVE & DELETE =====
  function getArchivedChats() {
    const data = localStorage.getItem('tish_archived_chats');
    return data ? JSON.parse(data) : [];
  }

  function saveArchivedChats(list) {
    localStorage.setItem('tish_archived_chats', JSON.stringify(list));
    if (typeof Storage !== 'undefined' && Storage.set) {
      Storage.set('tish_archived_chats', list);
    }
  }

  function archiveChat(chatId) {
    const archived = getArchivedChats();
    if (!archived.includes(chatId)) {
      archived.push(chatId);
      saveArchivedChats(archived);
    }
    if (activeChatId === chatId) {
      activeChatId = null;
      const w = document.getElementById('chatWindow');
      if (w) {
        w.innerHTML = `<div class="chat-window--empty"><div class="chat-empty">
          <div class="chat-empty__icon">${IC.chat}</div>
          <h3 class="chat-empty__title">Чат в архиве</h3>
          <p class="chat-empty__desc">Выберите другой чат</p>
        </div></div>`;
      }
    }
    renderChatList();
    App.showToast('Чат перемещён в архив', 'info');
  }

  function unarchiveChat(chatId) {
    const archived = getArchivedChats().filter(id => id !== chatId);
    saveArchivedChats(archived);
    renderChatList();
    App.showToast('Чат восстановлен из архива', 'success');
  }
  function togglePinChat(chatId) {
    if (chatId === 'support') {
        App.showToast('Чат с поддержкой всегда закреплён', 'info');
        return;
    }
    const MAX_PINNED = 3; // максимум 3 закреплённых
    
    if (_pinnedChats.includes(chatId)) {
        // Открепляем
        _pinnedChats = _pinnedChats.filter(id => id !== chatId);
        App.showToast('Чат откреплён', 'info');
    } else {
        // Проверяем лимит (support не считаем)
        const userPinned = _pinnedChats.filter(id => id !== 'support');
        if (userPinned.length >= MAX_PINNED - 1) { // -1 т.к. support всегда есть
        App.showToast('Можно закрепить максимум 3 чата', 'warning');
        return;
        }
        _pinnedChats.push(chatId);
        App.showToast('Чат закреплён', 'success');
    }
    
    // Гарантируем что support всегда в списке
    if (!_pinnedChats.includes('support')) {
        _pinnedChats.unshift('support');
    }
    
    localStorage.setItem('tish_pinned_chats', JSON.stringify(_pinnedChats));
    Storage.set('tish_pinned_chats', _pinnedChats);
    renderChatList();
    }

  function deleteChat(chatId) {
    if (!confirm('Удалить чат? Это действие нельзя отменить.')) return;
    // Remove messages
    localStorage.removeItem('chat_' + chatId);
    localStorage.removeItem('chat_pinned_' + chatId);
    if (typeof Storage !== 'undefined' && Storage.remove) {
      Storage.remove('chat_' + chatId);
    }
    // Remove from archived
    const archived = getArchivedChats().filter(id => id !== chatId);
    saveArchivedChats(archived);

    if (activeChatId === chatId) {
      activeChatId = null;
      const w = document.getElementById('chatWindow');
      if (w) {
        w.innerHTML = `<div class="chat-window--empty"><div class="chat-empty">
          <div class="chat-empty__icon">${IC.chat}</div>
          <h3 class="chat-empty__title">Выберите чат</h3>
          <p class="chat-empty__desc">Чат удалён</p>
        </div></div>`;
      }
    }
    renderChatList();
    App.showToast('Чат удалён', 'info');
  }

  const STATUS_LABELS = {
    'pending_prepayment':'Ожидает предоплату','prepaid':'Предоплачен',
    'in_progress':'В работе','invoice_sent':'Выставлен счёт',
    'paid':'Оплачен','completed':'Завершён'
  };
  const STATUS_COLORS = {
    'prepaid':'#3b82f6','in_progress':'#8b5cf6',
    'invoice_sent':'#f59e0b','paid':'#22c55e','completed':'#16a34a'
  };

  function getMessagePreview(msg) {
    if (!msg) return '';
    const t = (msg.text || '').replace(/<[^>]*>/g, '');
    if (msg.forwarded) return '↪ ' + t.slice(0, 40);
    if (msg.type === 'text') return t.slice(0, 50);
    if (msg.type === 'file') return '📎 Файл';
    if (msg.type === 'image') return '🖼 Фото';
    if (msg.type === 'voice') return '🎙 Голосовое';
    if (msg.type === 'invoice') return '💰 Счёт $' + msg.invoiceAmount;
    if (msg.type === 'system') return t.slice(0, 50);
    return t.slice(0, 50);
  }

  // ===== GET CHATS =====
  function getChats() {
    const orders = JSON.parse(localStorage.getItem('tish_orders') || '[]');
    const chats = [];
    const archived = getArchivedChats();

    orders.forEach(order => {
      if (order.chatId && order.status !== 'pending_prepayment') {
        const messages = getMessages(order.chatId);
        if (messages.length === 0) {
          messages.push({
            id: 1, from: 'admin', type: 'text',
            text: order.isUrgent
              ? 'СРОЧНЫЙ ЗАКАЗ! Описание: "' + (order.urgentDescription || order.productName) + '". Сроки: ' + (order.urgentDeadline || 'Не указаны') + '. Ожидайте ответа администратора.'
              : 'Здравствуйте! Заказ ' + order.id + ' (' + order.productName + ') принят. Предоплата $' + order.prepayment + ' получена. Ожидайте ответа администратора.',
            time: formatTime(new Date(order.prepaidAt || order.createdAt)),
            reactions: {}
          });
          saveMessages(order.chatId, messages);
        }
        const lastMsg = messages[messages.length - 1];
        const unread = messages.filter(m => m.from === 'admin' && !m.read).length;
        chats.push({
          id: order.chatId, type: 'order', orderId: order.id,
          orderName: order.productName,
          orderGradient: order.productGradient || 'linear-gradient(135deg,var(--purple-500),var(--magenta-500))',
          orderStatus: order.status, orderPrice: order.price,
          orderPrepayment: order.prepayment,
          isUrgent: order.isUrgent || false,
          isArchived: archived.includes(order.chatId),
          adminName: 'Администратор',
          lastMessage: getMessagePreview(lastMsg),
          lastTime: lastMsg ? lastMsg.time : '',
          unread, online: true, messages
        });
      }
    });

    // Support chat — нельзя архивировать и удалять
    const supportMsgs = getMessages('support');
    if (supportMsgs.length === 0) {
      supportMsgs.push({ id: 1, from: 'admin', type: 'text', text: 'Добро пожаловать в поддержку Tish Team! Выберите вопрос ниже или позовите администратора.', time: '09:00', reactions: {} });
      supportMsgs.push({ id: 2, from: 'system', type: 'system', text: 'Ответ администратора приходит в течение 12 часов', time: '09:00' });
      saveMessages('support', supportMsgs);
    }
    const lastS = supportMsgs[supportMsgs.length - 1];
    chats.push({
      id: 'support', type: 'support', orderId: null,
      orderName: 'Поддержка', orderGradient: 'linear-gradient(135deg,#06b6d4,#8b5cf6)',
      orderStatus: null, isUrgent: false, isArchived: false,
      adminName: 'Tish Team',
      lastMessage: getMessagePreview(lastS), lastTime: lastS ? lastS.time : '',
      unread: 0, online: true, messages: supportMsgs
    });

    chats.sort((a, b) => (a.isUrgent && !b.isUrgent) ? -1 : (!a.isUrgent && b.isUrgent) ? 1 : 0);
    return chats;
  }

  // ===== RENDER =====
  function render() {
    const page = document.getElementById('chatPage');
    if (!page) return;
    page.innerHTML = `
      <div class="chat-list" id="chatList">
        <div class="chat-list__header">
          <h2 class="chat-list__title">${IC.chat} Чаты</h2>
          <div class="chat-list__tabs">
            <button class="chat-list__tab active" onclick="Chat._setListTab('active',this)">Активные</button>
            <button class="chat-list__tab" onclick="Chat._setListTab('archive',this)">Архив</button>
          </div>
          <div class="chat-list__search">
            <svg class="chat-list__search-icon" viewBox="0 0 24 24" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" class="chat-list__search-input" placeholder="Поиск..." oninput="Chat.filterChats(this.value)">
          </div>
        </div>
        <div class="chat-list__items" id="chatListItems"></div>
      </div>
      <div class="chat-window" id="chatWindow">
        <div class="chat-window--empty">
          <div class="chat-empty">
            <div class="chat-empty__icon">${IC.chat}</div>
            <h3 class="chat-empty__title">Выберите чат</h3>
            <p class="chat-empty__desc">Чаты создаются после оплаты предоплаты</p>
          </div>
        </div>
      </div>`;
    renderChatList();
    const chats = getChats();
    if (activeChatId && chats.find(c => c.id === activeChatId)) openChat(activeChatId);
    else if (chats.length > 0) openChat(chats[0].id);
  }

  let _currentTab = 'active';

  function _setListTab(tab, btn) {
    _currentTab = tab;
    document.querySelectorAll('.chat-list__tab').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderChatList();
  }

  function renderChatList(filter) {
    const c = document.getElementById('chatListItems');
    if (!c) return;
    let chats = getChats();
    if (filter) {
      const q = filter.toLowerCase();
      chats = chats.filter(ch => ch.orderName.toLowerCase().includes(q));
    }

    // Фильтр по табу
    const isArchiveTab = _currentTab === 'archive';
    let filtered = chats.filter(ch => ch.type === 'support' ? !isArchiveTab : ch.isArchived === isArchiveTab);

    // Сортировка: закреплённые сверху
    filtered.sort((a, b) => {
    const aPinned = _pinnedChats.includes(a.id);
    const bPinned = _pinnedChats.includes(b.id);
    if (aPinned && !bPinned) return -1;
    if (!aPinned && bPinned) return 1;
    // Среди закреплённых — support первым
    if (aPinned && bPinned) {
        if (a.id === 'support') return -1;
        if (b.id === 'support') return 1;
    }
    return 0;
    });
    
    if (filtered.length === 0) {
      c.innerHTML = `<div style="padding:40px 20px;text-align:center;color:var(--color-muted);">
        ${isArchiveTab ? 'Архив пуст' : 'Нет активных чатов'}
      </div>`;
      return;
    }

    c.innerHTML = filtered.map(chat => {
      const sc = STATUS_COLORS[chat.orderStatus] || '#6b7280';
      const sl = STATUS_LABELS[chat.orderStatus] || '';
      const canManage = chat.type !== 'support';
      return `<div class="chat-item ${activeChatId===chat.id?'active':''} 
        ${chat.isUrgent?'chat-item--urgent':''} 
        ${chat.isArchived?'chat-item--archived':''} 
        ${_pinnedChats.includes(chat.id)?'chat-item--pinned':''}" 
        onclick="Chat.openChat('${chat.id}')">
        ${_pinnedChats.includes(chat.id) ? '<div class="chat-item__pin-indicator"></div>' : ''}
        <div class="chat-item__avatar" style="background:${chat.isUrgent?'linear-gradient(135deg,#ef4444,#f97316)':chat.orderGradient}">
          ${chat.isUrgent ? IC.bolt : chat.type==='support' ? IC.support : '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/></svg>'}
          ${chat.online?'<span class="chat-item__online"></span>':''}
        </div>
        <div class="chat-item__info">
          <div class="chat-item__name">${chat.isUrgent?'<span class="chat-urgent-badge">СРОЧНО</span> ':''}${chat.type==='support'?'Tish Team':chat.orderName}</div>
          <div class="chat-item__preview">${chat.lastMessage}</div>
          ${sl?`<div style="font-size:0.65rem;color:${sc};font-weight:600;margin-top:2px;">${sl}</div>`:''}
        </div>
        <div class="chat-item__meta">
          <div class="chat-item__time">${chat.lastTime}</div>
          ${chat.unread>0?`<span class="chat-item__unread">${chat.unread}</span>`:''}
        </div>
        ${canManage ? `<div class="chat-item__actions" onclick="event.stopPropagation()">
        ${chat.isArchived
            ? `<button class="chat-item__action-btn" title="Из архива" onclick="Chat.unarchiveChat('${chat.id}')">${IC.unarchive}</button>`
            : `<button class="chat-item__action-btn" title="В архив" onclick="Chat.archiveChat('${chat.id}')">${IC.archive}</button>`
        }
        <button class="chat-item__action-btn ${_pinnedChats.includes(chat.id) ? 'chat-item__action-btn--active' : ''}" 
            title="${_pinnedChats.includes(chat.id) ? 'Открепить' : 'Закрепить'}" 
            onclick="Chat.togglePinChat('${chat.id}')">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="${_pinnedChats.includes(chat.id) ? '#8b5cf6' : 'none'}" stroke="${_pinnedChats.includes(chat.id) ? '#8b5cf6' : 'currentColor'}" stroke-width="2">
            <path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4.76z"/>
            </svg>
        </button>
        </div>` : ''}
      </div>`;
    }).join('');
  }

  function filterChats(q) { renderChatList(q); }

  // ===== OPEN CHAT =====
  function openChat(chatId) {
    activeChatId = chatId;
    const chats = getChats();
    const chat = chats.find(c => c.id === chatId);
    if (!chat) return;
    const messages = getMessages(chatId);
    messages.forEach(m => { if (m.from === 'admin') m.read = true; });
    saveMessages(chatId, messages);
    renderChatList();
    updateChatBadge();

    const w = document.getElementById('chatWindow');
    const orders = JSON.parse(localStorage.getItem('tish_orders') || '[]');
    const order = orders.find(o => o.chatId === chatId);
    const isSupportChat = chat.type === 'support';
    const isCompleted = order && order.status === 'completed';
    const hasReviewed = order && order.reviewed;

    w.innerHTML = `
      <div class="chat-window__header">
        <button class="chat-back-btn" onclick="Chat.showChatList()" style="display:none;margin-right:8px;">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="chat-window__avatar" style="background:${chat.isUrgent?'linear-gradient(135deg,#ef4444,#f97316)':chat.orderGradient}">
          ${chat.isUrgent ? IC.bolt : '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/></svg>'}
        </div>
        <div class="chat-window__info">
          <div class="chat-window__name">${isSupportChat?'Tish Team':chat.adminName}</div>
          <div class="chat-window__status"><span class="chat-window__status-dot"></span>${isSupportChat?'Поддержка':'Онлайн'}</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          ${chat.orderId?`<span class="chat-window__order-tag">${chat.orderId}</span>`:''}
        </div>
      </div>
      ${chat.orderStatus==='invoice_sent'?renderInvoiceBanner(chat,order):''}
      ${order&&order.isUrgent&&order.status==='prepaid'&&!order.urgentPrepaid?renderUrgentPrepayBanner(order):''}
      <div class="chat-messages" id="chatMessages"></div>
      ${isSupportChat ? renderFaqToggle() + renderFaqPanelHTML() : ''}
      ${isCompleted && !hasReviewed ? renderReviewPrompt(order) : ''}
      ${isCompleted && hasReviewed ? renderReviewDone() : ''}
      <div class="chat-input" id="chatInput">
        <div class="chat-input__attachments" id="chatAttachments"></div>
        <div class="chat-input__recording" id="chatRecording" style="display:none;">
          <div class="chat-input__recording-dot"></div>
          <div class="chat-input__recording-time" id="recordingTime">0:00</div>
          <button class="chat-input__recording-cancel" onclick="Chat.cancelRecording()">Отмена</button>
          <button class="btn btn-primary btn-sm" onclick="Chat.stopRecording()" style="padding:6px 14px;">Отправить</button>
        </div>
        <div class="chat-input__row" id="chatInputRow">
          <div class="chat-input__actions">
            <button class="chat-input__action-btn" data-tooltip="Фото" style="position:relative;">
              ${IC.image}
              <input type="file" multiple accept="image/*,.png,.jpg,.jpeg,.gif,.webp,.svg,.bmp" onchange="Chat.addImages(this)" style="position:absolute;inset:0;opacity:0;cursor:pointer;">
            </button>
            <button class="chat-input__action-btn" data-tooltip="Файл" style="position:relative;">
              ${IC.file}
              <input type="file" multiple accept="*/*" onchange="Chat.addFiles(this)" style="position:absolute;inset:0;opacity:0;cursor:pointer;">
            </button>
            <button class="chat-input__action-btn ${isRecording?'chat-input__action-btn--recording':''}" data-tooltip="Голосовое" onclick="Chat.toggleRecording()" id="voiceBtn">
              ${IC.mic}
            </button>
          </div>
          <textarea class="chat-input__field" id="chatTextField" placeholder="Сообщение..." rows="1" onkeydown="Chat.handleKey(event)" oninput="Chat.autoResize(this)"></textarea>
          <button class="chat-input__send" onclick="Chat.sendMessage()">
            <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          </button>
        </div>
      </div>`;

    renderMessages(chatId);
    renderPinnedBar();

    // Восстанавливаем состояние FAQ панели
    const faqPanel = document.getElementById('chatFaqPanel');
    const faqToggle = document.getElementById('chatFaqToggle');
    if (faqPanel && faqToggle) {
      if (!faqPanelOpen) {
        faqPanel.classList.add('chat-faq-panel--hidden');
        faqToggle.classList.remove('chat-faq-toggle--open');
      } else {
        faqToggle.classList.add('chat-faq-toggle--open');
      }
    }

    if (window.innerWidth <= 768) {
      const list = document.getElementById('chatList');
      if (list) list.style.display = 'none';
      w.style.display = 'flex';
      const backBtn = w.querySelector('.chat-back-btn');
      if (backBtn) backBtn.style.display = 'block';
    }
  }

  // ===== REVIEW PROMPT =====
  function renderReviewPrompt(order) {
    return `<div class="chat-review-prompt" id="chatReviewPrompt">
      <div class="chat-review-prompt__title">${IC.star} Заказ завершён!</div>
      <div class="chat-review-prompt__desc">Вы можете оставить отзыв о товаре (по желанию)</div>
      <button class="chat-review-prompt__btn" onclick="Chat.openReviewFromChat('${order.id}')">
        ${IC.star} Оставить отзыв
      </button>
    </div>`;
  }

  function renderReviewDone() {
    return `<div class="chat-review-done">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#16a34a" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
      Спасибо за ваш отзыв!
    </div>`;
  }

  function openReviewFromChat(orderId) {
    try {
      const orders = JSON.parse(localStorage.getItem('tish_orders') || '[]');
      const order = orders.find(o => o.id === orderId);
      if (!order) { App.showToast('Заказ не найден', 'error'); return; }
      if (typeof Profile !== 'undefined' && Profile.openWriteReview) {
        Profile.openWriteReview(order.productId || '', order.productName || 'Товар', order.id);
      } else {
        App.showToast('Перейдите в профиль для отзыва', 'info');
      }
    } catch(e) {
      console.warn('openReviewFromChat error:', e);
    }
  }

  // ===== FAQ PANEL — с кнопкой-подсказкой =====
  function renderFaqToggle() {
    return `<div class="chat-faq-toggle chat-faq-toggle--open" id="chatFaqToggle" onclick="Chat.toggleFaqPanel()">
      <span class="chat-faq-toggle__label">${IC.support} Частые вопросы и помощь</span>
      <span class="chat-faq-toggle__arrow">${IC.chevronDown}</span>
    </div>`;
  }

  function renderFaqPanelHTML() {
    return `<div class="chat-faq-panel" id="chatFaqPanel">
      <div class="chat-faq-panel__items">
        ${FAQ_ITEMS.map((item, i) => `<button class="chat-faq-btn" onclick="Chat.askFaq(${i})">${item.q}</button>`).join('')}
      </div>
      <button class="chat-faq-call-admin" onclick="Chat.callAdmin()">
        ${IC.bellRing} Позвать администратора
      </button>
      <div class="chat-faq-notice">${IC.clock} Ответ администратора в течение 12 часов</div>
    </div>`;
  }

  function toggleFaqPanel() {
    faqPanelOpen = !faqPanelOpen;
    const panel = document.getElementById('chatFaqPanel');
    const toggle = document.getElementById('chatFaqToggle');
    if (panel) panel.classList.toggle('chat-faq-panel--hidden', !faqPanelOpen);
    if (toggle) toggle.classList.toggle('chat-faq-toggle--open', faqPanelOpen);
  }

  function askFaq(index) {
    const faq = FAQ_ITEMS[index];
    if (!faq || activeChatId !== 'support') return;
    const msgs = getMessages('support');
    msgs.push({ id: Date.now(), from: 'user', type: 'text', text: faq.q, time: formatTime(new Date()), reactions: {} });
    saveMessages('support', msgs);
    renderMessages('support');
    setTimeout(() => {
      const m2 = getMessages('support');
      m2.push({ id: Date.now() + 1, from: 'admin', type: 'text', text: faq.a, time: formatTime(new Date()), read: false, reactions: {} });
      saveMessages('support', m2);
      renderMessages('support');
      renderChatList();
    }, 600);
  }

  // ===== FIX: callAdmin — теперь отправляет реальное уведомление =====
  function callAdmin() {
    if (activeChatId !== 'support') return;
    const msgs = getMessages('support');
    const profile = JSON.parse(localStorage.getItem('tish_profile') || '{}');
    const userName = profile.name || 'Пользователь';

    msgs.push({
      id: Date.now(),
      from: 'user',
      type: 'text',
      text: '🔔 Хочу связаться с администратором',
      time: formatTime(new Date()),
      reactions: {}
    });
    msgs.push({
      id: Date.now() + 1,
      from: 'system',
      type: 'system',
      text: 'Уведомление отправлено администратору. Ожидайте ответа.'
    });
    saveMessages('support', msgs);
    renderMessages('support');
    renderChatList();

    // Отправляем уведомление на сервер в admin log
    try {
      fetch('/api/admin/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'call_admin',
          details: `Пользователь "${userName}" запросил помощь администратора в чате поддержки`,
          chatId: 'support',
          timestamp: new Date().toISOString()
        })
      }).catch(() => {});
    } catch(e) {}

    // Сохраняем в localStorage для админ-панели
    const adminNotifs = JSON.parse(localStorage.getItem('tish_admin_notifications') || '[]');
    adminNotifs.unshift({
      id: Date.now(),
      type: 'call_admin',
      user: userName,
      chatId: 'support',
      message: `Пользователь "${userName}" зовёт администратора`,
      time: new Date().toISOString(),
      read: false
    });
    localStorage.setItem('tish_admin_notifications', JSON.stringify(adminNotifs));
    if (typeof Storage !== 'undefined' && Storage.set) {
      Storage.set('tish_admin_notifications', adminNotifs);
    }

    App.showToast('Уведомление отправлено администратору!', 'success');
  }

  // ===== FIX: REACTIONS — правильное позиционирование =====
  function toggleReactionMenu(msgId) {
    const existing = document.getElementById('reactionMenu_' + msgId);
    if (existing) { existing.remove(); return; }
    document.querySelectorAll('.chat-reaction-menu').forEach(m => m.remove());

    const msgEl = document.querySelector(`[data-msg-id="${msgId}"]`);
    if (!msgEl) return;

    const menu = document.createElement('div');
    menu.className = 'chat-reaction-menu';
    menu.id = 'reactionMenu_' + msgId;
    menu.innerHTML = REACTIONS.map(r =>
      `<button class="chat-reaction-btn" onclick="Chat.addReaction(${msgId},'${r.name}')" title="${r.label}">${r.emoji}</button>`
    ).join('');

    // FIX: добавляем меню в .chat-msg__content, а не в .chat-msg
    const content = msgEl.querySelector('.chat-msg__content');
    if (content) {
      content.appendChild(menu);
    }

    setTimeout(() => menu.classList.add('chat-reaction-menu--visible'), 10);

    // Закрываем при клике вне
    const closeHandler = (e) => {
      if (!menu.contains(e.target) && !e.target.closest('.chat-msg__react-btn')) {
        menu.classList.remove('chat-reaction-menu--visible');
        setTimeout(() => menu.remove(), 200);
        document.removeEventListener('click', closeHandler);
      }
    };
    setTimeout(() => document.addEventListener('click', closeHandler), 50);
  }

  function addReaction(msgId, reactionName) {
    if (!activeChatId) return;
    _withScrollLock(() => {
      const msgs = getMessages(activeChatId);
      const msg = msgs.find(m => m.id === msgId);
      if (!msg) return;
      if (!msg.reactions) msg.reactions = {};
      if (msg.reactions[reactionName]) {
        delete msg.reactions[reactionName];
      } else {
        msg.reactions[reactionName] = true;
      }
      saveMessages(activeChatId, msgs);
      document.querySelectorAll('.chat-reaction-menu').forEach(m => m.remove());
      renderMessages(activeChatId);
    });
  }

  function renderReactions(msg) {
    if (!msg.reactions) return '';
    const keys = Object.keys(msg.reactions).filter(k => msg.reactions[k]);
    if (keys.length === 0) return '';
    return `<div class="chat-msg__reactions">${keys.map(k => {
      const r = REACTIONS.find(x => x.name === k);
      return r ? `<span class="chat-msg__reaction" onclick="Chat.addReaction(${msg.id},'${k}')">${r.emoji}</span>` : '';
    }).join('')}</div>`;
  }

  // ===== RENDER MESSAGES =====
  function renderMessages(chatId) {
    const container = document.getElementById('chatMessages');
    if (!container) return;
    const wasAtBottom = (container.scrollHeight - container.scrollTop - container.clientHeight) < 80;
    const savedScroll = container.scrollTop;
    const messages = getMessages(chatId);
    container.innerHTML = '<div class="chat-date-sep">Сегодня</div>' +
      messages.map(msg => renderMessage(msg)).join('');

    if (_noAutoScroll) {
      container.scrollTop = savedScroll;
      requestAnimationFrame(() => { container.scrollTop = savedScroll; });
    } else if (wasAtBottom) {
      scrollToBottom();
    } else {
      container.scrollTop = savedScroll;
    }
  }

  function renderMessage(msg) {
    const isUser = msg.from === 'user';
    const cls = isUser ? 'chat-msg--user' : 'chat-msg--admin';
    const isSelected = selectedMessages.has(msg.id);
    let content = '';

    // Reply quote
    let replyHtml = '';
    if (msg.replyTo) {
      const allMsgs = getMessages(activeChatId);
      const original = allMsgs.find(m => m.id === msg.replyTo);
      if (original) {
        const replyName = original.from === 'user' ? 'Вы' : 'Администратор';
        const replyText = (original.text || 'Медиа').replace(/<[^>]*>/g, '').slice(0, 60);
        replyHtml = `<div class="chat-msg__reply" onclick="Chat.scrollToMessage(${msg.replyTo})">
          <div class="chat-msg__reply-name">${replyName}</div>
          <div class="chat-msg__reply-text">${escapeHtml(replyText)}</div>
        </div>`;
      }
    }

    // FIX: Forwarded label с иконкой
    let forwardedHtml = '';
    if (msg.forwarded) {
      forwardedHtml = `<div class="chat-msg__forwarded">${IC.forward} Переслано</div>`;
    }

    switch (msg.type) {
      case 'text':
        content = `${replyHtml}${forwardedHtml}<div class="chat-msg__bubble">${escapeHtml(msg.text)}</div>`;
        break;
      case 'file':
        content = `${replyHtml}${forwardedHtml}<div class="chat-msg__file" onclick="Chat.openFilePreview('${escapeHtml(msg.fileName||'Файл')}','${msg.fileData||''}')">
          <div class="chat-msg__file-icon">${IC.file}</div>
          <div class="chat-msg__file-info"><div class="chat-msg__file-name">${msg.fileName||'Файл'}</div><div class="chat-msg__file-size">${msg.fileSize||''}</div></div>
        </div>`;
        break;
      case 'image':
        content = `${replyHtml}${forwardedHtml}<div class="chat-msg__image" onclick="Chat.openImagePreview('${msg.imageData||''}')">
          ${msg.imageData ? `<img src="${msg.imageData}" alt="Фото">` : `<div class="chat-msg__image-placeholder">${IC.image}</div>`}
        </div>`;
        break;
      case 'voice':
        content = `${replyHtml}<div class="chat-msg__bubble chat-msg__voice">
          <button class="chat-msg__voice-btn" onclick="Chat.playVoice(this,'${msg.audioData||''}')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          </button>
          <div class="chat-msg__voice-wave">${genVoiceBars()}</div>
          <span class="chat-msg__voice-dur">${msg.duration||'0:00'}</span>
        </div>`;
        break;
      case 'invoice':
        content = `<div class="chat-msg__bubble chat-msg__invoice">
          <div style="font-weight:700;margin-bottom:4px;">${IC.invoice} Счёт выставлен</div>
          <div style="font-family:var(--font-mono);font-size:1.2rem;font-weight:800;">$${msg.invoiceAmount}</div>
        </div>`;
        break;
      case 'system':
        return `<div class="chat-date-sep" style="color:var(--purple-500);">${msg.text}</div>`;
      default:
        content = `<div class="chat-msg__bubble">${msg.text||''}</div>`;
    }

    const selectMode = selectedMessages.size > 0;

    return `<div class="chat-msg ${cls} ${isSelected ? 'chat-msg--selected' : ''}" data-msg-id="${msg.id}">
      ${selectMode ? `<label class="chat-msg__checkbox" onclick="event.stopPropagation();Chat.toggleSelectMessage(${msg.id})">
        <div class="chat-msg__check ${isSelected ? 'chat-msg__check--active' : ''}">
          ${isSelected ? IC.check : ''}
        </div>
      </label>` : ''}
      ${!isUser ? `<div class="chat-msg__avatar" style="background:linear-gradient(135deg,var(--purple-400),var(--magenta-400))"><svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" style="width:16px;height:16px"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>` : ''}
      <div class="chat-msg__content">
        ${content}
        ${renderReactions(msg)}
        <div class="chat-msg__meta">
          <span class="chat-msg__time">${msg.time||''}</span>
          <button class="chat-msg__react-btn" onclick="Chat.toggleReactionMenu(${msg.id})">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
          </button>
        </div>
      </div>
    </div>`;
  }

  function genVoiceBars() {
    let b = '';
    for (let i = 0; i < 24; i++) b += `<div class="chat-msg__voice-bar" style="height:${4+Math.random()*20}px"></div>`;
    return b;
  }

  function escapeHtml(t) {
    if (!t) return '';
    const d = document.createElement('div');
    d.textContent = t;
    return d.innerHTML;
  }

  // ===== SCROLL =====
  function scrollToBottom() {
    if (_noAutoScroll) return;
    const c = document.getElementById('chatMessages');
    if (c) requestAnimationFrame(() => requestAnimationFrame(() => { c.scrollTop = c.scrollHeight + 9999; }));
  }

  // ===== FILE HANDLING =====
  function addImages(inp) {
    if (!inp.files.length) return;
    Array.from(inp.files).forEach(f => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        attachments.push({ type: 'image', name: f.name, size: fmtSize(f.size), imageData: ev.target.result });
        renderAttachments();
      };
      reader.readAsDataURL(f);
    });
    inp.value = '';
  }

  function addFiles(inp) {
    if (!inp.files.length) return;
    Array.from(inp.files).forEach(f => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (f.type.startsWith('image/')) {
          attachments.push({ type: 'image', name: f.name, size: fmtSize(f.size), imageData: ev.target.result });
        } else {
          attachments.push({ type: 'file', name: f.name, size: fmtSize(f.size), fileData: ev.target.result });
        }
        renderAttachments();
      };
      reader.readAsDataURL(f);
    });
    inp.value = '';
  }

  function removeAttachment(i) { attachments.splice(i, 1); renderAttachments(); }

  function renderAttachments() {
    const c = document.getElementById('chatAttachments');
    if (!c) return;
    if (attachments.length === 0) { c.innerHTML = ''; return; }
    c.innerHTML = attachments.map((a, i) => `<div class="chat-input__attachment">
      ${a.type === 'image' && a.imageData ? `<img src="${a.imageData}" style="width:24px;height:24px;border-radius:4px;object-fit:cover;">` : IC.file}
      <span style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${a.name}</span>
      <button class="chat-input__attachment-remove" onclick="Chat.removeAttachment(${i})">${IC.x}</button>
    </div>`).join('');
  }

  function fmtSize(b) {
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b/1024).toFixed(1) + ' KB';
    return (b/1048576).toFixed(1) + ' MB';
  }

  // ===== SEND MESSAGE =====
  function sendMessage() {
    const field = document.getElementById('chatTextField');
    if (!field || !activeChatId) return;
    const text = field.value.trim();
    if (!text && attachments.length === 0) return;
    const messages = getMessages(activeChatId);
    const time = formatTime(new Date());
    attachments.forEach(att => {
      messages.push({
        id: Date.now() + Math.random(), from: 'user', type: att.type,
        fileName: att.name, fileSize: att.size, imageData: att.imageData, fileData: att.fileData,
        time, read: false, reactions: {},
        replyTo: replyingTo ? replyingTo.id : null
      });
    });
    if (text) {
      messages.push({
        id: Date.now(), from: 'user', type: 'text', text, time, read: false,
        reactions: {}, replyTo: replyingTo ? replyingTo.id : null
      });
    }
    saveMessages(activeChatId, messages);
    field.value = '';
    field.style.height = 'auto';
    attachments = [];
    replyingTo = null;
    cancelReply();
    renderAttachments();
    renderMessages(activeChatId);
    renderChatList();
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  }

  function autoResize(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }

  // ===== VOICE =====
  function toggleRecording() { isRecording ? stopRecording() : startRecording(); }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      audioChunks = [];
      mediaRecorder.ondataavailable = (e) => audioChunks.push(e.data);
      mediaRecorder.onstop = () => stream.getTracks().forEach(t => t.stop());
      mediaRecorder.start();
      isRecording = true;
      recordingSeconds = 0;
      document.getElementById('chatRecording').style.display = 'flex';
      document.getElementById('chatInputRow').style.display = 'none';
      recordingTimer = setInterval(() => {
        recordingSeconds++;
        const el = document.getElementById('recordingTime');
        if (el) el.textContent = `${Math.floor(recordingSeconds/60)}:${(recordingSeconds%60).toString().padStart(2,'0')}`;
      }, 1000);
    } catch { App.showToast('Микрофон недоступен', 'error'); }
  }

  function stopRecording() {
    if (!mediaRecorder || !isRecording) return;
    mediaRecorder.stop();
    isRecording = false;
    clearInterval(recordingTimer);
    document.getElementById('chatRecording').style.display = 'none';
    document.getElementById('chatInputRow').style.display = 'flex';
    const duration = `${Math.floor(recordingSeconds/60)}:${(recordingSeconds%60).toString().padStart(2,'0')}`;
    setTimeout(() => {
      const blob = new Blob(audioChunks, { type: 'audio/webm' });
      const reader = new FileReader();
      reader.onload = () => {
        const msgs = getMessages(activeChatId);
        msgs.push({ id: Date.now(), from: 'user', type: 'voice', duration, audioData: reader.result, time: formatTime(new Date()), reactions: {} });
        saveMessages(activeChatId, msgs);
        renderMessages(activeChatId);
        renderChatList();
      };
      reader.readAsDataURL(blob);
    }, 100);
  }

  function cancelRecording() {
    if (mediaRecorder && isRecording) mediaRecorder.stop();
    isRecording = false;
    clearInterval(recordingTimer);
    audioChunks = [];
    document.getElementById('chatRecording').style.display = 'none';
    document.getElementById('chatInputRow').style.display = 'flex';
  }

  // ===== PREVIEWS =====
  function openImagePreview(data) {
    if (!data) return;
    let m = document.getElementById('imagePreviewModal');
    if (m) m.remove();
    m = document.createElement('div');
    m.id = 'imagePreviewModal';
    m.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;cursor:pointer;';
    m.onclick = () => m.remove();
    m.innerHTML = `<img src="${data}" style="max-width:90%;max-height:90%;border-radius:12px;">`;
    document.body.appendChild(m);
  }

  function openFilePreview(name, data) {
    if (data) { const a = document.createElement('a'); a.href = data; a.download = name; a.click(); }
  }

  function playVoice(btn, data) {
    if (data) {
      const audio = new Audio(data);
      audio.play();
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
      audio.onended = () => { btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>'; };
    }
  }

  function showChatList() {
    const list = document.getElementById('chatList');
    const w = document.getElementById('chatWindow');
    if (list) list.style.display = '';
    if (w && window.innerWidth <= 768) w.style.display = 'none';
  }

  // ===== INVOICE =====
  function renderInvoiceBanner(chat, order) {
    if (!order || !order.invoiceAmount) return '';
    let final = order.invoiceAmount;
    (order.invoiceDiscounts||[]).forEach(d => { final -= d.amount; });
    if (final < 0) final = 0;
    return `<div class="chat-invoice-banner"><div class="chat-invoice-banner__header">${IC.invoice} Счёт за заказ ${order.id}</div>
      <div class="chat-invoice-banner__amount"><div>Сумма: <strong>$${order.invoiceAmount}</strong></div>
      <div style="font-family:var(--font-mono);font-weight:800;font-size:1.1rem;color:var(--purple-600);">Итого: $${final}</div></div>
      <div class="chat-invoice-banner__actions">
        <button class="btn btn-ghost btn-sm" onclick="Chat.openApplyDiscount('${order.id}')">Скидка</button>
        <button class="btn btn-primary btn-sm" onclick="Chat.payInvoice('${order.id}')">Оплатить $${final}</button>
      </div></div>`;
  }

  function renderUrgentPrepayBanner(order) {
    return `<div class="chat-invoice-banner" style="background:linear-gradient(135deg,rgba(239,68,68,0.06),rgba(249,115,22,0.03));">
      <div class="chat-invoice-banner__header" style="color:#ef4444;">${IC.alert} Предоплата (без скидок)</div>
      <div style="font-size:0.85rem;margin-bottom:8px;">Предоплата: <strong>$${order.prepayment}</strong></div>
      <button class="btn btn-primary btn-sm" onclick="Chat.payUrgentPrepay('${order.id}')">Оплатить $${order.prepayment}</button>
    </div>`;
  }

  function payUrgentPrepay(orderId) {
    const orders = JSON.parse(localStorage.getItem('tish_orders') || '[]');
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    order.urgentPrepaid = true;
    order.status = 'in_progress';
    localStorage.setItem('tish_orders', JSON.stringify(orders));
    Storage.set('tish_orders', orders);
    const msgs = getMessages(activeChatId);
    msgs.push({ id: Date.now(), from: 'user', type: 'text', text: 'Предоплата $' + order.prepayment + ' оплачена!', time: formatTime(new Date()), reactions: {} });
    msgs.push({ id: Date.now()+1, from: 'system', type: 'system', text: 'Предоплата принята. Работа начинается!' });
    saveMessages(activeChatId, msgs);
    App.showToast('Предоплата принята!', 'success');
    openChat(activeChatId);
  }

  function openApplyDiscount(orderId) {
    App.showToast('Откройте профиль для применения скидки', 'info');
  }

  function payInvoice(orderId) {
    const orders = JSON.parse(localStorage.getItem('tish_orders') || '[]');
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    let final = order.invoiceAmount;
    (order.invoiceDiscounts||[]).forEach(d => { final -= d.amount; });
    if (final < 0) final = 0;
    order.status = 'paid';
    localStorage.setItem('tish_orders', JSON.stringify(orders));
    Storage.set('tish_orders', orders);
    const msgs = getMessages(activeChatId);
    msgs.push({ id: Date.now(), from: 'user', type: 'text', text: 'Оплатил $' + final + '!', time: formatTime(new Date()), reactions: {} });
    msgs.push({ id: Date.now()+1, from: 'system', type: 'system', text: 'Оплата $' + final + ' отправлена' });
    saveMessages(activeChatId, msgs);
    openChat(activeChatId);
    App.showToast('Оплата отправлена!', 'success');
  }

  // ===== BADGE =====
  function updateChatBadge() {
    const total = getChats().reduce((s, c) => s + c.unread, 0);
    document.querySelectorAll('[data-chat-count]').forEach(el => {
      el.textContent = total;
      el.style.display = total > 0 ? '' : 'none';
    });
  }

  // ===== URGENT BUTTON =====
  function createUrgentButton() {
    if (document.getElementById('urgentOrderBtn')) return;
    const btn = document.createElement('div');
    btn.id = 'urgentOrderBtn';
    btn.className = 'urgent-order-fab';
    btn.innerHTML = `<div class="urgent-order-fab__pulse"></div>
      <button class="urgent-order-fab__btn" onclick="Chat.openUrgentOrderForm()">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
        <span class="urgent-fab-text">Срочный заказ</span>
      </button>
      <button class="urgent-order-fab__close" onclick="Chat.toggleUrgentButton()" title="Скрыть">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="white" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>`;
    document.body.appendChild(btn);
  }

  function toggleUrgentButton() {
    const btn = document.getElementById('urgentOrderBtn');
    if (!btn) return;
    if (btn.classList.contains('urgent-order-fab--hidden')) {
      btn.classList.remove('urgent-order-fab--hidden');
    } else {
      btn.classList.add('urgent-order-fab--hidden');
      let restore = document.getElementById('urgentRestoreBtn');
      if (!restore) {
        restore = document.createElement('button');
        restore.id = 'urgentRestoreBtn';
        restore.className = 'urgent-restore-btn';
        restore.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="white" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';
        restore.onclick = () => { Chat.toggleUrgentButton(); restore.remove(); };
        document.body.appendChild(restore);
      }
    }
  }

  function openUrgentOrderForm() {
    let modal = document.getElementById('urgentOrderModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.className = 'profile-modal is-open';
    modal.id = 'urgentOrderModal';
    modal.innerHTML = `<div class="profile-modal__backdrop" onclick="this.parentElement.remove();document.body.style.overflow='';"></div>
      <div class="profile-modal__container" style="max-width:520px;">
        <div class="profile-modal__header">
          <div class="profile-modal__title">${IC.bolt} Срочный заказ</div>
          <button class="profile-modal__close" onclick="this.closest('.profile-modal').remove();document.body.style.overflow='';">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="profile-modal__body">
          <div style="padding:12px;background:rgba(239,68,68,0.06);border:1px solid rgba(239,68,68,0.15);border-radius:12px;margin-bottom:16px;">
            <p style="font-size:0.85rem;color:#ef4444;font-weight:600;">${IC.alert} Срочные заказы обрабатываются вне очереди. Предоплата БЕЗ скидок.</p>
          </div>
          <div class="form-group"><label class="form-label">Что нужно сделать? *</label>
            <textarea class="textarea" id="urgentDescription" placeholder="Опишите заказ..." rows="4"></textarea></div>
          <div class="form-group"><label class="form-label">Сроки *</label>
            <select class="input" id="urgentDeadline">
              <option value="2-3 часа">2-3 часа</option>
              <option value="6 часов">6 часов</option>
              <option value="12 часов">12 часов</option>
              <option value="24 часа" selected>24 часа</option>
              <option value="2-3 дня">2-3 дня</option>
            </select></div>
          <div class="form-group"><label class="form-label">Бюджет ($)</label>
            <input type="number" class="input" id="urgentBudget" placeholder="100" min="10"></div>
        </div>
        <div class="profile-modal__footer">
          <button class="btn btn-secondary btn-sm" onclick="this.closest('.profile-modal').remove();document.body.style.overflow='';">Отмена</button>
          <button class="btn btn-sm" style="background:linear-gradient(135deg,#ef4444,#f97316);color:white;border:none;" onclick="Chat.submitUrgentOrder()">
            ${IC.bolt} Отправить
          </button>
        </div>
      </div>`;
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
  }

  function submitUrgentOrder() {
    const desc = document.getElementById('urgentDescription')?.value?.trim();
    const deadline = document.getElementById('urgentDeadline')?.value || '24 часа';
    const budget = parseInt(document.getElementById('urgentBudget')?.value) || 100;
    if (!desc) { App.showToast('Опишите заказ', 'warning'); return; }
    const prepayment = Math.ceil(budget * 0.3);
    const orderId = 'URG-' + Date.now().toString(36).toUpperCase();
    const chatId = 'chat_' + orderId;
    const orders = JSON.parse(localStorage.getItem('tish_orders') || '[]');
    orders.push({
      id: orderId, productId: null, productName: desc.slice(0, 50),
      productGradient: 'linear-gradient(135deg,#ef4444,#f97316)',
      category: 'Другое', author: '', price: budget, prepayment,
      status: 'prepaid', createdAt: new Date().toISOString(),
      prepaidAt: new Date().toISOString(), chatId, isUrgent: true,
      urgentDescription: desc, urgentDeadline: deadline, urgentPrepaid: false,
      invoiceAmount: null, invoiceDiscounts: [], reviewed: false
    });
    localStorage.setItem('tish_orders', JSON.stringify(orders));
    Storage.set('tish_orders', orders);
    saveMessages(chatId, [
      { id: 1, from: 'system', type: 'system', text: 'Срочный заказ создан!' },
      { id: 2, from: 'user', type: 'text', text: 'Описание: ' + desc + '\nСрок: ' + deadline + '\nБюджет: $' + budget, time: formatTime(new Date()), reactions: {} },
      { id: 3, from: 'admin', type: 'text', text: 'Срочный заказ принят! Ожидайте ответа администратора.\nПредоплата: $' + prepayment + ' (без скидок)', time: formatTime(new Date()), read: false, reactions: {} }
    ]);
    document.getElementById('urgentOrderModal')?.remove();
    document.body.style.overflow = '';
    App.showToast('Срочный заказ отправлен!', 'success', 5000);
    App.showPage('chat');
    setTimeout(() => openChat(chatId), 500);
  }

  // ===== ADMIN API =====
  function adminSendInvoice(orderId, amount, desc) {
    const orders = JSON.parse(localStorage.getItem('tish_orders') || '[]');
    const o = orders.find(x => x.id === orderId);
    if (!o || !o.chatId) return;
    o.invoiceAmount = amount; o.status = 'invoice_sent'; o.invoiceDiscounts = [];
    localStorage.setItem('tish_orders', JSON.stringify(orders));
    Storage.set('tish_orders', orders);
    const msgs = getMessages(o.chatId);
    msgs.push({ id: Date.now(), from: 'admin', type: 'invoice', invoiceAmount: amount, text: desc || '', time: formatTime(new Date()), read: false, reactions: {} });
    saveMessages(o.chatId, msgs);
    return true;
  }

  function adminConfirmPayment(orderId) {
    const orders = JSON.parse(localStorage.getItem('tish_orders') || '[]');
    const o = orders.find(x => x.id === orderId);
    if (!o || !o.chatId) return;
    o.status = 'completed'; o.completedAt = new Date().toISOString();
    localStorage.setItem('tish_orders', JSON.stringify(orders));
    Storage.set('tish_orders', orders);
    const msgs = getMessages(o.chatId);
    msgs.push({ id: Date.now(), from: 'system', type: 'system', text: 'Заказ завершён!' });
    msgs.push({ id: Date.now()+1, from: 'admin', type: 'text', text: 'Заказ завершён! Вы можете оставить отзыв (по желанию).', time: formatTime(new Date()), read: false, reactions: {} });
    saveMessages(o.chatId, msgs);
    const profile = JSON.parse(localStorage.getItem('tish_profile') || '{}');
    if (!profile.purchases) profile.purchases = [];
    if (!profile.purchases.find(p => p.id === o.productId)) {
      profile.purchases.push({ id: o.productId || Date.now(), name: o.productName, price: o.price, date: new Date().toISOString().split('T')[0], category: o.category || '', gradient: o.productGradient, downloaded: false, reviewed: false });
      profile.stats = profile.stats || {};
      profile.stats.purchases = (profile.stats.purchases || 0) + 1;
      profile.stats.spent = (profile.stats.spent || 0) + o.price;
      localStorage.setItem('tish_profile', JSON.stringify(profile));
      if (typeof Storage !== 'undefined' && Storage.set) Storage.set('tish_profile', profile);
    }
    return true;
  }

  function adminStartWork(orderId) {
    const orders = JSON.parse(localStorage.getItem('tish_orders') || '[]');
    const o = orders.find(x => x.id === orderId);
    if (!o || !o.chatId) return;
    o.status = 'in_progress';
    localStorage.setItem('tish_orders', JSON.stringify(orders));
    Storage.set('tish_orders', orders);
    const msgs = getMessages(o.chatId);
    msgs.push({ id: Date.now(), from: 'system', type: 'system', text: 'Работа начата!' });
    saveMessages(o.chatId, msgs);
    return true;
  }

  function showChatProfile() { App.showToast('Профиль чата', 'info'); }

  // ===== INIT =====
  function init() {
    render();
    updateChatBadge();
    createUrgentButton();
    initContextMenu();
  }

  function initContextMenu() {
    document.addEventListener('contextmenu', handleContextMenu);
    let pressTimer = null;
    document.addEventListener('touchstart', (e) => {
      const msgEl = e.target.closest('.chat-msg');
      if (!msgEl) return;
      pressTimer = setTimeout(() => {
        e.preventDefault();
        const msgId = parseInt(msgEl.dataset.msgId);
        showContextMenu(msgId, e.touches[0].clientX, e.touches[0].clientY);
      }, 500);
    }, { passive: false });
    document.addEventListener('touchend', () => { clearTimeout(pressTimer); });
    document.addEventListener('touchmove', () => { clearTimeout(pressTimer); });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.chat-context-menu')) closeContextMenu();
    });
  }

  function handleContextMenu(e) {
    const msgEl = e.target.closest('.chat-msg');
    if (!msgEl) return;
    e.preventDefault();
    const msgId = parseInt(msgEl.dataset.msgId);
    showContextMenu(msgId, e.clientX, e.clientY);
  }

  function showContextMenu(msgId, x, y) {
    closeContextMenu();
    if (!activeChatId) return;
    const msgs = getMessages(activeChatId);
    const msg = msgs.find(m => m.id === msgId);
    if (!msg) return;
    const isUser = msg.from === 'user';

    const menu = document.createElement('div');
    menu.className = 'chat-context-menu';
    menu.id = 'chatContextMenu';

    const reactionsHtml = REACTIONS.map(r =>
      `<button class="chat-ctx-reaction" onclick="Chat.addReaction(${msgId},'${r.name}')" title="${r.label}">${r.emoji}</button>`
    ).join('');

    menu.innerHTML = `
      <div class="chat-ctx-reactions">${reactionsHtml}</div>
      <div class="chat-ctx-divider"></div>
      <button class="chat-ctx-item" onclick="Chat.startReply(${msgId})">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>
        Ответить
      </button>
      <button class="chat-ctx-item" onclick="Chat.copyMessageText(${msgId})">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        Копировать текст
      </button>
      ${(() => {
        const pinned = JSON.parse(localStorage.getItem('chat_pinned_' + activeChatId) || '[]');
        const isAlreadyPinned = pinned.some(p => p.id === msgId);
        return `<button class="chat-ctx-item" onclick="Chat.pinMessage(${msgId})">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 17v5"/>
            <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4.76z"/>
            </svg>
            ${isAlreadyPinned ? 'Открепить' : 'Закрепить'}
        </button>`;
        })()}
      <button class="chat-ctx-item" onclick="Chat.openForwardMenu(${msgId})">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 14 20 9 15 4"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/></svg>
        Переслать
      </button>
      ${isUser ? `
        <div class="chat-ctx-divider"></div>
        <button class="chat-ctx-item chat-ctx-item--danger" onclick="Chat.deleteMessage(${msgId})">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
          Удалить
        </button>
      ` : ''}
      <button class="chat-ctx-item" onclick="Chat.toggleSelectMessage(${msgId})">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
        Выделить
      </button>
    `;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = x, top = y;
    document.body.appendChild(menu);
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    if (left + mw > vw - 10) left = vw - mw - 10;
    if (top + mh > vh - 10) top = vh - mh - 10;
    if (left < 10) left = 10;
    if (top < 10) top = 10;
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    requestAnimationFrame(() => menu.classList.add('chat-context-menu--visible'));
  }

  function closeContextMenu() {
    const menu = document.getElementById('chatContextMenu');
    if (menu) {
      menu.classList.remove('chat-context-menu--visible');
      setTimeout(() => menu.remove(), 200);
    }
  }

  // ===== REPLY =====
  function startReply(msgId) {
    closeContextMenu();
    if (!activeChatId) return;
    const msgs = getMessages(activeChatId);
    const msg = msgs.find(m => m.id === msgId);
    if (!msg) return;
    replyingTo = { id: msgId, text: (msg.text || '').slice(0, 80), from: msg.from };
    renderReplyBar();
    document.getElementById('chatTextField')?.focus();
  }

  function cancelReply() {
    replyingTo = null;
    const bar = document.getElementById('chatReplyBar');
    if (bar) bar.remove();
  }

  function renderReplyBar() {
    let bar = document.getElementById('chatReplyBar');
    if (bar) bar.remove();
    if (!replyingTo) return;
    const input = document.getElementById('chatInput');
    if (!input) return;
    bar = document.createElement('div');
    bar.id = 'chatReplyBar';
    bar.className = 'chat-reply-bar';
    bar.innerHTML = `
      <div class="chat-reply-bar__content">
        <div class="chat-reply-bar__name">${replyingTo.from === 'user' ? 'Вы' : 'Администратор'}</div>
        <div class="chat-reply-bar__text">${escapeHtml(replyingTo.text)}</div>
      </div>
      <button class="chat-reply-bar__close" onclick="Chat.cancelReply()">${IC.x}</button>
    `;
    input.insertBefore(bar, input.firstChild);
  }

  // ===== PIN MESSAGE =====
  function pinMessage(msgId) {
    closeContextMenu();
    if (!activeChatId) return;
    const msgs = getMessages(activeChatId);
    const msg = msgs.find(m => m.id === msgId);
    if (!msg) return;
    let pinned = JSON.parse(localStorage.getItem('chat_pinned_' + activeChatId) || '[]');
    const exists = pinned.find(p => p.id === msgId);
    if (exists) {
      pinned = pinned.filter(p => p.id !== msgId);
      App.showToast('Сообщение откреплено', 'info');
    } else {
      pinned.push({ id: msgId, text: (msg.text || '').slice(0, 100), from: msg.from, time: msg.time });
      App.showToast('Сообщение закреплено', 'success');
    }
    localStorage.setItem('chat_pinned_' + activeChatId, JSON.stringify(pinned));
    if (typeof Storage !== 'undefined' && Storage.set) Storage.set('chat_pinned_' + activeChatId, pinned);
    renderPinnedBar();
  }

  function renderPinnedBar() {
    let bar = document.getElementById('chatPinnedBar');
    if (bar) bar.remove();
    if (!activeChatId) return;
    const pinned = JSON.parse(localStorage.getItem('chat_pinned_' + activeChatId) || '[]');
    if (pinned.length === 0) return;
    const header = document.querySelector('.chat-window__header');
    if (!header) return;
    bar = document.createElement('div');
    bar.id = 'chatPinnedBar';
    bar.className = 'chat-pinned-bar';
    const current = pinned[pinned.length - 1];
    bar.innerHTML = `
      <div class="chat-pinned-bar__icon">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="var(--purple-500)" stroke-width="2"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4.76z"/></svg>
      </div>
      <div class="chat-pinned-bar__content" onclick="Chat.scrollToMessage(${current.id})">
        <div class="chat-pinned-bar__label">Закреплённое${pinned.length > 1 ? ' (' + pinned.length + ')' : ''}</div>
        <div class="chat-pinned-bar__text">${escapeHtml(current.text)}</div>
      </div>
      <button class="chat-pinned-bar__close" onclick="Chat.unpinAll()">${IC.x}</button>
    `;
    header.after(bar);
  }

  function scrollToMessage(msgId) {
    const el = document.querySelector(`[data-msg-id="${msgId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('chat-msg--highlight');
      setTimeout(() => el.classList.remove('chat-msg--highlight'), 2000);
    }
  }

  function unpinAll() {
    if (!activeChatId) return;
    localStorage.removeItem('chat_pinned_' + activeChatId);
    const bar = document.getElementById('chatPinnedBar');
    if (bar) bar.remove();
    App.showToast('Все сообщения откреплены', 'info');
  }

  // ===== FIX: FORWARD MESSAGE — добавляем метку "Переслано" =====
  function openForwardMenu(msgId) {
    closeContextMenu();
    const chats = getChats();
    let modal = document.getElementById('forwardModal');
    if (modal) modal.remove();

    // Включаем архивные чаты тоже
    const allTargets = chats.filter(c => c.id !== activeChatId);

    modal = document.createElement('div');
    modal.className = 'profile-modal is-open';
    modal.id = 'forwardModal';
    modal.innerHTML = `
      <div class="profile-modal__backdrop" onclick="this.parentElement.remove();document.body.style.overflow='';"></div>
      <div class="profile-modal__container" style="max-width:400px;">
        <div class="profile-modal__header">
          <div class="profile-modal__title">Переслать сообщение</div>
          <button class="profile-modal__close" onclick="this.closest('.profile-modal').remove();document.body.style.overflow='';">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <div class="profile-modal__body">
          <div class="chat-forward-list">
            ${allTargets.map(c => `
              <button class="chat-forward-item" onclick="Chat.forwardMessage(${msgId},'${c.id}')">
                <div class="chat-forward-item__avatar" style="background:${c.orderGradient}">
                  ${c.type === 'support' ? IC.support : '<svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/></svg>'}
                </div>
                <div class="chat-forward-item__info">
                  <div class="chat-forward-item__name">${c.type === 'support' ? 'Tish Team' : c.orderName}</div>
                  <div class="chat-forward-item__type">${c.type === 'support' ? 'Поддержка' : c.isArchived ? 'Архив' : 'Заказ'}</div>
                </div>
              </button>
            `).join('')}
            ${allTargets.length === 0 ? '<div style="padding:20px;text-align:center;color:var(--color-muted);">Нет других чатов</div>' : ''}
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';
  }

  function forwardMessage(msgId, targetChatId) {
    const msgs = getMessages(activeChatId);
    const msg = msgs.find(m => m.id === msgId);
    if (!msg) return;

    const targetMsgs = getMessages(targetChatId);
    targetMsgs.push({
      ...msg,
      id: Date.now(),
      forwarded: true,
      forwardedFrom: activeChatId,
      time: formatTime(new Date()),
      read: false
    });
    saveMessages(targetChatId, targetMsgs);

    document.getElementById('forwardModal')?.remove();
    document.body.style.overflow = '';
    App.showToast('Сообщение переслано', 'success');
    renderChatList();
  }

  // ===== COPY TEXT =====
  function copyMessageText(msgId) {
    closeContextMenu();
    const msgs = getMessages(activeChatId);
    const msg = msgs.find(m => m.id === msgId);
    if (msg && msg.text) {
      navigator.clipboard.writeText(msg.text).then(() => {
        App.showToast('Текст скопирован', 'success');
      });
    }
  }

  // ===== DELETE MESSAGE =====
  function deleteMessage(msgId) {
    closeContextMenu();
    if (!activeChatId) return;
    _withScrollLock(() => {
      const msgs = getMessages(activeChatId);
      const idx = msgs.findIndex(m => m.id === msgId);
      if (idx === -1) return;
      if (msgs[idx].from !== 'user') {
        App.showToast('Можно удалять только свои сообщения', 'warning');
        return;
      }
      msgs.splice(idx, 1);
      saveMessages(activeChatId, msgs);
      renderMessages(activeChatId);
      renderChatList();
      App.showToast('Сообщение удалено', 'info');
    });
  }

  // ===== SELECT MESSAGES =====
  function toggleSelectMessage(msgId) {
    closeContextMenu();
    _withScrollLock(() => {
      if (selectedMessages.has(msgId)) {
        selectedMessages.delete(msgId);
      } else {
        selectedMessages.add(msgId);
      }
      renderMessages(activeChatId);
      renderSelectionBar();
    });
  }

  function renderSelectionBar() {
    let bar = document.getElementById('chatSelectionBar');
    if (bar) bar.remove();
    if (selectedMessages.size === 0) return;
    const input = document.getElementById('chatInput');
    if (!input) return;
    bar = document.createElement('div');
    bar.id = 'chatSelectionBar';
    bar.className = 'chat-selection-bar';
    bar.innerHTML = `
      <span>Выбрано: ${selectedMessages.size}</span>
      <button class="btn btn-sm" style="background:#ef4444;color:white;border:none;" onclick="Chat.deleteSelected()">Удалить</button>
      <button class="btn btn-sm btn-ghost" onclick="Chat.clearSelection()">Отмена</button>
    `;
    input.before(bar);
  }

  function deleteSelected() {
    if (!activeChatId) return;
    _withScrollLock(() => {
      let msgs = getMessages(activeChatId);
      msgs = msgs.filter(m => !(selectedMessages.has(m.id) && m.from === 'user'));
      saveMessages(activeChatId, msgs);
      selectedMessages.clear();
      renderMessages(activeChatId);
      const bar = document.getElementById('chatSelectionBar');
      if (bar) bar.remove();
      App.showToast('Сообщения удалены', 'info');
    });
  }

  function clearSelection() {
    _withScrollLock(() => {
      selectedMessages.clear();
      renderMessages(activeChatId);
      const bar = document.getElementById('chatSelectionBar');
      if (bar) bar.remove();
    });
  }

  // ===== DOUBLE-TAP → HEART =====
  (function() {
    let _dtTime = 0, _dtMsgId = null, _dtHandledByTouch = false;

    function showHeartPop(msgEl) {
      const content = msgEl.querySelector('.chat-msg__content') || msgEl.querySelector('.chat-msg__bubble');
      if (!content) return;
      content.style.position = 'relative';
      const pop = document.createElement('div');
      pop.className = 'chat-msg__heart-pop';
      pop.innerHTML = '<svg viewBox="0 0 24 24" fill="#ec4899" stroke="#ec4899" stroke-width="1"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
      content.appendChild(pop);
      setTimeout(() => {
        pop.classList.add('chat-msg__heart-pop--fade');
        setTimeout(() => pop.remove(), 400);
      }, 600);
    }

    function handleDoubleTap(e) {
      const msgEl = e.target.closest('.chat-msg');
      if (!msgEl) return false;
      if (e.target.closest('button, a, .chat-msg__checkbox, .chat-reaction-menu, .chat-context-menu, .chat-msg__react-btn, .chat-msg__reply, .chat-msg__reactions, .chat-msg__reaction')) return false;
      const msgId = parseInt(msgEl.dataset.msgId);
      if (!msgId || isNaN(msgId)) return false;
      const now = Date.now();
      if (_dtMsgId === msgId && (now - _dtTime) < 400) {
        e.preventDefault();
        e.stopPropagation();
        addReaction(msgId, 'heart');
        showHeartPop(msgEl);
        _dtTime = 0; _dtMsgId = null;
        return true;
      }
      _dtTime = now; _dtMsgId = msgId;
      return false;
    }

    document.addEventListener('touchend', function(e) {
      if (handleDoubleTap(e)) {
        _dtHandledByTouch = true;
        setTimeout(() => { _dtHandledByTouch = false; }, 600);
      }
    }, { passive: false });

    document.addEventListener('click', function(e) {
      if (_dtHandledByTouch) return;
      handleDoubleTap(e);
    });
  })();

  return {
    init, openChat, showChatList, filterChats,
    sendMessage, handleKey, autoResize,
    addImages, addFiles, removeAttachment,
    toggleRecording, startRecording, stopRecording, cancelRecording,
    playVoice, openImagePreview, openFilePreview,
    showChatProfile, toggleReactionMenu, addReaction,
    askFaq, callAdmin, openReviewFromChat,
    payUrgentPrepay, openApplyDiscount, payInvoice,
    updateChatBadge, toggleUrgentButton,
    openUrgentOrderForm, submitUrgentOrder,
    adminSendInvoice, adminConfirmPayment, adminStartWork,
    startReply, cancelReply, pinMessage, scrollToMessage, unpinAll,
    openForwardMenu, forwardMessage, copyMessageText,
    deleteMessage, toggleSelectMessage, deleteSelected, clearSelection,
    // Archive/Delete
    archiveChat, unarchiveChat, deleteChat,
    // FAQ toggle
    toggleFaqPanel,
    // Internal
    _setListTab,
    togglePinChat,
  };
})();