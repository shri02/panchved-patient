/**
 * Ocayur Patient Portal - Consultations Engine
 * Handles: Tabs, Search Filtering, Google Meet Copying, View Details Modal,
 * Medical Prescription Modal, and Booking Modal Flow.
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
  setTimeout(hidePageLoader, 350);

  // Navigation & Drawer Elements
  const mobileMenuToggle = document.getElementById('mobileMenuToggle');
  const dashboardSidebar = document.getElementById('dashboardSidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');

  // Tabs Elements (Screens 1 & 2)
  const tabMyAppointments = document.getElementById('tabMyAppointments');
  const tabAppointmentHistory = document.getElementById('tabAppointmentHistory');
  const myAppointmentsContent = document.getElementById('myAppointmentsContent');
  const appointmentHistoryContent = document.getElementById('appointmentHistoryContent');

  // Search & Toolbar Elements
  const consultSearchInput = document.getElementById('consultSearchInput');
  const btnBookConsultCTA = document.getElementById('btnBookConsultCTA');
  const btnRefreshConsultations = document.getElementById('btnRefreshConsultations');

  // Modals Elements
  // Modal 1: View Appointment History Details (Screen 3)
  const viewAppointmentModal = document.getElementById('viewAppointmentModal');
  const closeViewModalBtn = document.getElementById('closeViewModalBtn');
  const viewDetailId = document.getElementById('viewDetailId');
  const viewDetailDate = document.getElementById('viewDetailDate');
  const viewDetailTime = document.getElementById('viewDetailTime');
  const viewDetailDoctor = document.getElementById('viewDetailDoctor');
  const viewDetailDuration = document.getElementById('viewDetailDuration');
  const viewDetailAgenda = document.getElementById('viewDetailAgenda');
  const btnOpenPrescriptionModal = document.getElementById('btnOpenPrescriptionModal');

  // Modal 2: Medical Prescription Document (Screen 4)
  const prescriptionModal = document.getElementById('prescriptionModal');
  const closePrescriptionModalBtn = document.getElementById('closePrescriptionModalBtn');
  const btnPrintPrescription = document.getElementById('btnPrintPrescription');
  const btnDownloadPrescription = document.getElementById('btnDownloadPrescription');

  // Modal 3: Online Ayurved Consultation Booking Modal
  const consultationModal = document.getElementById('consultationModal');
  const closeConsultationModalBtn = document.getElementById('closeConsultationModalBtn');
  const consultationBookingForm = document.getElementById('consultationBookingForm');
  const consultDoctor = document.getElementById('consultDoctor');
  const consultName = document.getElementById('consultName');
  const consultMobile = document.getElementById('consultMobile');
  const consultEmail = document.getElementById('consultEmail');
  const consultDate = document.getElementById('consultDate');
  const btnDateCalendar = document.getElementById('btnDateCalendar');
  const nativeDatePicker = document.getElementById('nativeDatePicker');
  const consultStartTime = document.getElementById('consultStartTime');
  const btnStartTimeClock = document.getElementById('btnStartTimeClock');
  const startTimeDropdown = document.getElementById('startTimeDropdown');
  const consultEndTime = document.getElementById('consultEndTime');
  const btnEndTimeClock = document.getElementById('btnEndTimeClock');
  const consultAgenda = document.getElementById('consultAgenda') || document.getElementById('consultComplaint');
  const submitConsultationBtn = document.getElementById('submitConsultationBtn');

  // Helper: Toast Message
  const showToast = (message, isError = false) => {
    if (!toast || !toastMsg) return;
    toastMsg.textContent = message;
    toast.style.background = isError ? '#ef4444' : '#1e293b';
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 3200);
  };

  // Helper: Close Any Active Modal
  const closeAllModals = () => {
    [viewAppointmentModal, prescriptionModal, consultationModal].forEach(modal => {
      if (modal) {
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
      }
    });
    document.body.style.overflow = '';
  };

  // Mobile Menu Drawer Toggle
  const toggleMobileSidebar = (open) => {
    if (!dashboardSidebar || !sidebarOverlay) return;
    const shouldOpen = open !== undefined ? open : !dashboardSidebar.classList.contains('open');
    if (shouldOpen) {
      dashboardSidebar.classList.add('open');
      sidebarOverlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    } else {
      dashboardSidebar.classList.remove('open');
      sidebarOverlay.classList.remove('active');
      document.body.style.overflow = '';
    }
  };

  if (mobileMenuToggle) {
    mobileMenuToggle.addEventListener('click', () => toggleMobileSidebar());
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', () => {
      toggleMobileSidebar(false);
      closeAllModals();
    });
  }

  // Synchronize authenticated user header details
  const applyUserHeader = (user, patient) => {
    const fullName = patient?.full_name || user?.full_name;
    const patientId = patient?.patient_id || ('P00' + (user?.id || 1));

    if (fullName) {
      const userName = document.getElementById('userName');
      if (userName) userName.textContent = fullName;
      const userGreeting = document.getElementById('userGreeting');
      if (userGreeting) userGreeting.textContent = `Good Morning ${fullName}!`;
      const upc = document.getElementById('userProfileCard');
      if (upc) upc.setAttribute('aria-label', `User profile: ${fullName}, Patient ID ${patientId}`);
      const mua = document.querySelector('.mobile-user-avatar');
      if (mua) mua.setAttribute('title', `${fullName} (${patientId})`);
    }
    if (patientId) {
      const patientIdEl = document.getElementById('patientId');
      if (patientIdEl) patientIdEl.textContent = patientId;
    }
  };

  let cachedUser = null;
  let cachedPatient = null;
  let cachedPhone = '';
  let cachedPatientId = '';
  try {
    const storedUser = JSON.parse((localStorage.getItem('ocayur_user') || localStorage.getItem('panchved_user')) || 'null');
    const storedPatient = JSON.parse((localStorage.getItem('ocayur_patient') || localStorage.getItem('panchved_patient')) || 'null');
    if (storedUser || storedPatient) {
      cachedUser = storedUser;
      cachedPatient = storedPatient;
      applyUserHeader(storedUser, storedPatient);
      cachedPhone = storedPatient?.phone_number || storedUser?.phone_number || '';
      cachedPatientId = storedPatient?.patient_id || '';
    }
  } catch (err) {}

  const syncHeaderFromDB = async () => {
    try {
      const params = new URLSearchParams();
      if (cachedPhone) params.append('phone', cachedPhone);
      if (cachedPatientId) params.append('patient_id', cachedPatientId);
      const res = await fetch('../api/profile.php' + (params.toString() ? `?${params.toString()}` : ''));
      if (res.ok) {
        const data = await res.json();
        if (data.success && (data.patient || data.user)) {
          const prevPhone = cachedPhone;
          if (data.patient) {
            cachedPatient = data.patient;
            try { localStorage.setItem('ocayur_patient', JSON.stringify(data.patient)); } catch (e) {}
            if (data.patient.phone_number) cachedPhone = data.patient.phone_number;
            if (data.patient.patient_id) cachedPatientId = data.patient.patient_id;
          }
          if (data.user) {
            cachedUser = data.user;
            try { localStorage.setItem('ocayur_user', JSON.stringify(data.user)); } catch (e) {}
            if (!cachedPhone && data.user.phone_number) cachedPhone = data.user.phone_number;
          }
          applyUserHeader(data.user, data.patient);
          if (!prevPhone && cachedPhone) {
            loadAppointmentsFromDB();

  // Check initial hash on load (after applySearchFilter & render tables are initialized)
  if (window.location.hash === '#history' || window.location.hash === '#appointment-history') {
    switchTab('history');
  }
          }
        }
      }
    } catch (e) {}
  };
  syncHeaderFromDB();

  // Logout Modal Handlers
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutModal = document.getElementById('logoutModal');
  const closeLogoutModalBtn = document.getElementById('closeLogoutModalBtn');
  const cancelLogoutBtn = document.getElementById('cancelLogoutBtn');
  const confirmLogoutBtn = document.getElementById('confirmLogoutBtn');

  const openLogoutModal = () => {
    if (logoutModal) {
      logoutModal.classList.add('active');
      logoutModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }
  };

  const closeLogoutModal = () => {
    if (logoutModal) {
      logoutModal.classList.remove('active');
      logoutModal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }
  };

  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openLogoutModal();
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

  if (confirmLogoutBtn) {
    confirmLogoutBtn.addEventListener('click', async () => {
      confirmLogoutBtn.disabled = true;
      confirmLogoutBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="animation: spin 0.8s linear infinite; margin-right: 6px;">
          <circle cx="12" cy="12" r="10" stroke-opacity="0.25" stroke="currentColor"></circle>
          <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor"></path>
        </svg>
        <span>Logging out...</span>
      `;
      try { await fetch('../api/logout.php', { method: 'POST' }); } catch (err) {}
      try {
        localStorage.removeItem('ocayur_user'); localStorage.removeItem('panchved_user');
        localStorage.removeItem('ocayur_patient'); localStorage.removeItem('panchved_patient');
        localStorage.removeItem('ocayur_prakruti_result'); localStorage.removeItem('panchved_prakruti_result');
      } catch (e) {}
      showToast('Logged out successfully.');
      setTimeout(() => { window.location.href = '../index.html'; }, 350);
    });
  }

  // ========================================================
  // 1. TABS SWITCHING (Screen 1 vs Screen 2)
  // ========================================================
  const switchTab = (tabName) => {
    if (tabName === 'history') {
      tabMyAppointments?.classList.remove('active');
      tabMyAppointments?.setAttribute('aria-selected', 'false');
      tabAppointmentHistory?.classList.add('active');
      tabAppointmentHistory?.setAttribute('aria-selected', 'true');

      // Remove / Hide Book Consultation CTA on Appointment History view
      if (btnBookConsultCTA) {
        btnBookConsultCTA.style.display = 'none';
      }

      if (myAppointmentsContent) myAppointmentsContent.style.display = 'none';
      if (appointmentHistoryContent) {
        appointmentHistoryContent.style.display = 'block';
        appointmentHistoryContent.style.animation = 'none';
        void appointmentHistoryContent.offsetWidth;
        appointmentHistoryContent.style.animation = 'fadeInCard 0.28s ease-out forwards';
      }
      history.replaceState(null, '', '#history');
      applySearchFilter();
    } else {
      tabAppointmentHistory?.classList.remove('active');
      tabAppointmentHistory?.setAttribute('aria-selected', 'false');
      tabMyAppointments?.classList.add('active');
      tabMyAppointments?.setAttribute('aria-selected', 'true');

      // Restore Book Consultation CTA on My Appointments view
      if (btnBookConsultCTA) {
        btnBookConsultCTA.style.display = '';
      }

      if (appointmentHistoryContent) appointmentHistoryContent.style.display = 'none';
      if (myAppointmentsContent) {
        myAppointmentsContent.style.display = 'block';
        myAppointmentsContent.style.animation = 'none';
        void myAppointmentsContent.offsetWidth;
        myAppointmentsContent.style.animation = 'fadeInCard 0.28s ease-out forwards';
      }
      history.replaceState(null, '', '#my-appointments');
      applySearchFilter();
    }
  };

  if (tabMyAppointments) {
    tabMyAppointments.addEventListener('click', () => switchTab('my-appointments'));
  }

  if (tabAppointmentHistory) {
    tabAppointmentHistory.addEventListener('click', () => switchTab('history'));
  }

  // (Initial tab check performed after appointment & search handlers are defined)

  // ========================================================
  // 2. SEARCH FILTERING (Shows "No records found" on 0 matches)
  // ========================================================
  // ========================================================
  // 3. DYNAMIC APPOINTMENTS INTEGRATION (UPCOMING & HISTORY)
  // ========================================================
  let loadedMyAppts = [];
  let loadedHistoryAppts = [];
  let currentMyApptPage = 1;
  let currentHistoryPage = 1;
  const itemsPerPage = 5;

  const btnMyApptsPrev = document.getElementById('btnMyApptsPrev');
  const btnMyApptsNext = document.getElementById('btnMyApptsNext');
  const myApptsPageLabel = document.getElementById('myApptsPageLabel');
  const myApptsCountText = document.getElementById('myApptsCountText');

  const btnHistoryPrev = document.getElementById('btnHistoryPrev');
  const btnHistoryNext = document.getElementById('btnHistoryNext');
  const historyPageLabel = document.getElementById('historyPageLabel');
  const historyCountText = document.getElementById('historyCountText');

  const formatDate = (dateStr) => {
    if (!dateStr) return '2 Sept 2026';
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      const parts = dateStr.split('-');
      const year = parts[0];
      const monthIndex = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
      const month = months[monthIndex] || parts[1];
      return `${day} ${month} ${year}`;
    }
    return dateStr;
  };

  const formatDuration = (dur) => {
    if (!dur) return '45 mins';
    if (/^\d+$/.test(dur)) return `${dur} mins`;
    if (typeof dur === 'string' && !dur.toLowerCase().includes('min')) return `${dur} mins`;
    return dur;
  };

  const getMeetLink = (doctorName, apptId) => {
    return '';
  };

  const escapeHtml = (str) => {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  // Bind copy button for Google Meet links in My Appointments
  const bindMeetLinkButtons = () => {
    const meetLinkButtons = document.querySelectorAll('.meet-link-btn');
    meetLinkButtons.forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const link = btn.getAttribute('data-link') || 'https://meet.google.com/ocayur-consult';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link)
            .then(() => showToast('Google Meet link copied to clipboard!'))
            .catch(() => showToast('Google Meet link: ' + link));
        } else {
          showToast('Google Meet link: ' + link);
        }
      };
    });
  };

  let activeSelectedAppt = null;

  // Bind view details button in Appointment History
  const bindViewHistoryButtons = () => {
    const viewHistoryButtons = document.querySelectorAll('.btn-view-history');
    viewHistoryButtons.forEach(btn => {
      btn.onclick = (e) => {
        e.preventDefault();
        const apptDbId = btn.getAttribute('data-db-id') || btn.getAttribute('data-id');
        const apptCode = btn.getAttribute('data-id');

        // Look up full database record from loadedHistoryAppts
        const found = loadedHistoryAppts.find(a => String(a.id) === String(apptDbId) || a.appointment_id === apptCode);
        if (found) {
          activeSelectedAppt = found;
        } else {
          activeSelectedAppt = {
            id: apptDbId,
            appointment_id: apptCode,
            appointment_date: btn.getAttribute('data-date'),
            appointment_time: btn.getAttribute('data-time'),
            doctor_name: btn.getAttribute('data-doctor'),
            duration: btn.getAttribute('data-duration'),
            complaint: btn.getAttribute('data-complaint') || btn.getAttribute('data-agenda'),
            agenda: btn.getAttribute('data-complaint') || btn.getAttribute('data-agenda'),
            patient_name: btn.getAttribute('data-patient'),
            prescription: btn.getAttribute('data-prescription'),
            notes: btn.getAttribute('data-notes')
          };
        }

        const id = activeSelectedAppt.appointment_id || ('APT-' + activeSelectedAppt.id);
        const date = formatDate(activeSelectedAppt.appointment_date);
        const time = activeSelectedAppt.appointment_time || '03:00 - 03:45 PM';
        const doctor = activeSelectedAppt.doctor_name || 'Dr. Rohit Mehra';
        const duration = formatDuration(activeSelectedAppt.duration);
        const complaint = activeSelectedAppt.complaint || activeSelectedAppt.agenda || 'Ayurvedic consultation and pulse diagnostics review';

        if (viewDetailId) viewDetailId.textContent = id;
        if (viewDetailDate) viewDetailDate.textContent = date;
        if (viewDetailTime) viewDetailTime.textContent = time;
        if (viewDetailDoctor) viewDetailDoctor.textContent = doctor;
        if (viewDetailDuration) viewDetailDuration.textContent = duration;
        if (viewDetailAgenda) viewDetailAgenda.textContent = complaint;

        const hasRx = Boolean(
          (activeSelectedAppt.has_prescription && activeSelectedAppt.prescription_data) ||
          (activeSelectedAppt.prescription && typeof activeSelectedAppt.prescription === 'string' && activeSelectedAppt.prescription.trim().startsWith('{'))
        );
        if (btnOpenPrescriptionModal) {
          if (hasRx) {
            btnOpenPrescriptionModal.textContent = 'View Prescription';
            btnOpenPrescriptionModal.style.color = '#723F1E';
          } else {
            btnOpenPrescriptionModal.textContent = 'View Prescription (Not Issued)';
            btnOpenPrescriptionModal.style.color = '#94a3b8';
          }
        }

        if (viewAppointmentModal) {
          viewAppointmentModal.classList.add('active');
          viewAppointmentModal.setAttribute('aria-hidden', 'false');
          document.body.style.overflow = 'hidden';
        }
      };
    });
  };

  // Render Table 1: My Appointments (Upcoming: date & time > now)
  const renderMyAppointmentsTable = () => {
    const tableBody = document.getElementById('myAppointmentsTableBody');
    if (!tableBody) return;

    if (!loadedMyAppts || loadedMyAppts.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 32px; color: #64748b;">
            No upcoming consultation appointments found.
          </td>
        </tr>
      `;
      if (myApptsCountText) myApptsCountText.textContent = 'Showing 0 items';
      if (myApptsPageLabel) myApptsPageLabel.textContent = '1 of 1';
      if (btnMyApptsPrev) btnMyApptsPrev.disabled = true;
      if (btnMyApptsNext) btnMyApptsNext.disabled = true;
      return;
    }

    const totalItems = loadedMyAppts.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
    if (currentMyApptPage > totalPages) currentMyApptPage = totalPages;
    if (currentMyApptPage < 1) currentMyApptPage = 1;

    const startIdx = (currentMyApptPage - 1) * itemsPerPage;
    const endIdx = Math.min(startIdx + itemsPerPage, totalItems);
    const pageItems = loadedMyAppts.slice(startIdx, endIdx);

    tableBody.innerHTML = pageItems.map(appt => {
      const apptId = appt.appointment_id || ('APT-' + appt.id);
      const dateFormatted = formatDate(appt.appointment_date);
      const timeVal = appt.appointment_time || '3:00 PM';
      const doctorName = appt.doctor_name || 'Dr. Rohit Mishra';
      const complaintText = appt.complaint || appt.agenda || appt.service_type || 'Ayurvedic consultation and pulse diagnostics';
      const durationVal = formatDuration(appt.duration);
      const realMeetLink = (appt.meet_link && String(appt.meet_link).trim() !== '') ? String(appt.meet_link).trim() : '';
      const meetButtonHtml = realMeetLink ? `
            <a href="${escapeHtml(realMeetLink)}" target="_blank" rel="noopener noreferrer" class="meet-link-btn" title="Join Google Meet Consultation" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; background: #0284c7; color: #ffffff; border-radius: 6px; text-decoration: none; font-size: 0.8rem; font-weight: 600; transition: all 0.2s ease;">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M15 10l5-5v14l-5-5"></path>
                <rect x="2" y="6" width="13" height="12" rx="2"></rect>
              </svg>
              <span>Join Meet</span>
            </a>
      ` : `
            <span class="meet-pending-badge" title="Doctor will update the Google Meet link prior to consultation" style="display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 6px; font-size: 0.78rem; font-weight: 600; background: #fef3c7; color: #92400e; border: 1px solid #fde68a;">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <span>Link Pending</span>
            </span>
      `;

      return `
        <tr>
          <td class="table-id-cell">${escapeHtml(apptId)}</td>
          <td class="table-date-cell">${escapeHtml(dateFormatted)}</td>
          <td class="table-time-cell">${escapeHtml(timeVal)}</td>
          <td class="table-doctor-cell">${escapeHtml(doctorName)}</td>
          <td class="table-agenda-cell" title="${escapeHtml(complaintText)}">${escapeHtml(complaintText)}</td>
          <td class="table-duration-cell">${escapeHtml(durationVal)}</td>
          <td class="table-action-cell" style="display: flex; align-items: center; gap: 8px;">
            <a href="../chat/chat.html?doctor_id=${escapeHtml(appt.doctor_id || 1)}" class="btn-chat-action" title="Chat with ${escapeHtml(doctorName)}" style="display: inline-flex; align-items: center; gap: 5px; padding: 6px 12px; background: #723F1E; color: #ffffff; border-radius: 6px; text-decoration: none; font-size: 0.8rem; font-weight: 600; transition: all 0.2s ease;">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
              <span>Chat</span>
            </a>
            ${meetButtonHtml}
          </td>
        </tr>
      `;
    }).join('');

    if (myApptsPageLabel) myApptsPageLabel.textContent = `${currentMyApptPage} of ${totalPages}`;
    if (myApptsCountText) myApptsCountText.textContent = `Showing ${startIdx + 1} to ${endIdx} of ${totalItems} items`;
    if (btnMyApptsPrev) btnMyApptsPrev.disabled = currentMyApptPage === 1;
    if (btnMyApptsNext) btnMyApptsNext.disabled = currentMyApptPage === totalPages;

    bindMeetLinkButtons();
  };

  // Render Table 2: Appointment History (Past: date & time <= now)
  const renderAppointmentHistoryTable = () => {
    const tableBody = document.getElementById('appointmentHistoryTableBody');
    if (!tableBody) return;

    if (!loadedHistoryAppts || loadedHistoryAppts.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 32px; color: #64748b;">
            No past consultation history found.
          </td>
        </tr>
      `;
      if (historyCountText) historyCountText.textContent = 'Showing 0 items';
      if (historyPageLabel) historyPageLabel.textContent = '1 of 1';
      if (btnHistoryPrev) btnHistoryPrev.disabled = true;
      if (btnHistoryNext) btnHistoryNext.disabled = true;
      return;
    }

    const totalItems = loadedHistoryAppts.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
    if (currentHistoryPage > totalPages) currentHistoryPage = totalPages;
    if (currentHistoryPage < 1) currentHistoryPage = 1;

    const startIdx = (currentHistoryPage - 1) * itemsPerPage;
    const endIdx = Math.min(startIdx + itemsPerPage, totalItems);
    const pageItems = loadedHistoryAppts.slice(startIdx, endIdx);

    tableBody.innerHTML = pageItems.map(appt => {
      const apptId = appt.appointment_id || ('ABC-' + String(appt.id).padStart(3, '0'));
      const dateFormatted = formatDate(appt.appointment_date);
      const timeVal = appt.appointment_time || '3:00 PM';
      const doctorName = appt.doctor_name || 'Dr. Rohit Mehra';
      const complaintText = appt.complaint || appt.agenda || appt.service_type || 'Ayurvedic consultation and pulse diagnostics review';
      const durationVal = formatDuration(appt.duration);
      const prescriptionData = typeof appt.prescription === 'object' ? JSON.stringify(appt.prescription) : (appt.prescription || '');

      return `
        <tr>
          <td class="table-id-cell">${escapeHtml(apptId)}</td>
          <td class="table-date-cell">${escapeHtml(dateFormatted)}</td>
          <td class="table-time-cell">${escapeHtml(timeVal)}</td>
          <td class="table-doctor-cell">${escapeHtml(doctorName)}</td>
          <td class="table-agenda-cell" title="${escapeHtml(complaintText)}">${escapeHtml(complaintText)}</td>
          <td class="table-duration-cell">${escapeHtml(durationVal)}</td>
          <td class="table-action-cell" style="display: flex; align-items: center; gap: 8px;">
            <a href="../chat/chat.html?doctor_id=${escapeHtml(appt.doctor_id || 1)}" class="btn-chat-action" title="Chat with ${escapeHtml(doctorName)}" style="display: inline-flex; align-items: center; gap: 5px; padding: 6px 12px; background: #FAF6EE; color: #723F1E; border: 1px solid #ECE5D9; border-radius: 6px; text-decoration: none; font-size: 0.8rem; font-weight: 600; transition: all 0.2s ease;">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
              <span>Chat</span>
            </a>
            <button 
              type="button" 
              class="btn-view-history" 
              data-db-id="${escapeHtml(appt.id)}"
              data-id="${escapeHtml(apptId)}" 
              data-date="${escapeHtml(dateFormatted)}" 
              data-time="${escapeHtml(timeVal)}" 
              data-doctor="${escapeHtml(doctorName)}" 
              data-duration="${escapeHtml(durationVal)}" 
              data-complaint="${escapeHtml(complaintText)}"
              data-agenda="${escapeHtml(complaintText)}"
              data-patient="${escapeHtml(appt.patient_name || '')}"
              data-prescription="${escapeHtml(prescriptionData)}"
              data-notes="${escapeHtml(appt.notes || '')}"
            >
              <span>View</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            </button>
          </td>
        </tr>
      `;
    }).join('');

    if (historyPageLabel) historyPageLabel.textContent = `${currentHistoryPage} of ${totalPages}`;
    if (historyCountText) historyCountText.textContent = `Showing ${startIdx + 1} to ${endIdx} of ${totalItems} items`;
    if (btnHistoryPrev) btnHistoryPrev.disabled = currentHistoryPage === 1;
    if (btnHistoryNext) btnHistoryNext.disabled = currentHistoryPage === totalPages;

    bindViewHistoryButtons();
  };

  function applySearchFilter() {
    const term = consultSearchInput ? consultSearchInput.value.toLowerCase().trim() : '';
    const isHistoryTab = (appointmentHistoryContent && appointmentHistoryContent.style.display !== 'none');

    if (isHistoryTab) {
      const tableBody = document.getElementById('appointmentHistoryTableBody');
      if (!tableBody) return;

      if (!term) {
        renderAppointmentHistoryTable();
        return;
      }

      const filtered = (loadedHistoryAppts || []).filter(appt => {
        const apptId = (appt.appointment_id || ('ABC-' + String(appt.id).padStart(3, '0'))).toLowerCase();
        const dateFormatted = formatDate(appt.appointment_date).toLowerCase();
        const timeVal = (appt.appointment_time || '').toLowerCase();
        const doctorName = (appt.doctor_name || '').toLowerCase();
        const complaintText = (appt.complaint || appt.agenda || appt.service_type || '').toLowerCase();
        const durationVal = formatDuration(appt.duration).toLowerCase();

        return apptId.includes(term) ||
               dateFormatted.includes(term) ||
               timeVal.includes(term) ||
               doctorName.includes(term) ||
               complaintText.includes(term) ||
               durationVal.includes(term);
      });

      if (filtered.length === 0) {
        tableBody.innerHTML = `
          <tr class="no-records-row">
            <td colspan="7" style="text-align: center; padding: 36px 20px; color: #64748b; font-size: 14px; font-weight: 500;">
              No records found
            </td>
          </tr>
        `;
        if (historyCountText) historyCountText.textContent = 'Showing 0 items';
        if (historyPageLabel) historyPageLabel.textContent = '1 of 1';
        if (btnHistoryPrev) btnHistoryPrev.disabled = true;
        if (btnHistoryNext) btnHistoryNext.disabled = true;
      } else {
        tableBody.innerHTML = filtered.map(appt => {
          const apptId = appt.appointment_id || ('ABC-' + String(appt.id).padStart(3, '0'));
          const dateFormatted = formatDate(appt.appointment_date);
          const timeVal = appt.appointment_time || '3:00 PM';
          const doctorName = appt.doctor_name || 'Dr. Rohit Mehra';
          const complaintText = appt.complaint || appt.agenda || appt.service_type || 'Ayurvedic consultation and pulse diagnostics review';
          const durationVal = formatDuration(appt.duration);
          const prescriptionData = typeof appt.prescription === 'object' ? JSON.stringify(appt.prescription) : (appt.prescription || '');

          return `
            <tr>
              <td class="table-id-cell">${escapeHtml(apptId)}</td>
              <td class="table-date-cell">${escapeHtml(dateFormatted)}</td>
              <td class="table-time-cell">${escapeHtml(timeVal)}</td>
              <td class="table-doctor-cell">${escapeHtml(doctorName)}</td>
              <td class="table-agenda-cell" title="${escapeHtml(complaintText)}">${escapeHtml(complaintText)}</td>
              <td class="table-duration-cell">${escapeHtml(durationVal)}</td>
              <td class="table-action-cell" style="display: flex; align-items: center; gap: 8px;">
                <a href="../chat/chat.html?doctor_id=${escapeHtml(appt.doctor_id || 1)}" class="btn-chat-action" title="Chat with ${escapeHtml(doctorName)}" style="display: inline-flex; align-items: center; gap: 5px; padding: 6px 12px; background: #FAF6EE; color: #723F1E; border: 1px solid #ECE5D9; border-radius: 6px; text-decoration: none; font-size: 0.8rem; font-weight: 600; transition: all 0.2s ease;">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                  </svg>
                  <span>Chat</span>
                </a>
                <button 
                  type="button" 
                  class="btn-view-history" 
                  data-db-id="${escapeHtml(appt.id)}"
                  data-id="${escapeHtml(apptId)}" 
                  data-date="${escapeHtml(dateFormatted)}" 
                  data-time="${escapeHtml(timeVal)}" 
                  data-doctor="${escapeHtml(doctorName)}" 
                  data-duration="${escapeHtml(durationVal)}" 
                  data-complaint="${escapeHtml(complaintText)}"
                  data-agenda="${escapeHtml(complaintText)}"
                  data-patient="${escapeHtml(appt.patient_name || '')}"
                  data-prescription="${escapeHtml(prescriptionData)}"
                  data-notes="${escapeHtml(appt.notes || '')}"
                >
                  <span>View</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                </button>
              </td>
            </tr>
          `;
        }).join('');

        if (historyCountText) historyCountText.textContent = `Showing ${filtered.length} matching item${filtered.length > 1 ? 's' : ''}`;
        if (historyPageLabel) historyPageLabel.textContent = '1 of 1';
        if (btnHistoryPrev) btnHistoryPrev.disabled = true;
        if (btnHistoryNext) btnHistoryNext.disabled = true;
        bindViewHistoryButtons();
      }
    } else {
      const tableBody = document.getElementById('myAppointmentsTableBody');
      if (!tableBody) return;

      if (!term) {
        renderMyAppointmentsTable();
        return;
      }

      const filtered = (loadedMyAppts || []).filter(appt => {
        const apptId = (appt.appointment_id || ('APT-' + appt.id)).toLowerCase();
        const dateFormatted = formatDate(appt.appointment_date).toLowerCase();
        const timeVal = (appt.appointment_time || '').toLowerCase();
        const doctorName = (appt.doctor_name || '').toLowerCase();
        const complaintText = (appt.complaint || appt.agenda || appt.service_type || '').toLowerCase();
        const durationVal = formatDuration(appt.duration).toLowerCase();

        return apptId.includes(term) ||
               dateFormatted.includes(term) ||
               timeVal.includes(term) ||
               doctorName.includes(term) ||
               complaintText.includes(term) ||
               durationVal.includes(term);
      });

      if (filtered.length === 0) {
        tableBody.innerHTML = `
          <tr class="no-records-row">
            <td colspan="7" style="text-align: center; padding: 36px 20px; color: #64748b; font-size: 14px; font-weight: 500;">
              No records found
            </td>
          </tr>
        `;
        if (myApptsCountText) myApptsCountText.textContent = 'Showing 0 items';
        if (myApptsPageLabel) myApptsPageLabel.textContent = '1 of 1';
        if (btnMyApptsPrev) btnMyApptsPrev.disabled = true;
        if (btnMyApptsNext) btnMyApptsNext.disabled = true;
      } else {
        tableBody.innerHTML = filtered.map(appt => {
          const apptId = appt.appointment_id || ('APT-' + appt.id);
          const dateFormatted = formatDate(appt.appointment_date);
          const timeVal = appt.appointment_time || '3:00 PM';
          const doctorName = appt.doctor_name || 'Dr. Rohit Mishra';
          const complaintText = appt.complaint || appt.agenda || appt.service_type || 'Ayurvedic consultation and pulse diagnostics';
          const durationVal = formatDuration(appt.duration);
          const realMeetLink = (appt.meet_link && String(appt.meet_link).trim() !== '') ? String(appt.meet_link).trim() : '';
          const meetButtonHtml = realMeetLink ? `
                <a href="${escapeHtml(realMeetLink)}" target="_blank" rel="noopener noreferrer" class="meet-link-btn" title="Join Google Meet Consultation" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; background: #0284c7; color: #ffffff; border-radius: 6px; text-decoration: none; font-size: 0.8rem; font-weight: 600; transition: all 0.2s ease;">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M15 10l5-5v14l-5-5"></path>
                    <rect x="2" y="6" width="13" height="12" rx="2"></rect>
                  </svg>
                  <span>Join Meet</span>
                </a>
          ` : `
                <span class="meet-pending-badge" title="Doctor will update the Google Meet link prior to consultation" style="display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 6px; font-size: 0.78rem; font-weight: 600; background: #fef3c7; color: #92400e; border: 1px solid #fde68a;">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                  <span>Link Pending</span>
                </span>
          `;

          return `
            <tr>
              <td class="table-id-cell">${escapeHtml(apptId)}</td>
              <td class="table-date-cell">${escapeHtml(dateFormatted)}</td>
              <td class="table-time-cell">${escapeHtml(timeVal)}</td>
              <td class="table-doctor-cell">${escapeHtml(doctorName)}</td>
              <td class="table-agenda-cell" title="${escapeHtml(complaintText)}">${escapeHtml(complaintText)}</td>
              <td class="table-duration-cell">${escapeHtml(durationVal)}</td>
              <td class="table-action-cell" style="display: flex; align-items: center; gap: 8px;">
                <a href="../chat/chat.html?doctor_id=${escapeHtml(appt.doctor_id || 1)}" class="btn-chat-action" title="Chat with ${escapeHtml(doctorName)}" style="display: inline-flex; align-items: center; gap: 5px; padding: 6px 12px; background: #723F1E; color: #ffffff; border-radius: 6px; text-decoration: none; font-size: 0.8rem; font-weight: 600; transition: all 0.2s ease;">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                  </svg>
                  <span>Chat</span>
                </a>
                ${meetButtonHtml}
              </td>
            </tr>
          `;
        }).join('');

        if (myApptsCountText) myApptsCountText.textContent = `Showing ${filtered.length} matching item${filtered.length > 1 ? 's' : ''}`;
        if (myApptsPageLabel) myApptsPageLabel.textContent = '1 of 1';
        if (btnMyApptsPrev) btnMyApptsPrev.disabled = true;
        if (btnMyApptsNext) btnMyApptsNext.disabled = true;
        bindMeetLinkButtons();
      }
    }
  };

  if (consultSearchInput) {
    consultSearchInput.addEventListener('input', () => {
      applySearchFilter();
    });
  }

  

  const loadAppointmentsFromDB = async (showNotification = false) => {
    try {
      const params = new URLSearchParams();
      if (cachedPhone) params.append('phone', cachedPhone);
      if (cachedPatientId) params.append('patient_id', cachedPatientId);
      const url = '../api/consultations.php' + (params.toString() ? `?${params.toString()}` : '');
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          loadedMyAppts = Array.isArray(data.my_appointments) ? data.my_appointments : [];
          loadedHistoryAppts = Array.isArray(data.history_appointments) ? data.history_appointments : [];
          
          if (consultSearchInput && consultSearchInput.value.trim()) {
            applySearchFilter();
          } else {
            renderMyAppointmentsTable();
            renderAppointmentHistoryTable();
          }

          if (showNotification) {
            const activeLinks = loadedMyAppts.filter(a => a.meet_link && String(a.meet_link).trim() !== '').length;
            if (activeLinks > 0) {
              showToast(`Refreshed! ${activeLinks} meet link${activeLinks > 1 ? 's' : ''} available.`);
            } else {
              showToast('Appointments refreshed successfully!');
            }
          }
        } else if (showNotification) {
          showToast(data.message || 'Unable to refresh appointments.', true);
        }
      } else if (showNotification) {
        showToast('Server error while refreshing.', true);
      }
    } catch (err) {
      console.warn('Notice: Error fetching appointments from DB:', err);
      if (showNotification) {
        showToast('Network error while refreshing.', true);
      }
    }
  };

  // Bind Quick Refresh Button for Patient side
  if (btnRefreshConsultations) {
    btnRefreshConsultations.addEventListener('click', async () => {
      btnRefreshConsultations.classList.add('spinning');
      btnRefreshConsultations.disabled = true;
      try {
        await loadAppointmentsFromDB(true);
      } finally {
        setTimeout(() => {
          btnRefreshConsultations.classList.remove('spinning');
          btnRefreshConsultations.disabled = false;
        }, 500);
      }
    });
  }

  // Expose global refresh function
  window.refreshAppointments = () => loadAppointmentsFromDB(true);

  window.addEventListener('ocayur:alerts-updated', () => {
    loadAppointmentsFromDB(false);
  });

  // Fetch appointments dynamically from database on load
  loadAppointmentsFromDB();

  // Initial binding for static elements if any
  bindMeetLinkButtons();
  bindViewHistoryButtons();

  // Pagination Event Listeners
  if (btnMyApptsPrev) {
    btnMyApptsPrev.addEventListener('click', () => {
      if (currentMyApptPage > 1) {
        currentMyApptPage--;
        renderMyAppointmentsTable();
        showToast(`Loaded Page ${currentMyApptPage}`);
      }
    });
  }

  if (btnMyApptsNext) {
    btnMyApptsNext.addEventListener('click', () => {
      const totalPages = Math.max(1, Math.ceil((loadedMyAppts.length || 1) / itemsPerPage));
      if (currentMyApptPage < totalPages) {
        currentMyApptPage++;
        renderMyAppointmentsTable();
        showToast(`Loaded Page ${currentMyApptPage}`);
      }
    });
  }

  if (btnHistoryPrev) {
    btnHistoryPrev.addEventListener('click', () => {
      if (currentHistoryPage > 1) {
        currentHistoryPage--;
        renderAppointmentHistoryTable();
        showToast(`Loaded History Page ${currentHistoryPage}`);
      }
    });
  }

  if (btnHistoryNext) {
    btnHistoryNext.addEventListener('click', () => {
      const totalPages = Math.max(1, Math.ceil((loadedHistoryAppts.length || 1) / itemsPerPage));
      if (currentHistoryPage < totalPages) {
        currentHistoryPage++;
        renderAppointmentHistoryTable();
        showToast(`Loaded History Page ${currentHistoryPage}`);
      }
    });
  }

  // ========================================================
  // 4. MODALS & PRESCRIPTION EVENT HANDLERS
  // ========================================================
  if (closeViewModalBtn) {
    closeViewModalBtn.addEventListener('click', () => {
      if (viewAppointmentModal) {
        viewAppointmentModal.classList.remove('active');
        viewAppointmentModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
      }
    });
  }

  // Helper to render prescription data into Prescription Modal
  const renderDynamicPrescriptionModal = (rx) => {
    if (!rx) return;

    const rxDate = document.getElementById('rxDate');
    const rxTime = document.getElementById('rxTime');
    const rxPatientName = document.getElementById('rxPatientName');
    const rxGender = document.getElementById('rxGender');
    const rxAge = document.getElementById('rxAge');
    const rxMedHistory = document.getElementById('rxMedHistory');
    const rxSymptoms = document.getElementById('rxSymptoms');
    const rxDiagnosis = document.getElementById('rxDiagnosis');
    const rxFindings = document.getElementById('rxFindings');
    const rxNotes = document.getElementById('rxNotes');
    const rxReferralDoctor = document.getElementById('rxReferralDoctor');
    const rxReferralSpecialty = document.getElementById('rxReferralSpecialty');
    const rxContactText = document.getElementById('rxContactText');

    const currentHeaderName = document.getElementById('userName')?.textContent?.trim();
    if (rxDate) rxDate.textContent = formatDate(rx.date || rx.prescription_date) || rx.date || '--';
    if (rxTime) rxTime.textContent = rx.time || rx.prescription_time || '--';
    if (rxPatientName) rxPatientName.textContent = rx.patient_name || currentHeaderName || '--';
    if (rxGender) rxGender.textContent = rx.gender || '--';
    if (rxAge) rxAge.textContent = rx.age ? `${rx.age}` : '--';

    const formatClinicalSymptoms = (symptomsData) => {
      if (!symptomsData) return '--';
      let list = symptomsData;
      if (typeof list === 'string') {
        const trimmed = list.trim();
        if (!trimmed) return '--';
        if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
          try {
            list = JSON.parse(trimmed);
          } catch (_) {
            return trimmed;
          }
        } else {
          return trimmed;
        }
      }
      if (Array.isArray(list)) {
        if (list.length === 0) return '--';
        const formatted = list.map(item => {
          if (typeof item === 'string') return item.trim();
          if (!item || typeof item !== 'object') return '';
          const rawName = item.symptom || item.name || '';
          const name = rawName ? (rawName.charAt(0).toUpperCase() + rawName.slice(1)) : '';
          const rawSev = item.severity ? String(item.severity).trim() : '';
          const sev = rawSev ? (rawSev.charAt(0).toUpperCase() + rawSev.slice(1)) : '';
          const notes = item.notes ? String(item.notes).trim() : '';
          const meta = [];
          if (sev) meta.push(`Severity: ${sev}`);
          if (notes) meta.push(`Notes: ${notes}`);
          if (meta.length > 0) {
            return name ? `${name} (${meta.join(', ')})` : meta.join(', ');
          }
          return name || '';
        }).filter(Boolean);
        return formatted.length > 0 ? formatted.join(', ') : '--';
      }
      if (typeof list === 'object' && list !== null) {
        const rawName = list.symptom || list.name || '';
        const name = rawName ? (rawName.charAt(0).toUpperCase() + rawName.slice(1)) : '';
        const rawSev = list.severity ? String(list.severity).trim() : '';
        const sev = rawSev ? (rawSev.charAt(0).toUpperCase() + rawSev.slice(1)) : '';
        const notes = list.notes ? String(list.notes).trim() : '';
        const meta = [];
        if (sev) meta.push(`Severity: ${sev}`);
        if (notes) meta.push(`Notes: ${notes}`);
        if (meta.length > 0) {
          return name ? `${name} (${meta.join(', ')})` : meta.join(', ');
        }
        return name || '--';
      }
      return String(symptomsData);
    };

    if (rxMedHistory) rxMedHistory.textContent = rx.medical_history || 'None recorded';
    if (rxSymptoms) rxSymptoms.textContent = formatClinicalSymptoms(rx.symptoms);
    if (rxDiagnosis) {
      if (Array.isArray(rx.diagnoses) && rx.diagnoses.length > 0) {
        rxDiagnosis.textContent = rx.diagnoses.map(d => {
          const dur = d.duration ? ` (Duration : ${d.duration})` : '';
          const typ = d.type ? ` [${d.type}]` : '';
          return (d.diagnosis || '') + dur + typ;
        }).filter(Boolean).join(' | ');
      } else {
        const diagTypeStr = rx.diagnosis_type ? ` [${rx.diagnosis_type}]` : '';
        rxDiagnosis.textContent = (rx.diagnosis || '--') + diagTypeStr;
      }
    }
    function formatPrakurtiHtml(rawStr) {
      const raw = String(rawStr || '').trim();
      if (!raw) return '';
      const segments = raw.split('|').map(s => s.trim()).filter(Boolean);
      let dosha = '';
      const traits = [];
      const notes = [];

      segments.forEach((seg, idx) => {
        if (seg.includes(':')) {
          seg.split(',').map(p => p.trim()).filter(Boolean).forEach(pair => {
            const ci = pair.indexOf(':');
            if (ci > 0) {
              traits.push({ key: pair.slice(0, ci).trim(), val: pair.slice(ci + 1).trim() });
            } else {
              notes.push(pair);
            }
          });
        } else if (idx === 0 && !dosha) {
          dosha = seg;
        } else {
          notes.push(seg);
        }
      });

      let html = '';
      if (dosha) {
        html += `<div class="rx-prakurti-header"><span class="rx-prakurti-dosha-pill">${escapeHtml(dosha)}</span></div>`;
      }
      if (traits.length) {
        html += `<div class="rx-prakurti-traits">${traits.map(t => `<span class="rx-prakurti-trait"><span class="rx-prakurti-trait-key">${escapeHtml(t.key)}:</span> ${escapeHtml(t.val)}</span>`).join('')}</div>`;
      }
      if (notes.length) {
        html += `<div class="rx-prakurti-note">${escapeHtml(notes.join(' | '))}</div>`;
      }
      return html || escapeHtml(raw);
    }

    const rxPrakurtiRow = document.getElementById('rxPrakurtiRow');
    const rxPrakurti = document.getElementById('rxPrakurti');
    if (rxPrakurtiRow && rxPrakurti) {
      if (rx.prakurti_analysis) {
        rxPrakurtiRow.classList.add('rx-prakurti-row');
        rxPrakurti.innerHTML = formatPrakurtiHtml(rx.prakurti_analysis);
        rxPrakurtiRow.style.display = '';
      } else {
        rxPrakurtiRow.style.display = 'none';
      }
    }
    if (rxFindings) rxFindings.textContent = rx.examination_findings || 'None recorded';
    if (rxNotes) rxNotes.textContent = rx.notes || '--';

    // Vitals Strip
    const rxVitalsStrip = document.getElementById('rxVitalsStrip');
    if (rxVitalsStrip) {
      const v = rx.vitals && typeof rx.vitals === 'object' ? rx.vitals : {};
      const vitalItems = [];
      if (v.bp) vitalItems.push(`<span><strong>BP:</strong> ${escapeHtml(v.bp)} mmHg</span>`);
      if (v.pulse) vitalItems.push(`<span><strong>Pulse:</strong> ${escapeHtml(v.pulse)} bpm</span>`);
      if (v.temp) vitalItems.push(`<span><strong>Temp:</strong> ${escapeHtml(v.temp)} °F</span>`);
      if (v.spo2) vitalItems.push(`<span><strong>SpO2:</strong> ${escapeHtml(v.spo2)}%</span>`);
      if (v.weight) vitalItems.push(`<span><strong>Weight:</strong> ${escapeHtml(v.weight)} kg</span>`);
      if (v.height) vitalItems.push(`<span><strong>Height:</strong> ${escapeHtml(v.height)} cm</span>`);
      if (v.bmi) vitalItems.push(`<span><strong>BMI:</strong> ${escapeHtml(v.bmi)}</span>`);
      if (v.rbs) vitalItems.push(`<span><strong>RBS:</strong> ${escapeHtml(v.rbs)} mg/dL</span>`);
      if (vitalItems.length > 0) {
        rxVitalsStrip.innerHTML = vitalItems.join('');
        rxVitalsStrip.style.display = 'flex';
      } else {
        rxVitalsStrip.style.display = 'none';
      }
    }

    // Investigations, Procedures, Advice, Follow-up
    const toggleArrayRow = (rowId, valId, arr) => {
      const row = document.getElementById(rowId);
      const valEl = document.getElementById(valId);
      if (!row || !valEl) return;
      if (Array.isArray(arr) && arr.length > 0) {
        valEl.textContent = arr.join(', ');
        row.style.display = '';
      } else {
        row.style.display = 'none';
      }
    };
    toggleArrayRow('rxInvestigationsRow', 'rxInvestigations', rx.investigations);
    toggleArrayRow('rxProceduresRow', 'rxProcedures', rx.procedures);
    toggleArrayRow('rxAdviceRow', 'rxAdvice', rx.advice);

    const rxLabResultsRow = document.getElementById('rxLabResultsRow');
    const rxLabResults = document.getElementById('rxLabResults');
    if (rxLabResultsRow && rxLabResults) {
      if (Array.isArray(rx.lab_results) && rx.lab_results.length > 0) {
        rxLabResults.textContent = rx.lab_results.map(lr => {
          const val = [lr.result, lr.status ? `[${lr.status}]` : '', lr.notes].filter(Boolean).join(' ');
          return val ? `${lr.test}: ${val}` : lr.test;
        }).join(' | ');
        rxLabResultsRow.style.display = '';
      } else {
        rxLabResultsRow.style.display = 'none';
      }
    }

    const rxReferToRow = document.getElementById('rxReferToRow');
    const rxReferTo = document.getElementById('rxReferTo');
    if (rxReferToRow && rxReferTo) {
      const ref = rx.referral && typeof rx.referral === 'object' ? rx.referral : null;
      if (ref && (ref.doctor || ref.specialty)) {
        const refParts = [ref.doctor, ref.specialty ? `(${ref.specialty})` : '', ref.notes ? `— ${ref.notes}` : ''].filter(Boolean);
        rxReferTo.textContent = refParts.join(' ');
        rxReferToRow.style.display = '';
      } else {
        rxReferToRow.style.display = 'none';
      }
    }

    const rxFollowUpRow = document.getElementById('rxFollowUpRow');
    const rxFollowUp = document.getElementById('rxFollowUp');
    if (rxFollowUpRow && rxFollowUp) {
      const fuParts = [];
      if (rx.follow_up_date) fuParts.push(formatDate(rx.follow_up_date) || rx.follow_up_date);
      if (rx.follow_up_notes) fuParts.push(rx.follow_up_notes);
      if (fuParts.length > 0) {
        rxFollowUp.textContent = fuParts.join(' — ');
        rxFollowUpRow.style.display = '';
      } else {
        rxFollowUpRow.style.display = 'none';
      }
    }

    if (rxReferralDoctor) rxReferralDoctor.textContent = (rx.referred_doctor || rx.doctor_name || 'Doctor').toUpperCase();
    if (rxReferralSpecialty) rxReferralSpecialty.textContent = (rx.referred_specialty || rx.doctor_specialty || 'Ayurvedic Medicine').toUpperCase();

    const rxDoctorQual = document.getElementById('rxDoctorQual');
    if (rxDoctorQual) {
      if (rx.doctor_qualification) {
        rxDoctorQual.textContent = String(rx.doctor_qualification).toUpperCase();
        rxDoctorQual.style.display = 'block';
      } else {
        rxDoctorQual.style.display = 'none';
      }
    }

    const rxDoctorRegNo = document.getElementById('rxDoctorRegNo');
    if (rxDoctorRegNo) {
      if (rx.doctor_reg_no) {
        rxDoctorRegNo.textContent = `REG NO- ${rx.doctor_reg_no}`;
        rxDoctorRegNo.style.display = 'block';
      } else {
        rxDoctorRegNo.style.display = 'none';
      }
    }
    const rxDigitalSign = document.getElementById('rxDigitalSign');
    if (rxDigitalSign) {
      if (rx.digital_signature) {
        rxDigitalSign.textContent = rx.digital_signature + (rx.prescription_code ? ` (${rx.prescription_code})` : '');
        rxDigitalSign.style.display = 'block';
      } else {
        rxDigitalSign.textContent = (rx.doctor_name || 'Doctor') + (rx.prescription_code ? ` (${rx.prescription_code})` : '');
        rxDigitalSign.style.display = 'block';
      }
    }
    if (rxContactText) {
      const phone = rx.support_phone || rx.doctor_phone || '+91 7896543210';
      const email = rx.support_email || rx.doctor_email || 'care@ocayur.com';
      rxContactText.innerHTML = `${escapeHtml(phone)} &nbsp;|&nbsp; ${escapeHtml(email)}`;
    }

    // Render Medication Columns/Grid dynamically from database
    const rxMedGrid = document.getElementById('rxMedicationGrid');
    if (rxMedGrid) {
      const meds = (Array.isArray(rx.medications) ? rx.medications : []).filter(m => {
        const name = m && (m.medication || m.name);
        return name && name !== 'NULL' && String(name).trim() !== '';
      });

      if (meds.length > 0) {
        rxMedGrid.innerHTML = meds.map(med => {
          const baseName = escapeHtml(med.medication || med.name || '--').replace(/\((.*?)\)/, '<br>($1)');
          const formBadge = med.form ? `<br><small style="color: #64748b; font-weight: 500;">[${escapeHtml(med.form)}]</small>` : '';
          const medNameHtml = baseName + formBadge;
          const freqBase = escapeHtml(med.frequency || '--').replace('BEFORE', '<br>BEFORE');
          const timingSub = med.timing ? `<br><small style="color: #64748b;">${escapeHtml(med.timing)}</small>` : '';
          const freqHtml = freqBase + timingSub;
          return `
            <div class="rx-med-col">
              <p class="rx-med-col-header">Medication:</p>
              <p class="rx-med-col-val">${medNameHtml}</p>
            </div>
            <div class="rx-med-col">
              <p class="rx-med-col-header">Dose:</p>
              <p class="rx-med-col-val">${escapeHtml(med.dose || '--')}</p>
            </div>
            <div class="rx-med-col">
              <p class="rx-med-col-header">Frequency:</p>
              <p class="rx-med-col-val">${freqHtml}</p>
            </div>
            <div class="rx-med-col">
              <p class="rx-med-col-header">Duration:</p>
              <p class="rx-med-col-val">${escapeHtml(med.duration || '--')}</p>
            </div>
            <div class="rx-med-col">
              <p class="rx-med-col-header">Remarks:</p>
              <p class="rx-med-col-val">${escapeHtml(med.remarks || '--')}</p>
            </div>
          `;
        }).join('');
      } else {
        rxMedGrid.innerHTML = '<div style="grid-column: 1 / -1; width: 100%; text-align: center; padding: 22px 14px; color: #64748b; font-style: italic;">No medications prescribed for this consultation.</div>';
      }
    }
  };

  if (btnOpenPrescriptionModal) {
    btnOpenPrescriptionModal.addEventListener('click', async (e) => {
      e.preventDefault();
      if (!activeSelectedAppt) return;

      const appt = activeSelectedAppt;
      let rxData = appt.prescription_data || null;

      // Check if raw prescription is valid JSON
      if (!rxData && appt.prescription) {
        try {
          if (typeof appt.prescription === 'object' && appt.prescription !== null) {
            rxData = appt.prescription;
          } else if (typeof appt.prescription === 'string') {
            const trimmed = appt.prescription.trim();
            if (trimmed.startsWith('{')) {
              rxData = JSON.parse(trimmed);
            }
          }
        } catch (_) {}
      }

      // If still not resolved and appointment has an ID, fetch dynamically from backend
      if (!rxData && appt.id) {
        const originalText = btnOpenPrescriptionModal.textContent;
        try {
          btnOpenPrescriptionModal.textContent = 'Loading...';
          const rxRes = await fetch(`../api/consultations.php?action=prescription&appointment_id=${encodeURIComponent(appt.id)}`);
          if (rxRes.ok) {
            const rxJson = await rxRes.json();
            if (rxJson.success && rxJson.has_prescription && rxJson.prescription) {
              rxData = rxJson.prescription;
              appt.prescription_data = rxData;
            }
          }
        } catch (fetchErr) {
          console.warn('Notice: Background prescription fetch err:', fetchErr);
        } finally {
          btnOpenPrescriptionModal.textContent = originalText;
        }
      }

      if (rxData) {
        // Hide view modal & show prescription modal with real dynamic data
        if (viewAppointmentModal) {
          viewAppointmentModal.classList.remove('active');
          viewAppointmentModal.setAttribute('aria-hidden', 'true');
        }
        renderDynamicPrescriptionModal(rxData);
        if (prescriptionModal) {
          prescriptionModal.classList.add('active');
          prescriptionModal.setAttribute('aria-hidden', 'false');
          document.body.style.overflow = 'hidden';
        }
      } else {
        // Truly no prescription exists for this consultation
        showToast('No prescription has been issued for this consultation yet.', true);
      }
    });
  }

    if (closePrescriptionModalBtn) {
    closePrescriptionModalBtn.addEventListener('click', () => {
      if (prescriptionModal) {
        prescriptionModal.classList.remove('active');
        prescriptionModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
      }
    });
  }

  const triggerPrescriptionPrintOrPdf = () => {
    const prevTitle = document.title;
    const pName = (document.getElementById('rxPatientName')?.textContent || 'Patient').trim().replace(/\s+/g, '_');
    const pDate = (document.getElementById('rxDate')?.textContent || '').trim().replace(/[\/\s:]+/g, '-');
    document.title = `Prescription_${pName}${pDate ? '_' + pDate : ''}`;
    window.print();
    setTimeout(() => { document.title = prevTitle; }, 500);
  };

  if (btnPrintPrescription) {
    btnPrintPrescription.addEventListener('click', triggerPrescriptionPrintOrPdf);
  }

  if (btnDownloadPrescription) {
    btnDownloadPrescription.addEventListener('click', triggerPrescriptionPrintOrPdf);
  }

  // ========================================================
  // 6. MODAL 3: BOOK CONSULTATION MODAL & DYNAMIC DOCTOR FETCH
  // ========================================================
  // Time conversion & clock helpers
  const parseTimeToMinutes = (tStr) => {
    if (!tStr) return null;
    const trimmed = tStr.trim();
    const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([APap][Mm])?$/i);
    if (!match) return null;
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const meridian = (match[3] || '').toUpperCase();
    if (meridian === 'PM' && hours < 12) hours += 12;
    if (meridian === 'AM' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  };

  const minutesToFormattedTime = (totalMinutes) => {
    if (totalMinutes === null || totalMinutes === undefined || isNaN(totalMinutes)) return '';
    const normalized = ((totalMinutes % 1440) + 1440) % 1440;
    let h = Math.floor(normalized / 60);
    const m = normalized % 60;
    const meridian = h >= 12 ? 'PM' : 'AM';
    let displayH = h % 12;
    if (displayH === 0) displayH = 12;
    const hh = String(displayH).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    return `${hh}:${mm} ${meridian}`;
  };

  // Doctor Schedule & Availability Mapping (in minutes from midnight)
  const doctorSchedules = {
    1: [ // Dr. Nidhi Jha: 08:00 AM - 01:00 PM, 05:00 PM - 09:00 PM
      { start: 480, end: 780, text: '08:00 AM - 01:00 PM' },
      { start: 1020, end: 1260, text: '05:00 PM - 09:00 PM' }
    ],
    2: [ // Dr. Rohit Mehra: 10:00 AM - 02:00 PM, 04:00 PM - 08:00 PM
      { start: 600, end: 840, text: '10:00 AM - 02:00 PM' },
      { start: 960, end: 1200, text: '04:00 PM - 08:00 PM' }
    ],
    3: [ // Dr. Priya Patel: 08:00 AM - 02:00 PM, 06:00 PM - 09:00 PM
      { start: 480, end: 840, text: '08:00 AM - 02:00 PM' },
      { start: 1080, end: 1260, text: '06:00 PM - 09:00 PM' }
    ],
    4: [ // Dr. Ankit Verma: 12:00 PM - 06:00 PM
      { start: 720, end: 1080, text: '12:00 PM - 06:00 PM' }
    ],
    5: [ // Dr. Sneha Kulkarni: 03:00 PM - 09:00 PM
      { start: 900, end: 1260, text: '03:00 PM - 09:00 PM' }
    ]
  };

  const isDoctorAvailableAt = (doc, timeStr, dateStr = '') => {
    if (!timeStr) return true; // If no time chosen yet, all active doctors shown
    const timeMins = parseTimeToMinutes(timeStr);
    if (timeMins === null) return true;

    // Check doctor shift schedule
    const docId = parseInt(doc.id, 10);
    const schedule = doc.schedule || doctorSchedules[docId] || [
      { start: 540, end: 1140, text: '09:00 AM - 07:00 PM' }
    ];

    const inShift = schedule.some(slot => {
      const s = slot.start_min !== undefined ? slot.start_min : slot.start;
      const e = slot.end_min !== undefined ? slot.end_min : slot.end;
      return timeMins >= s && timeMins < e;
    });
    if (!inShift) return false;

    // Check for booked appointment conflicts if date is selected
    if (dateStr && Array.isArray(loadedMyAppts)) {
      const isBooked = loadedMyAppts.some(appt => {
        if (!appt) return false;
        const apptDate = appt.appointment_date || appt.date || '';
        const apptDoc = appt.doctor_name || appt.doctor || '';
        const apptTime = appt.appointment_time || appt.time || '';
        if (apptDate === dateStr && (apptDoc === doc.name || apptDoc.includes(doc.name))) {
          const apptStart = parseTimeToMinutes(apptTime.split('-')[0]);
          if (apptStart !== null && Math.abs(apptStart - timeMins) < 45) {
            return true;
          }
        }
        return false;
      });
      if (isBooked) return false;
    }

    return true;
  };

  let activeDoctorsList = [];

  const renderDoctorSelectOptions = (doctors, preservedDoctor = '', placeholderText = 'Select Doctor') => {
    if (!consultDoctor) return;

    let hasPreservedMatch = false;
    const optionsHtml = doctors.map(doc => {
      const isSelected = preservedDoctor && doc.name === preservedDoctor;
      if (isSelected) hasPreservedMatch = true;
      return `<option value="${escapeHtml(doc.name)}" data-id="${doc.id}" data-role="${escapeHtml(doc.role || doc.expertise || 'Ayurveda Physician')}" data-initials="${escapeHtml(doc.initials || 'DR')}" ${isSelected ? 'selected' : ''}>${escapeHtml(doc.name)}${doc.role ? (' - ' + escapeHtml(doc.role)) : ''}</option>`;
    }).join('');

    consultDoctor.innerHTML = `<option value="" disabled ${!hasPreservedMatch ? 'selected' : ''}>${placeholderText}</option>` + optionsHtml;

    if (hasPreservedMatch) {
      consultDoctor.value = preservedDoctor;
    } else {
      consultDoctor.selectedIndex = 0;
    }
  };

  const updateDoctorsForStartTime = (selectedTime, selectedDate) => {
    if (!consultDoctor) return;

    const time = selectedTime !== undefined ? selectedTime : (consultStartTime?.value.trim() || '');
    const date = selectedDate !== undefined ? selectedDate : (consultDate?.value.trim() || '');
    const currentSelected = consultDoctor.value;

    if (!time) {
      // If no start time is selected, display all active doctors
      renderDoctorSelectOptions(activeDoctorsList, currentSelected, 'Select Doctor');
      return;
    }

    const availableDocs = activeDoctorsList.filter(doc => isDoctorAvailableAt(doc, time, date));

    if (availableDocs.length === 0) {
      consultDoctor.innerHTML = `<option value="" disabled selected>No doctors available at ${escapeHtml(time)}</option>`;
      consultDoctor.selectedIndex = 0;
    } else {
      renderDoctorSelectOptions(availableDocs, currentSelected, `Select Doctor (${availableDocs.length} available)`);
    }
  };

  // Fetch active doctors dynamically from database schema
  const fetchDoctorsFromDB = async () => {
    try {
      const res = await fetch('../api/doctors.php');
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.doctors) && data.doctors.length > 0) {
          activeDoctorsList = data.doctors;
          updateDoctorsForStartTime(consultStartTime?.value.trim() || '', consultDate?.value.trim() || '');
          return;
        }
      }
    } catch (e) {
      console.warn('Notice: Backend fetch doctors error:', e);
    }
    // Fallback if database request had an issue
    activeDoctorsList = [
      { id: 1, name: 'Dr. Nidhi Jha', role: 'Ayurveda Physician (Pediatrics & Gynecology)', initials: 'NJ' },
      { id: 2, name: 'Dr. Rohit Mehra', role: 'Physiotherapist (Pune)', initials: 'RM' },
      { id: 3, name: 'Dr. Priya Patel', role: 'Panchakarma Specialist', initials: 'PP' },
      { id: 4, name: 'Dr. Ankit Verma', role: 'Ayurvedic Consultant (Chronic Disease Management)', initials: 'AV' },
      { id: 5, name: 'Dr. Sneha Kulkarni', role: 'Neuro-Physiotherapist (Neurological Rehab)', initials: 'SK' }
    ];
    updateDoctorsForStartTime(consultStartTime?.value.trim() || '', consultDate?.value.trim() || '');
  };

  fetchDoctorsFromDB();

  // Form Input Restrictions: disallow numbers in Full Name & restrict Mobile to 10 digits
  if (consultName) {
    consultName.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/[0-9]/g, '');
    });
  }

  if (consultMobile) {
    consultMobile.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
    });
  }

  // Calendar Picker Integration
  if (nativeDatePicker) {
    const todayISO = new Date().toISOString().split('T')[0];
    nativeDatePicker.setAttribute('min', todayISO);
  }

  if (nativeDatePicker && consultDate) {
    const triggerDatePicker = (e) => {
      try {
        if (typeof nativeDatePicker.showPicker === 'function') {
          nativeDatePicker.showPicker();
        } else {
          nativeDatePicker.focus();
        }
      } catch (err) {
        try {
          nativeDatePicker.focus();
        } catch (e2) {}
      }
    };

    if (btnDateCalendar) {
      btnDateCalendar.addEventListener('click', (e) => {
        triggerDatePicker(e);
      });
    }

    consultDate.addEventListener('click', (e) => {
      triggerDatePicker(e);
    });

    nativeDatePicker.addEventListener('change', () => {
      if (nativeDatePicker.value) {
        const parts = nativeDatePicker.value.split('-');
        if (parts.length === 3) {
          const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
          const formatted = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
          consultDate.value = formatted;
        } else {
          consultDate.value = nativeDatePicker.value;
        }
        consultDate.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  }

  // Clock Picker Helpers

  const parseTimeComponents = (tStr, defaultHour = '07', defaultMin = '00', defaultPeriod = 'PM') => {
    if (!tStr) return { hour: defaultHour, minute: defaultMin, period: defaultPeriod };
    const match = tStr.trim().match(/^(\d{1,2}):(\d{2})\s*([APap][Mm])?$/i);
    if (!match) return { hour: defaultHour, minute: defaultMin, period: defaultPeriod };
    let h = parseInt(match[1], 10);
    if (h === 0) h = 12;
    const hourStr = String(h).padStart(2, '0');
    const minStr = String(parseInt(match[2], 10)).padStart(2, '0');
    const perStr = (match[3] || 'AM').toUpperCase();
    return { hour: hourStr, minute: minStr, period: perStr };
  };

  const formatDurationLabel = (diffMins) => {
    if (diffMins <= 0) return '';
    if (diffMins < 60) return `+${diffMins}m session`;
    const hrs = Math.floor(diffMins / 60);
    const rem = diffMins % 60;
    return rem === 0 ? `+${hrs}h session` : `+${hrs}h ${rem}m session`;
  };

  const clockHoursList = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
  const clockMinutesList = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];
  const clockPeriodsList = ['AM', 'PM'];

  const renderCompleteClockPicker = (dropdownEl, inputEl, isStartTime = true) => {
    if (!dropdownEl || !inputEl) return;

    const defaultH = isStartTime ? '07' : '07';
    const defaultM = isStartTime ? '00' : '45';
    const defaultP = isStartTime ? 'PM' : 'PM';
    let { hour, minute, period } = parseTimeComponents(inputEl.value, defaultH, defaultM, defaultP);

    // If minute is not exactly in 5-min intervals, find closest
    if (!clockMinutesList.includes(minute)) {
      const minNum = parseInt(minute, 10);
      const rounded = Math.round(minNum / 5) * 5 % 60;
      minute = String(rounded).padStart(2, '0');
    }

    const computeHint = (h, m, p) => {
      const curMins = parseTimeToMinutes(`${h}:${m} ${p}`);
      if (isStartTime) {
        return 'Standard session: 45 min';
      }
      const startMins = parseTimeToMinutes(consultStartTime?.value);
      if (startMins !== null && curMins !== null) {
        if (curMins <= startMins) {
          return '<span class="clock-duration-hint error">Must be after Start Time</span>';
        }
        return `<span class="clock-duration-hint">${formatDurationLabel(curMins - startMins)}</span>`;
      }
      return 'Session end time';
    };

    dropdownEl.innerHTML = `
      <div class="clock-picker-header">
        <span class="clock-header-title">${isStartTime ? 'Start Time' : 'End Time'}</span>
        <div class="clock-digital-display">
          <span class="clock-digit-box clock-hour-disp">${hour}</span>
          <span class="clock-colon">:</span>
          <span class="clock-digit-box clock-min-disp">${minute}</span>
          <span class="clock-period-badge clock-period-disp">${period}</span>
        </div>
      </div>
      <div class="clock-picker-body">
        <div class="clock-col">
          <div class="clock-col-header">Hour</div>
          <div class="clock-col-scroll clock-hours-scroll">
            ${clockHoursList.map(h => `<button type="button" class="clock-unit-btn ${h === hour ? 'active' : ''}" data-unit="hour" data-val="${h}">${h}</button>`).join('')}
          </div>
        </div>
        <div class="clock-col">
          <div class="clock-col-header">Min</div>
          <div class="clock-col-scroll clock-mins-scroll">
            ${clockMinutesList.map(m => `<button type="button" class="clock-unit-btn ${m === minute ? 'active' : ''}" data-unit="minute" data-val="${m}">${m}</button>`).join('')}
          </div>
        </div>
        <div class="clock-col">
          <div class="clock-col-header">Period</div>
          <div class="clock-col-scroll clock-period-scroll">
            ${clockPeriodsList.map(p => `<button type="button" class="clock-unit-btn ${p === period ? 'active' : ''}" data-unit="period" data-val="${p}">${p}</button>`).join('')}
          </div>
        </div>
      </div>
      <div class="clock-picker-footer">
        <div class="clock-hint-wrap">${computeHint(hour, minute, period)}</div>
        <button type="button" class="clock-btn-apply">Set Time</button>
      </div>
    `;

    // Auto-scroll hour and minute lists to active items
    setTimeout(() => {
      const activeHour = dropdownEl.querySelector('.clock-hours-scroll .clock-unit-btn.active');
      const activeMin = dropdownEl.querySelector('.clock-mins-scroll .clock-unit-btn.active');
      if (activeHour) activeHour.scrollIntoView({ block: 'nearest' });
      if (activeMin) activeMin.scrollIntoView({ block: 'nearest' });
    }, 10);
  };

  const setupTimePicker = (inputEl, btnEl, dropdownEl, isStartTime = true) => {
    if (!inputEl || !btnEl || !dropdownEl) return;

    const toggleDropdown = (show) => {
      const willShow = show !== undefined ? show : !dropdownEl.classList.contains('active');
      if (willShow) {
        document.querySelectorAll('.time-picker-dropdown.active').forEach(d => {
          if (d !== dropdownEl) d.classList.remove('active');
        });
        renderCompleteClockPicker(dropdownEl, inputEl, isStartTime);
        dropdownEl.classList.add('active');
      } else {
        dropdownEl.classList.remove('active');
      }
    };

    btnEl.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleDropdown();
    });

    inputEl.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDropdown(true);
    });

    inputEl.addEventListener('focus', () => {
      toggleDropdown(true);
    });

    inputEl.addEventListener('change', () => {
      const parsed = parseTimeToMinutes(inputEl.value);
      if (parsed !== null) {
        inputEl.value = minutesToFormattedTime(parsed);
      }
      if (isStartTime) {
        updateDoctorsForStartTime(inputEl.value, consultDate?.value.trim());
      }
      if (isStartTime && consultEndTime) {
        const sMins = parseTimeToMinutes(inputEl.value);
        const eMins = parseTimeToMinutes(consultEndTime.value);
        if (sMins !== null && (eMins === null || eMins <= sMins)) {
          consultEndTime.value = minutesToFormattedTime(sMins + 45);
        }
      }
    });

    inputEl.addEventListener('input', () => {
      if (isStartTime) {
        updateDoctorsForStartTime(inputEl.value, consultDate?.value.trim());
      }
    });

    dropdownEl.addEventListener('click', (e) => {
      e.stopPropagation();

      // Handle Set Time button click
      const applyBtn = e.target.closest('.clock-btn-apply');
      if (applyBtn) {
        toggleDropdown(false);
        if (isStartTime) {
          updateDoctorsForStartTime(inputEl.value, consultDate?.value.trim());
        }
        return;
      }

      // Handle Hour / Minute / Period unit button click
      const unitBtn = e.target.closest('.clock-unit-btn');
      if (!unitBtn) return;

      const unit = unitBtn.getAttribute('data-unit');
      const val = unitBtn.getAttribute('data-val');
      let { hour, minute, period } = parseTimeComponents(inputEl.value, isStartTime ? '07' : '07', isStartTime ? '00' : '45', 'PM');

      if (unit === 'hour') hour = val;
      if (unit === 'minute') minute = val;
      if (unit === 'period') period = val;

      // Update active classes within column
      const scrollParent = unitBtn.closest('.clock-col-scroll');
      if (scrollParent) {
        scrollParent.querySelectorAll('.clock-unit-btn').forEach(btn => btn.classList.remove('active'));
        unitBtn.classList.add('active');
      }

      // Update digital display
      const hourDisp = dropdownEl.querySelector('.clock-hour-disp');
      const minDisp = dropdownEl.querySelector('.clock-min-disp');
      const periodDisp = dropdownEl.querySelector('.clock-period-disp');
      if (hourDisp) hourDisp.textContent = hour;
      if (minDisp) minDisp.textContent = minute;
      if (periodDisp) periodDisp.textContent = period;

      // Format formatted time string
      const formatted = `${hour}:${minute} ${period}`;
      inputEl.value = formatted;

      if (isStartTime) {
        updateDoctorsForStartTime(formatted, consultDate?.value.trim());
      }

      // Update hint text in footer
      const hintWrap = dropdownEl.querySelector('.clock-hint-wrap');
      if (hintWrap) {
        const curMins = parseTimeToMinutes(formatted);
        if (isStartTime) {
          hintWrap.innerHTML = '<span class="clock-duration-hint">Standard session: 45 min</span>';
        } else {
          const startMins = parseTimeToMinutes(consultStartTime?.value);
          if (startMins !== null && curMins !== null) {
            if (curMins <= startMins) {
              hintWrap.innerHTML = '<span class="clock-duration-hint error">Must be after Start Time</span>';
            } else {
              hintWrap.innerHTML = `<span class="clock-duration-hint">${formatDurationLabel(curMins - startMins)}</span>`;
            }
          } else {
            hintWrap.innerHTML = '<span class="clock-duration-hint">Session end time</span>';
          }
        }
      }

      // If choosing Start Time, automatically calculate and pre-fill End Time = Start Time + 45 mins
      if (isStartTime) {
        const sMins = parseTimeToMinutes(formatted);
        const eMins = parseTimeToMinutes(consultEndTime?.value);
        if (sMins !== null && (!consultEndTime?.value || eMins === null || eMins <= sMins)) {
          const suggestedEnd = sMins + 45;
          if (consultEndTime) consultEndTime.value = minutesToFormattedTime(suggestedEnd);
        }
      }
    });
  };

  setupTimePicker(consultStartTime, btnStartTimeClock, startTimeDropdown, true);
  if (consultEndTime && btnEndTimeClock && endTimeDropdown) {
    setupTimePicker(consultEndTime, btnEndTimeClock, endTimeDropdown, false);
  }

  if (consultDate) {
    consultDate.addEventListener('change', () => {
      if (consultStartTime?.value) {
        updateDoctorsForStartTime(consultStartTime.value, consultDate.value.trim());
      }
    });
  }

  // Close time dropdowns when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.time-picker-container')) {
      document.querySelectorAll('.time-picker-dropdown.active').forEach(d => d.classList.remove('active'));
    }
  });

  // Helper to reliably extract authenticated user login details (full name & mobile number)
  const getLoggedInUserData = () => {
    let name = '';
    let phone = '';

    // 1. In-memory cached session data (from initial load or background sync from DB)
    if (cachedPatient && typeof cachedPatient === 'object') {
      name = cachedPatient.full_name || cachedPatient.fullName || cachedPatient.name || '';
      phone = cachedPatient.phone_number || cachedPatient.phoneNumber || cachedPatient.phone || cachedPatient.mobile || '';
    }
    if (cachedUser && typeof cachedUser === 'object') {
      if (!name) name = cachedUser.full_name || cachedUser.fullName || cachedUser.name || cachedUser.username || '';
      if (!phone) phone = cachedUser.phone_number || cachedUser.phoneNumber || cachedUser.phone || cachedUser.mobile || '';
    }

    // 2. LocalStorage and SessionStorage sources
    const storages = [localStorage, sessionStorage];
    for (const storage of storages) {
      if (!storage) continue;

      if (!name || !phone) {
        try {
          const pat = JSON.parse(storage.getItem('ocayur_patient') || storage.getItem('panchved_patient') || 'null');
          if (pat && typeof pat === 'object') {
            if (!name) name = pat.full_name || pat.fullName || pat.name || '';
            if (!phone) phone = pat.phone_number || pat.phoneNumber || pat.phone || pat.mobile || '';
          }
        } catch (e) {}
      }

      if (!name || !phone) {
        try {
          const usr = JSON.parse(storage.getItem('ocayur_user') || storage.getItem('panchved_user') || 'null');
          if (usr && typeof usr === 'object') {
            if (!name) name = usr.full_name || usr.fullName || usr.name || usr.username || '';
            if (!phone) phone = usr.phone_number || usr.phoneNumber || usr.phone || usr.mobile || '';
          }
        } catch (e) {}
      }

      if (!name || !phone) {
        try {
          const reg = JSON.parse(storage.getItem('ocayur_registration_data') || storage.getItem('panchved_registration_data') || 'null');
          if (reg && typeof reg === 'object') {
            if (!name) name = reg.fullName || reg.full_name || reg.name || '';
            if (!phone) phone = reg.phone || reg.phone_number || reg.mobile || '';
          }
        } catch (e) {}
      }

      if (!phone) {
        const regP = storage.getItem('ocayur_registration_phone') || storage.getItem('panchved_registration_phone');
        if (regP) phone = regP;
      }

      if (!name || !phone) {
        try {
          const booking = JSON.parse(storage.getItem('ocayur_consultation_booking') || storage.getItem('panchved_consultation_booking') || 'null');
          if (booking && typeof booking === 'object') {
            if (!name) name = booking.patientName || booking.name || '';
            if (!phone) phone = booking.patientPhone || booking.phone || booking.mobile || '';
          }
        } catch (e) {}
      }
    }

    // 3. Fallback to module cachedPhone
    if (!phone && cachedPhone) {
      phone = cachedPhone;
    }

    // 4. Fallback to DOM user header if updated from login/profile
    if (!name) {
      const headerName = document.getElementById('userName')?.textContent?.trim();
      if (headerName) name = headerName;
    }

    // Fallbacks if no user session data exists
    if (!name) name = '';
    if (!phone) phone = '';

    // Format phone to 10 digits
    let cleanPhone = String(phone || '').replace(/\D/g, '');
    if (cleanPhone.length === 12 && cleanPhone.startsWith('91')) {
      cleanPhone = cleanPhone.slice(2);
    } else if (cleanPhone.length > 10) {
      cleanPhone = cleanPhone.slice(-10);
    }

    return {
      name: name.trim(),
      phone: cleanPhone
    };
  };

  // Open booking modal ensuring user name and phone number are automatically pre-filled and editable
  const openBookingModal = () => {
    if (!consultationModal) return;

    // Reset all form inputs to blank
    if (consultationBookingForm) {
      consultationBookingForm.reset();
    }

    // Retrieve active logged-in user credentials
    const userData = getLoggedInUserData();
    const prefillName = userData.name;
    const prefillPhone = userData.phone;

    // Auto pre-fill user login name and phone number into respective fields, ensuring both remain editable
    if (consultName) {
      consultName.value = prefillName;
      consultName.defaultValue = prefillName;
      consultName.readOnly = false;
      consultName.disabled = false;
      consultName.removeAttribute('readonly');
      consultName.removeAttribute('disabled');
    }
    if (consultMobile) {
      consultMobile.value = prefillPhone;
      consultMobile.defaultValue = prefillPhone;
      consultMobile.readOnly = false;
      consultMobile.disabled = false;
      consultMobile.removeAttribute('readonly');
      consultMobile.removeAttribute('disabled');
    }

    if (consultEmail) consultEmail.value = '';
    if (consultDate) consultDate.value = '';
    if (consultStartTime) consultStartTime.value = '';
    if (consultEndTime) consultEndTime.value = '';
    if (consultAgenda) consultAgenda.value = '';
    if (nativeDatePicker) nativeDatePicker.value = '';

    // Initialize doctor dropdown (shows all active doctors until a start time is chosen)
    updateDoctorsForStartTime('', '');

    document.querySelectorAll('.time-picker-dropdown.active').forEach(d => d.classList.remove('active'));

    consultationModal.classList.add('active');
    consultationModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => (consultDate || consultName)?.focus(), 80);
  };

  const closeBookingModal = () => {
    if (!consultationModal) return;
    consultationModal.classList.remove('active');
    consultationModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    document.querySelectorAll('.time-picker-dropdown.active').forEach(d => d.classList.remove('active'));
  };

  if (btnBookConsultCTA) {
    btnBookConsultCTA.addEventListener('click', (e) => {
      e.preventDefault();
      openBookingModal();
    });
  }

  if (closeConsultationModalBtn) {
    closeConsultationModalBtn.addEventListener('click', () => closeBookingModal());
  }

  // Booking Form Submission -> Redirect to Checkout
  if (consultationBookingForm && submitConsultationBtn) {
    consultationBookingForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const docVal = consultDoctor?.value.trim();
      const name = consultName?.value.trim();
      const mobile = consultMobile?.value.trim();
      const email = consultEmail?.value.trim();
      const date = consultDate?.value.trim();
      const startTime = consultStartTime?.value.trim();
      const agenda = consultAgenda?.value.trim();

      if (!name) {
        showToast('Please enter your full name.', true);
        consultName?.focus();
        return;
      }

      if (/\d/.test(name)) {
        showToast('Full name should not contain numbers.', true);
        consultName?.focus();
        return;
      }

      if (!mobile || mobile.length !== 10) {
        showToast('Please enter a valid 10-digit mobile number.', true);
        consultMobile?.focus();
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        showToast('Please enter a valid email address.', true);
        consultEmail?.focus();
        return;
      }

      if (!date) {
        showToast('Please select a date for consultation.', true);
        consultDate?.focus();
        return;
      }

      if (!startTime) {
        showToast('Please select a start time.', true);
        consultStartTime?.focus();
        return;
      }

      if (!docVal) {
        const availDocs = activeDoctorsList.filter(d => isDoctorAvailableAt(d, startTime, date));
        if (availDocs.length === 0) {
          showToast('No doctors are available at the selected start time. Please choose another time.', true);
        } else {
          showToast('Please select a doctor.', true);
        }
        consultDoctor?.focus();
        return;
      }

      if (!agenda) {
        showToast('Please enter your complaint for the consultation.', true);
        consultAgenda?.focus();
        return;
      }

      const selectedDocOption = consultDoctor.options[consultDoctor.selectedIndex];
      const doctorName = docVal || 'Dr. Nidhi Jha';
      const doctorRole = selectedDocOption?.getAttribute('data-role') || 'Ayurveda Physician';
      const doctorInitials = selectedDocOption?.getAttribute('data-initials') || 'DR';
      const doctorId = selectedDocOption?.getAttribute('data-id') || '1';

      const startMins = parseTimeToMinutes(startTime);
      const computedEndTime = startMins !== null ? minutesToFormattedTime(startMins + 45) : '';
      const timeFormatted = computedEndTime ? `${startTime} - ${computedEndTime}` : startTime;

      // Save consultation booking info to localStorage
      const bookingData = {
        isConsultationCheckout: true,
        doctorName: doctorName,
        doctorRole: doctorRole,
        doctorInitials: doctorInitials,
        doctorId: doctorId,
        patientName: name,
        patientEmail: email,
        patientPhone: mobile,
        date: date,
        startTime: startTime,
        endTime: computedEndTime,
        time: timeFormatted,
        slot: timeFormatted,
        complaint: agenda,
        agenda: agenda || `Ayurvedic consultation with ${doctorName}`,
        fee: '₹500.00'
      };

      try {
        localStorage.setItem('ocayur_consultation_booking', JSON.stringify(bookingData));
        localStorage.setItem('ocayur_checkout_type', 'consultation');
      } catch (err) {
        console.warn('localStorage disabled', err);
      }

      const originalHtml = submitConsultationBtn.innerHTML;
      submitConsultationBtn.disabled = true;
      submitConsultationBtn.style.opacity = '0.85';
      submitConsultationBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" style="animation: spin 0.8s linear infinite;">
          <circle cx="12" cy="12" r="10" stroke="rgba(255,255,255,0.3)"></circle>
          <path d="M12 2a10 10 0 0 1 10 10" stroke="#ffffff"></path>
        </svg>
        <span>Redirecting to Checkout...</span>
      `;

      setTimeout(() => {
        submitConsultationBtn.disabled = false;
        submitConsultationBtn.style.opacity = '1';
        submitConsultationBtn.innerHTML = originalHtml;
        closeBookingModal();
        window.location.href = 'consultation-checkout.html';
      }, 500);
    });
  }

  // Backdrop clicks for closing modals
  [viewAppointmentModal, prescriptionModal, consultationModal].forEach(modal => {
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          closeAllModals();
        }
      });
    }
  });

  // Global ESC Key Close
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllModals();
    }
  });

});

