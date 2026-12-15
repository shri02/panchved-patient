/**
 * Ocayur Patient Portal - Chat Frontend Logic
 * Connects chat.html to ../api/chat.php
 */

document.addEventListener('DOMContentLoaded', () => {
  // Page Loader Overlay Logic
  const pageLoader = document.getElementById('pageLoader');
  const hidePageLoader = () => {
    if (!pageLoader) return;
    pageLoader.classList.add('hidden');
    setTimeout(() => {
      pageLoader.style.display = 'none';
    }, 450);
  };
  setTimeout(hidePageLoader, 2500);

  // State
  let activeDoctorId = 0;
  let allDoctors = [];
  let currentMessages = [];
  let isSending = false;

  // DOM Elements
  const chatDoctorsList = document.getElementById('chatDoctorsList');
  const docCountBadge = document.getElementById('docCountBadge');
  const doctorFilterInput = document.getElementById('doctorFilterInput');

  const activeDocAvatar = document.getElementById('activeDocAvatar');
  const activeDocName = document.getElementById('activeDocName');
  const activeDocRole = document.getElementById('activeDocRole');
  const activeDocExp = document.getElementById('activeDocExp');

  const patientAvatarEl = document.getElementById('patientAvatarEl');
  const patientNameHeader = document.getElementById('patientNameHeader');
  const patientIdHeader = document.getElementById('patientIdHeader');

  const patientChatMessages = document.getElementById('patientChatMessages');
  const patientChatForm = document.getElementById('patientChatForm');
  const patientChatInput = document.getElementById('patientChatInput');
  const btnSendMessage = document.getElementById('btnSendMessage');
  const btnManualRefresh = document.getElementById('btnManualRefresh');
  const refreshTimestampText = document.getElementById('refreshTimestampText');
  
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');

  // Mobile Drawer Toggle
  const mobileMenuToggle = document.getElementById('mobileMenuToggle');
  const dashboardSidebar = document.getElementById('dashboardSidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');

  if (mobileMenuToggle && dashboardSidebar && sidebarOverlay) {
    mobileMenuToggle.addEventListener('click', () => {
      dashboardSidebar.classList.add('open');
      sidebarOverlay.classList.add('active');
    });

    sidebarOverlay.addEventListener('click', () => {
      dashboardSidebar.classList.remove('open');
      sidebarOverlay.classList.remove('active');
    });
  }

  // Mobile Doctors List Toggle
  const patientChatLayout = document.getElementById('patientChatLayout');
  const btnMobileDoctors = document.getElementById('btnMobileDoctors');
  const btnCloseDoctorsMobile = document.getElementById('btnCloseDoctorsMobile');

  if (btnMobileDoctors && patientChatLayout) {
    btnMobileDoctors.addEventListener('click', () => {
      patientChatLayout.classList.add('show-doctors-list');
    });
  }

  if (btnCloseDoctorsMobile && patientChatLayout) {
    btnCloseDoctorsMobile.addEventListener('click', () => {
      patientChatLayout.classList.remove('show-doctors-list');
    });
  }

  // Toast Helper
  let toastTimer = null;
  function showToast(message) {
    if (!toast) return;
    clearTimeout(toastTimer);
    if (toastMsg) toastMsg.textContent = message;
    toast.className = 'toast show toast-success';
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  // Safe HTML helper
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Read doctor_id from URL
  const urlParams = new URLSearchParams(window.location.search);
  const paramDocId = parseInt(urlParams.get('doctor_id') || urlParams.get('id'), 10);
  if (paramDocId && paramDocId > 0) {
    activeDoctorId = paramDocId;
  }

  // Sync logged in Patient info from localStorage (no server session tracking required)
  let cachedPhone = '';
  let cachedPatientId = '';
  let cachedEmail = '';
  try {
    let storedUser = JSON.parse((localStorage.getItem('ocayur_patient_user') || localStorage.getItem('panchved_patient_user') || localStorage.getItem('ocayur_user') || localStorage.getItem('panchved_user')) || 'null');
    if (storedUser && storedUser.role && String(storedUser.role).toLowerCase() !== 'patient') {
      storedUser = null;
    }
    const storedPatient = JSON.parse((localStorage.getItem('ocayur_patient') || localStorage.getItem('panchved_patient')) || 'null');
    if (!storedUser && !storedPatient) {
      window.location.replace('../index.html');
      return;
    }
    const patData = storedPatient || storedUser || {};
    cachedPhone = storedPatient?.phone_number || storedUser?.phone_number || '';
    cachedPatientId = storedPatient?.patient_id || storedPatient?.id || '';
    cachedEmail = storedPatient?.email || storedUser?.email || '';

    const displayName = patData.full_name || storedUser?.full_name || '';
    if (displayName && patientNameHeader) {
      patientNameHeader.textContent = displayName;
    }
    if (patData.patient_id && patientIdHeader) {
      patientIdHeader.textContent = patData.patient_id;
    }
    if (patientAvatarEl && displayName) {
      const parts = displayName.trim().split(/\s+/);
      let inits = '';
      parts.forEach(p => { if (p) inits += p[0].toUpperCase(); });
      patientAvatarEl.textContent = inits.slice(0, 2) || 'PT';
    }
  } catch (_) {}

  // Logout Modal & Handler
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutModal = document.getElementById('logoutModal');
  const closeLogoutModalBtn = document.getElementById('closeLogoutModalBtn');
  const cancelLogoutBtn = document.getElementById('cancelLogoutBtn');
  const confirmLogoutBtn = document.getElementById('confirmLogoutBtn');

  const openLogoutModal = () => {
    if (logoutModal) {
      logoutModal.classList.add('active');
      logoutModal.setAttribute('aria-hidden', 'false');
    }
  };

  const closeLogoutModal = () => {
    if (logoutModal) {
      logoutModal.classList.remove('active');
      logoutModal.setAttribute('aria-hidden', 'true');
    }
  };

  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (logoutModal) {
        openLogoutModal();
      } else {
        performLogout();
      }
    });
  }

  if (closeLogoutModalBtn) closeLogoutModalBtn.addEventListener('click', closeLogoutModal);
  if (cancelLogoutBtn) cancelLogoutBtn.addEventListener('click', closeLogoutModal);
  if (logoutModal) {
    logoutModal.addEventListener('click', (e) => {
      if (e.target === logoutModal) closeLogoutModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && logoutModal && logoutModal.classList.contains('active')) {
      closeLogoutModal();
    }
  });

  async function performLogout() {
    try {
      await fetch('../api/logout.php', { method: 'POST' });
    } catch (_) {}
    try {
      localStorage.removeItem('panchved_patient_logged_in');
      localStorage.removeItem('panchved_patient_remember_me');
      localStorage.removeItem('ocayur_patient_user');
      localStorage.removeItem('panchved_patient_user');
      localStorage.removeItem('ocayur_user');
      localStorage.removeItem('panchved_user');
      localStorage.removeItem('ocayur_patient');
      localStorage.removeItem('panchved_patient');
      localStorage.removeItem('ocayur_prakruti_result');
      localStorage.removeItem('panchved_prakruti_result');
    } catch (_) {}
    showToast('Logged out successfully.');
    setTimeout(() => {
      window.location.href = '../index.html#logout';
    }, 350);
  }

  if (confirmLogoutBtn) {
    confirmLogoutBtn.addEventListener('click', async () => {
      confirmLogoutBtn.disabled = true;
      confirmLogoutBtn.innerHTML = '<span>Logging out...</span>';
      await performLogout();
    });
  }

  // =========================================================================
  // 1. Fetch Chat Thread & Doctors List
  // =========================================================================
  async function loadChatData(doctorId, isManualRefresh = false) {
    if (isManualRefresh && btnManualRefresh) {
      btnManualRefresh.classList.add('refreshing');
    }

    try {
      const params = new URLSearchParams();
      params.set('doctor_id', String(doctorId));
      if (cachedPhone) params.set('phone', cachedPhone);
      if (cachedPatientId) params.set('patient_id', String(cachedPatientId));
      if (cachedEmail) params.set('email', cachedEmail);

      params.set('_t', String(Date.now()));
      const res = await fetch(`../api/chat.php?${params.toString()}`, { cache: 'no-store' });
      const data = await res.json();

      if (data.table_missing) {
        patientChatMessages.innerHTML = `
          <div class="chat-empty-state">
            <div class="chat-empty-icon" style="background: #FDF2F2; color: #D32F2F;">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            </div>
            <h3 style="color: #25231F; margin: 0 0 8px;">Database Table Required</h3>
            <p style="font-size: 0.88rem; color: #5C564D; max-width: 480px; margin: 0 auto 16px;">
              The <code>chat_messages</code> table has not been created yet in the database.
            </p>
            <div style="background: #FAF6EE; padding: 12px 16px; border-radius: 8px; font-family: monospace; font-size: 0.8rem; text-align: left; max-width: 520px; border: 1px solid #ECE5D9;">
              CREATE TABLE IF NOT EXISTS \`chat_messages\` (<br>
              &nbsp;&nbsp;\`id\` INT(11) NOT NULL AUTO_INCREMENT,<br>
              &nbsp;&nbsp;\`doctor_id\` INT(11) NOT NULL,<br>
              &nbsp;&nbsp;\`patient_id\` INT(11) NOT NULL,<br>
              &nbsp;&nbsp;\`sender_type\` ENUM('doctor', 'patient') NOT NULL,<br>
              &nbsp;&nbsp;\`message\` TEXT NOT NULL,<br>
              &nbsp;&nbsp;\`is_seen\` TINYINT(1) NOT NULL DEFAULT 0,<br>
              &nbsp;&nbsp;\`seen_at\` DATETIME DEFAULT NULL,<br>
              &nbsp;&nbsp;\`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,<br>
              &nbsp;&nbsp;PRIMARY KEY (\`id\`)<br>
              );
            </div>
          </div>
        `;
        return;
      }

      if (data.success) {
        // Patient Header Update
        if (data.patient) {
          if (patientNameHeader) patientNameHeader.textContent = data.patient.full_name;
          if (patientIdHeader) patientIdHeader.textContent = data.patient.patient_id;
          if (patientAvatarEl) {
            patientAvatarEl.textContent = data.patient.initials || (data.patient.full_name ? data.patient.full_name.charAt(0).toUpperCase() : 'PT');
          }
        }

        // Doctor Header Update
        if (data.doctor) {
          activeDoctorId = data.doctor.id;
          if (activeDocName) activeDocName.textContent = data.doctor.full_name;
          if (activeDocRole) activeDocRole.textContent = data.doctor.expertise || 'Ayurveda Physician';
          if (activeDocExp) activeDocExp.textContent = data.doctor.area ? `${data.doctor.area}` : 'Specialist';
          if (activeDocAvatar) activeDocAvatar.textContent = data.doctor.initials || 'DR';
          if (patientChatInput) {
            patientChatInput.disabled = false;
            patientChatInput.placeholder = 'Type a message to doctor... (Press Enter to send, Shift+Enter for new line)';
          }
          if (btnSendMessage) btnSendMessage.disabled = false;
        } else {
          activeDoctorId = 0;
          if (activeDocName) activeDocName.textContent = 'Select a Doctor';
          if (activeDocRole) activeDocRole.textContent = 'Consultation';
          if (activeDocExp) activeDocExp.textContent = 'Choose from list';
          if (activeDocAvatar) activeDocAvatar.textContent = '--';
          if (patientChatInput) {
            patientChatInput.disabled = true;
            patientChatInput.placeholder = 'Select a doctor from the list first...';
          }
          if (btnSendMessage) btnSendMessage.disabled = true;
          if (patientChatLayout && window.innerWidth <= 900) {
            patientChatLayout.classList.add('show-doctors-list');
          }
        }

        // Doctors Sidebar List Update
        if (Array.isArray(data.doctors)) {
          allDoctors = data.doctors;
          if (docCountBadge) docCountBadge.textContent = `${allDoctors.length} Available`;
          renderDoctorsList(allDoctors);
        }

        // Messages Stream
        currentMessages = data.messages || [];
        renderMessagesStream(currentMessages);

        // Update timestamp
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        if (refreshTimestampText) {
          refreshTimestampText.textContent = `Last refreshed at ${timeStr}`;
        }

        if (isManualRefresh) {
          showToast('Messages & read receipts updated.');
        }
      } else {
        patientChatMessages.innerHTML = `
          <div class="chat-empty-state">
            <p style="color: #D32F2F;">${escapeHtml(data.message || 'Failed to load chat.')}</p>
          </div>
        `;
      }
    } catch (err) {
      console.error('Error loading chat:', err);
    } finally {
      hidePageLoader();
      if (btnManualRefresh) {
        setTimeout(() => {
          btnManualRefresh.classList.remove('refreshing');
        }, 400);
      }
    }
  }

  // =========================================================================
  // 2. Render Doctors in Left Sidebar
  // =========================================================================
  function renderDoctorsList(doctors) {
    if (!chatDoctorsList) return;

    if (doctors.length === 0) {
      chatDoctorsList.innerHTML = `
        <li style="padding: 24px; text-align: center; color: #8E877B; font-size: 0.85rem;">
          No doctors found.
        </li>
      `;
      return;
    }

    chatDoctorsList.innerHTML = doctors.map(d => {
      const isActive = (d.id === activeDoctorId) ? 'active' : '';
      const unreadBadge = (d.unread_count > 0)
        ? `<span class="patient-unread-badge" style="background: #723F1E; color: #fff; font-size: 0.72rem; font-weight: 700; padding: 1px 6px; border-radius: 10px;">${d.unread_count}</span>`
        : '';
      const displaySnippet = d.last_message || 'Start consultation';

      return `
        <li class="doctor-conv-item ${isActive}" data-id="${d.id}">
          <div class="doctor-conv-avatar">${escapeHtml(d.initials || 'DR')}</div>
          <div class="doctor-conv-info">
            <div class="doctor-conv-top">
              <span class="doctor-conv-name">${escapeHtml(d.full_name)}</span>
              <span class="doctor-conv-time">${escapeHtml(d.last_message_time || '')}</span>
            </div>
            <p class="doctor-conv-role">${escapeHtml(d.expertise || 'Doctor')}</p>
            <div class="doctor-conv-bottom">
              <p class="doctor-conv-snippet">${escapeHtml(displaySnippet)}</p>
              ${unreadBadge}
            </div>
          </div>
        </li>
      `;
    }).join('');

    chatDoctorsList.querySelectorAll('.doctor-conv-item').forEach(item => {
      item.addEventListener('click', () => {
        const dId = parseInt(item.getAttribute('data-id'), 10);
        if (patientChatLayout) {
          patientChatLayout.classList.remove('show-doctors-list');
        }
        if (dId && dId !== activeDoctorId) {
          activeDoctorId = dId;

          const newUrl = new URL(window.location.href);
          newUrl.searchParams.set('doctor_id', activeDoctorId);
          window.history.pushState({}, '', newUrl);

          chatDoctorsList.querySelectorAll('.doctor-conv-item').forEach(el => el.classList.remove('active'));
          item.classList.add('active');

          loadChatData(activeDoctorId);
        }
      });
    });
  }

  // Filter Doctors by search
  if (doctorFilterInput) {
    doctorFilterInput.addEventListener('input', () => {
      const q = doctorFilterInput.value.toLowerCase().trim();
      if (!q) {
        renderDoctorsList(allDoctors);
        return;
      }
      const filtered = allDoctors.filter(d =>
        (d.full_name && d.full_name.toLowerCase().includes(q)) ||
        (d.expertise && d.expertise.toLowerCase().includes(q)) ||
        (d.area && d.area.toLowerCase().includes(q))
      );
      renderDoctorsList(filtered);
    });
  }

  // =========================================================================
  // 3. Render Messages with Read Receipts
  // =========================================================================
  function renderMessagesStream(messages) {
    if (!patientChatMessages) return;

    if (!activeDoctorId || activeDoctorId <= 0) {
      patientChatMessages.innerHTML = `
        <div class="chat-empty-state">
          <div class="chat-empty-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
          </div>
          <h3 style="font-size: 1.05rem; color: #25231F; margin: 0 0 4px;">Select a doctor to start chatting</h3>
          <p style="font-size: 0.85rem; color: #5C564D; margin: 0;">Doctors you have messaged, consulted, or enrolled with appear at the top of the list.</p>
        </div>
      `;
      return;
    }

    if (!messages || messages.length === 0) {
      patientChatMessages.innerHTML = `
        <div class="chat-empty-state">
          <div class="chat-empty-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
          </div>
          <h3 style="font-size: 1.05rem; color: #25231F; margin: 0 0 4px;">No messages with this doctor yet</h3>
          <p style="font-size: 0.85rem; color: #5C564D; margin: 0;">Type your medical query or symptoms below to send to doctor.</p>
        </div>
      `;
      return;
    }

    let html = '';
    let lastDate = '';

    messages.forEach(msg => {
      // Date divider
      if (msg.date !== lastDate) {
        html += `
          <div class="chat-date-divider">
            <span class="chat-date-pill">${escapeHtml(msg.date)}</span>
          </div>
        `;
        lastDate = msg.date;
      }

      const isPatient = (msg.sender_type === 'patient');
      const rowClass = isPatient ? 'patient-msg' : 'doctor-msg';

      // Read Receipt indicator for Patient's sent messages
      let readReceiptHtml = '';
      if (isPatient) {
        if (msg.is_seen === 1) {
          const seenTime = msg.seen_at_display ? `at ${msg.seen_at_display}` : '';
          readReceiptHtml = `
            <span class="read-receipt-badge seen" title="Seen by doctor ${seenTime}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
                <polyline points="15 6 9 12"></polyline>
              </svg>
              <span>Seen ${seenTime}</span>
            </span>
          `;
        } else {
          readReceiptHtml = `
            <span class="read-receipt-badge unseen" title="Sent. Doctor has not refreshed yet.">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              <span>Unseen</span>
            </span>
          `;
        }
      }

      html += `
        <div class="chat-message-row ${rowClass}" id="pat-msg-${msg.id}">
          <div class="chat-bubble">
            ${escapeHtml(msg.message).replace(/\n/g, '<br>')}
          </div>
          <div class="chat-msg-meta">
            <span class="chat-msg-time">${escapeHtml(msg.time)}</span>
            ${readReceiptHtml}
          </div>
        </div>
      `;
    });

    patientChatMessages.innerHTML = html;
    scrollToBottom();
  }

  function scrollToBottom() {
    if (patientChatMessages) {
      requestAnimationFrame(() => {
        patientChatMessages.scrollTop = patientChatMessages.scrollHeight;
      });
    }
  }

  // =========================================================================
  // 4. Send Message (Patient -> Doctor)
  // =========================================================================
  async function sendMessage() {
    if (isSending || !patientChatInput) return;
    if (!activeDoctorId || activeDoctorId <= 0) {
      showToast('Please select a doctor first.');
      return;
    }
    const text = patientChatInput.value.trim();
    if (!text) return;

    isSending = true;
    if (btnSendMessage) btnSendMessage.disabled = true;

    try {
      const response = await fetch('../api/chat.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          doctor_id: activeDoctorId,
          message: text,
          phone: cachedPhone,
          patient_id: cachedPatientId,
          email: cachedEmail
        })
      });

      const result = await response.json();
      if (result.success && result.message_item) {
        patientChatInput.value = '';
        patientChatInput.style.height = 'auto';

        currentMessages.push(result.message_item);
        renderMessagesStream(currentMessages);

        showToast('Message sent. Marked as Unseen until doctor refreshes.');
      } else {
        showToast(result.message || 'Failed to send message.');
      }
    } catch (err) {
      console.error('Error sending message:', err);
      showToast('Error connecting to chat server.');
    } finally {
      isSending = false;
      if (btnSendMessage) btnSendMessage.disabled = false;
      patientChatInput.focus();
    }
  }

  if (patientChatForm) {
    patientChatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      sendMessage();
    });
  }

  if (patientChatInput) {
    patientChatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    patientChatInput.addEventListener('input', () => {
      patientChatInput.style.height = 'auto';
      patientChatInput.style.height = Math.min(patientChatInput.scrollHeight, 120) + 'px';
    });
  }

  // =========================================================================
  // 5. Manual Refresh Button Listener
  // =========================================================================
  if (btnManualRefresh) {
    btnManualRefresh.addEventListener('click', () => {
      loadChatData(activeDoctorId, true);
    });
  }

  window.addEventListener('ocayur:alerts-updated', () => {
    loadChatData(activeDoctorId, false);
  });

  // Initialize
  loadChatData(activeDoctorId);
});
