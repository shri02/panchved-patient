(function () {
  const SEEN_STORAGE_KEY = 'ocayur_notified_keys_v1';
  const READ_STORAGE_KEY = 'ocayur_read_notifs_v1';
  const SESSION_PROMPT_KEY = 'ocayur_notif_prompt_shown_session_v1';
  const POLL_INTERVAL_MS = window.location.pathname.toLowerCase().includes('/chat/') ? 5000 : 12000;

  let activeAlerts = [];
  let isInitialFetch = true;
  let lastSnapshot = '';
  let lastPollAt = 0;
  let activePopover = null;
  let activeBellBtn = null;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getTodayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function loadKeySet(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? new Set(parsed) : new Set();
    } catch {
      return new Set();
    }
  }

  function saveKeySet(storageKey, set) {
    try {
      const arr = Array.from(set).slice(-80);
      localStorage.setItem(storageKey, JSON.stringify(arr));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getBellSvg() {
    return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
    </svg>`;
  }

  function createBellButton(extraClass) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `notif-bell-btn ${extraClass || ''}`.trim();
    btn.setAttribute('aria-label', 'Notifications');
    btn.setAttribute('aria-haspopup', 'true');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = `${getBellSvg()}<span class="notif-bell-badge" style="display:none;">0</span>`;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePopover(btn);
    });
    return btn;
  }

  function mountBellButtons() {
    // 1. Mobile Header Bell
    const mobileNavBar = document.getElementById('mobileNavBar');
    if (mobileNavBar && !mobileNavBar.querySelector('.notif-bell-btn')) {
      const avatar = mobileNavBar.querySelector('.mobile-user-avatar');
      if (avatar) {
        let actionsWrap = mobileNavBar.querySelector('.mobile-header-actions');
        if (!actionsWrap) {
          actionsWrap = document.createElement('div');
          actionsWrap.className = 'mobile-header-actions';
          avatar.parentNode.insertBefore(actionsWrap, avatar);
          actionsWrap.appendChild(avatar);
        }
        const mobileBell = createBellButton('notif-bell-mobile');
        actionsWrap.insertBefore(mobileBell, avatar);
      }
    }

    // 2. Desktop Header Bell
    const topHeader = document.querySelector('.dashboard-top-header');
    if (topHeader && !topHeader.querySelector('.notif-bell-btn')) {
      const profileCard = topHeader.querySelector('.user-profile-card');
      const actionsGroup = topHeader.querySelector('.header-actions-group');
      const desktopBell = createBellButton('notif-bell-desktop');

      if (actionsGroup && profileCard) {
        actionsGroup.insertBefore(desktopBell, profileCard);
      } else if (profileCard) {
        const wrap = document.createElement('div');
        wrap.className = 'desktop-notif-group';
        profileCard.parentNode.insertBefore(wrap, profileCard);
        wrap.appendChild(desktopBell);
        wrap.appendChild(profileCard);
      } else {
        topHeader.appendChild(desktopBell);
      }
    }
  }

  function mountPermissionBanner() {
    if (!('Notification' in window) || Notification.permission !== 'default') return;
    try {
      if (sessionStorage.getItem(SESSION_PROMPT_KEY) === '1') return;
      sessionStorage.setItem(SESSION_PROMPT_KEY, '1');
    } catch {
      // ignore
    }
    if (document.getElementById('notifOptInModal')) return;

    const overlay = document.createElement('div');
    overlay.id = 'notifOptInModal';
    overlay.className = 'notif-optin-modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'notifOptInTitle');
    overlay.innerHTML = `
      <div class="notif-optin-modal-box">
        <div class="notif-optin-modal-icon" aria-hidden="true">
          ${getBellSvg()}
        </div>
        <h2 class="notif-optin-modal-title" id="notifOptInTitle">Stay Updated</h2>
        <p class="notif-optin-modal-desc">
          Enable notifications so you never miss a doctor message, Google Meet link, or upcoming consultation.
        </p>
        <div class="notif-optin-modal-actions">
          <button type="button" class="notif-optin-allow" id="notifOptInAllowBtn">Enable Notifications</button>
          <button type="button" class="notif-optin-later" id="notifOptInDismissBtn">Not Now</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('open'));

    const closeModal = () => {
      overlay.classList.remove('open');
      setTimeout(() => overlay.remove(), 180);
    };

    document.getElementById('notifOptInAllowBtn')?.addEventListener('click', async () => {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore
      }
      closeModal();
      if (activePopover && activePopover.classList.contains('open')) {
        renderPopoverContent();
      }
    });

    document.getElementById('notifOptInDismissBtn')?.addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
  }

  function ensurePopover() {
    if (activePopover) return activePopover;
    const pop = document.createElement('div');
    pop.id = 'notifPopover';
    pop.className = 'notif-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Notifications');
    pop.setAttribute('aria-hidden', 'true');
    document.body.appendChild(pop);

    document.addEventListener('click', (e) => {
      if (!pop.classList.contains('open')) return;
      if (!pop.contains(e.target) && (!activeBellBtn || !activeBellBtn.contains(e.target))) {
        closePopover();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && pop.classList.contains('open')) {
        closePopover();
      }
    });

    activePopover = pop;
    return pop;
  }

  function closePopover() {
    if (!activePopover) return;
    activePopover.classList.remove('open');
    activePopover.setAttribute('aria-hidden', 'true');
    if (activeBellBtn) {
      activeBellBtn.setAttribute('aria-expanded', 'false');
    }
  }

  function togglePopover(btn) {
    const pop = ensurePopover();
    const isSameOpen = pop.classList.contains('open') && activeBellBtn === btn;
    if (isSameOpen) {
      closePopover();
      return;
    }

    activeBellBtn = btn;
    renderPopoverContent();

    const rect = btn.getBoundingClientRect();
    const topPos = Math.round(rect.bottom + 8);
    pop.style.top = `${topPos}px`;

    if (window.innerWidth <= 820) {
      pop.style.left = '12px';
      pop.style.right = '12px';
    } else {
      pop.style.left = '';
      const rightPos = Math.max(12, Math.round(window.innerWidth - rect.right));
      pop.style.right = `${rightPos}px`;
    }

    pop.classList.add('open');
    pop.setAttribute('aria-hidden', 'false');
    btn.setAttribute('aria-expanded', 'true');
  }

  function getPermissionUiHtml() {
    if (!('Notification' in window)) return '';
    if (Notification.permission === 'granted') {
      return '<span class="notif-perm-status notif-perm-on">Alerts On</span>';
    }
    if (Notification.permission === 'denied') {
      return '<span class="notif-perm-status notif-perm-off">Blocked</span>';
    }
    return '<button type="button" class="notif-enable-btn" id="notifEnableBrowserBtn">Enable Alerts</button>';
  }

  function markAllAsRead() {
    if (activeAlerts.length === 0) return;
    const readSet = loadKeySet(READ_STORAGE_KEY);
    activeAlerts.forEach((a) => readSet.add(a.key));
    saveKeySet(READ_STORAGE_KEY, readSet);
    activeAlerts = [];
    updateBadges(0, 0);
    renderPopoverContent();
  }

  function renderPopoverContent() {
    const pop = ensurePopover();
    const markReadHtml = activeAlerts.length > 0
      ? '<button type="button" class="notif-mark-read-btn" id="notifMarkAllReadBtn">Mark all read</button>'
      : '';

    const listHtml = activeAlerts.length
      ? activeAlerts.map((item) => `
          <a href="${escapeHtml(item.href)}" class="notif-item notif-item-${escapeHtml(item.type)}" data-notif-key="${escapeHtml(item.key)}" ${item.external ? 'target="_blank" rel="noopener noreferrer"' : ''}>
            <span class="notif-item-dot" aria-hidden="true"></span>
            <div class="notif-item-body">
              <div class="notif-item-title">${escapeHtml(item.title)}</div>
              <div class="notif-item-sub">${escapeHtml(item.subtitle)}</div>
            </div>
          </a>
        `).join('')
      : '<div class="notif-empty">You are all caught up!</div>';

    pop.innerHTML = `
      <div class="notif-popover-header">
        <span class="notif-popover-title">Notifications</span>
        <div class="notif-popover-header-actions">
          ${markReadHtml}
          ${getPermissionUiHtml()}
        </div>
      </div>
      <div class="notif-popover-list">${listHtml}</div>
    `;

    const markAllBtn = pop.querySelector('#notifMarkAllReadBtn');
    if (markAllBtn) {
      markAllBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        markAllAsRead();
      });
    }

    const enableBtn = pop.querySelector('#notifEnableBrowserBtn');
    if (enableBtn && 'Notification' in window) {
      enableBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        try {
          await Notification.requestPermission();
          document.getElementById('notifOptInBanner')?.remove();
          renderPopoverContent();
        } catch {
          // Ignore permission prompt errors
        }
      });
    }
  }

  function updateBadges(unreadMsgCount, consultAlertCount) {
    const total = activeAlerts.length;
    document.querySelectorAll('.notif-bell-badge').forEach((badge) => {
      if (total > 0) {
        badge.textContent = total > 9 ? '9+' : String(total);
        badge.style.display = 'inline-flex';
      } else {
        badge.style.display = 'none';
      }
    });

    const setNavBadge = (el, count) => {
      if (!el) return;
      let badge = el.querySelector('.nav-unread-badge');
      if (count > 0) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'nav-unread-badge';
          el.appendChild(badge);
        }
        badge.textContent = count > 9 ? '9+' : String(count);
      } else if (badge) {
        badge.remove();
      }
    };

    setNavBadge(document.getElementById('mobileNavMessages'), unreadMsgCount);
    setNavBadge(document.getElementById('navChat'), unreadMsgCount);
    setNavBadge(document.getElementById('mobileNavConsultations'), consultAlertCount);
    setNavBadge(document.getElementById('navConsultations'), consultAlertCount);
  }

  function showInAppToast(message) {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMsg');
    if (!toast || !toastMsg) return;
    toastMsg.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 4000);
  }

  function triggerBrowserNotification(item) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(item.title, {
        body: item.subtitle,
        icon: '../assets/favicon.png',
        tag: item.key
      });
      n.onclick = () => {
        window.focus();
        if (item.href) {
          if (item.external) {
            window.open(item.href, '_blank', 'noopener,noreferrer');
          } else {
            window.location.href = item.href;
          }
        }
        n.close();
      };
    } catch {
      // Ignore Notification constructor errors
    }
  }

  function buildAlertsFromResponse(data) {
    const alerts = [];
    const today = getTodayIso();
    const readSet = loadKeySet(READ_STORAGE_KEY);
    let consultAlerts = 0;
    let unreadMsgCount = 0;

    const threads = (data.unread_messages && Array.isArray(data.unread_messages.threads))
      ? data.unread_messages.threads
      : [];
    threads.forEach((t) => {
      const count = Number(t.unread_count || 0);
      if (count <= 0) return;
      const key = `msg_${t.doctor_id}_${t.last_at || count}`;
      if (readSet.has(key)) return;
      unreadMsgCount += count;
      const name = t.sender_name || 'Doctor';
      alerts.push({
        key,
        type: 'message',
        title: `New message from ${name}`,
        subtitle: `${count} unread message${count > 1 ? 's' : ''}`,
        href: `../chat/chat.html?doctor_id=${encodeURIComponent(t.doctor_id || '')}`,
        external: false
      });
    });

    const consults = Array.isArray(data.upcoming_consultations) ? data.upcoming_consultations : [];
    consults.forEach((c) => {
      const hasMeet = Boolean(c.meet_link && String(c.meet_link).trim() !== '');
      const isToday = c.date === today;
      if (hasMeet) {
        const key = `meet_${c.id}_${c.meet_link}`;
        if (!readSet.has(key)) {
          consultAlerts++;
          alerts.push({
            key,
            type: 'meet',
            title: `Meet link ready with ${c.doctor_name || 'Doctor'}`,
            subtitle: `${c.date || ''} ${c.time ? '• ' + c.time : ''}`.trim(),
            href: c.meet_link,
            external: true
          });
        }
      } else if (isToday) {
        const key = `consult_today_${c.id}_${c.date}`;
        if (!readSet.has(key)) {
          consultAlerts++;
          alerts.push({
            key,
            type: 'consultation',
            title: `Consultation today with ${c.doctor_name || 'Doctor'}`,
            subtitle: c.time ? `Scheduled at ${c.time}` : 'Scheduled today',
            href: '../consultation/consultation.html',
            external: false
          });
        }
      }
    });

    const workshops = Array.isArray(data.upcoming_workshops) ? data.upcoming_workshops : [];
    workshops.forEach((w) => {
      if (w.date === today) {
        const key = `workshop_today_${w.id}_${w.date}`;
        if (!readSet.has(key)) {
          alerts.push({
            key,
            type: 'workshop',
            title: `Workshop today: ${w.title || 'Workshop'}`,
            subtitle: w.time ? `Starts at ${w.time}` : 'Scheduled today',
            href: '../courses/courses.html',
            external: false
          });
        }
      }
    });

    return { alerts, unreadMsgCount, consultAlerts };
  }

  function getPatientQueryParams() {
    const params = new URLSearchParams();
    try {
      const storedUser = JSON.parse(
        localStorage.getItem('ocayur_patient_user') ||
        localStorage.getItem('panchved_patient_user') ||
        localStorage.getItem('ocayur_user') ||
        localStorage.getItem('panchved_user') ||
        'null'
      );
      const storedPatient = JSON.parse(
        localStorage.getItem('ocayur_patient') ||
        localStorage.getItem('panchved_patient') ||
        'null'
      );
      const phone = storedPatient?.phone_number || storedUser?.phone_number || storedUser?.phone || '';
      const patientId = storedPatient?.patient_id || storedUser?.patient_id || storedPatient?.id || '';
      const email = storedPatient?.email || storedUser?.email || '';
      if (phone) params.set('phone', String(phone));
      if (patientId) params.set('patient_id', String(patientId));
      if (email) params.set('email', String(email));
    } catch {
      // Ignore storage parse errors
    }
    params.set('_t', String(Date.now()));
    return params.toString();
  }

  async function pollAlerts(force = false) {
    const now = Date.now();
    if (!force && now - lastPollAt < 2000) return;
    lastPollAt = now;

    try {
      const qs = getPatientQueryParams();
      const res = await fetch(`../api/dashboard_alerts.php?${qs}`, {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.success) return;

      const snapshot = JSON.stringify({
        c: data.upcoming_consultations || [],
        w: data.upcoming_workshops || [],
        m: data.unread_messages || {}
      });
      const dataChanged = !isInitialFetch && lastSnapshot !== '' && snapshot !== lastSnapshot;
      lastSnapshot = snapshot;

      const { alerts, unreadMsgCount, consultAlerts } = buildAlertsFromResponse(data);
      activeAlerts = alerts;
      updateBadges(unreadMsgCount, consultAlerts);

      if (activePopover && activePopover.classList.contains('open')) {
        renderPopoverContent();
      }

      const seen = loadKeySet(SEEN_STORAGE_KEY);
      const newlyArrived = alerts.filter((a) => !seen.has(a.key));
      if (newlyArrived.length > 0) {
        newlyArrived.forEach((item) => {
          seen.add(item.key);
          if (!isInitialFetch) {
            triggerBrowserNotification(item);
          }
        });
        saveKeySet(SEEN_STORAGE_KEY, seen);
        if (!isInitialFetch) {
          showInAppToast(newlyArrived[0].title);
        }
      }

      if (dataChanged) {
        window.dispatchEvent(new CustomEvent('ocayur:alerts-updated', { detail: data }));
      }
      isInitialFetch = false;
    } catch {
      // Silently ignore transient network errors
    }
  }

  function init() {
    mountBellButtons();
    mountPermissionBanner();
    pollAlerts(true);
    setInterval(() => {
      if (document.visibilityState === 'visible') {
        pollAlerts();
      }
    }, POLL_INTERVAL_MS);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        pollAlerts();
      }
    });

    document.getElementById('confirmLogoutBtn')?.addEventListener('click', () => {
      try {
        sessionStorage.removeItem(SESSION_PROMPT_KEY);
      } catch {
        // ignore
      }
    });

    window.addEventListener('focus', () => {
      pollAlerts();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
