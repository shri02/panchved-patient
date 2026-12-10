/**
 * Ocayur Patient Portal - Support Module Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  const pageLoader = document.getElementById('pageLoader');
  const hidePageLoader = () => {
    if (!pageLoader) return;
    pageLoader.classList.add('hidden');
    setTimeout(() => {
      pageLoader.style.display = 'none';
    }, 350);
  };
  setTimeout(hidePageLoader, 600);

  // Toast helper
  let toastTimer = null;
  const showToast = (msg) => {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMsg');
    if (!toast || !toastMsg) return;
    clearTimeout(toastTimer);
    toastMsg.textContent = msg;
    toast.classList.add('show');
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  };

  // Mobile sidebar toggle
  const mobileMenuToggle = document.getElementById('mobileMenuToggle');
  const dashboardSidebar = document.getElementById('dashboardSidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');

  if (mobileMenuToggle && dashboardSidebar && sidebarOverlay) {
    mobileMenuToggle.addEventListener('click', () => {
      dashboardSidebar.classList.toggle('open');
      sidebarOverlay.classList.toggle('active');
    });
    sidebarOverlay.addEventListener('click', () => {
      dashboardSidebar.classList.remove('open');
      sidebarOverlay.classList.remove('active');
    });
  }

  // Hydrate patient header pill
  const hydrateUserHeader = async () => {
    const userNameEl = document.getElementById('userName');
    const patientIdEl = document.getElementById('patientId');

    let cachedPatient = null;
    try {
      const raw = localStorage.getItem('ocayur_patient') || localStorage.getItem('panchved_patient') || localStorage.getItem('ocayur_patient_user') || localStorage.getItem('panchved_patient_user');
      if (raw) cachedPatient = JSON.parse(raw);
    } catch (_) {}

    if (cachedPatient) {
      if (userNameEl) userNameEl.textContent = cachedPatient.full_name || cachedPatient.name || 'Patient';
      if (patientIdEl) patientIdEl.textContent = cachedPatient.patient_id || (cachedPatient.id ? `PAT-${cachedPatient.id}` : '--');
    }

    try {
      const params = new URLSearchParams();
      if (cachedPatient?.phone_number) params.append('phone', cachedPatient.phone_number);
      if (cachedPatient?.id) params.append('patient_id', cachedPatient.id);
      const res = await fetch('../api/profile.php' + (params.toString() ? `?${params.toString()}` : ''));
      if (res.ok) {
        const data = await res.json();
        const p = data.patient || data.user;
        if (data.success && p) {
          if (userNameEl) userNameEl.textContent = p.full_name || p.name || 'Patient';
          if (patientIdEl) patientIdEl.textContent = p.patient_id || (p.id ? `PAT-${p.id}` : '--');
        }
      }
    } catch (_) {}
  };

  hydrateUserHeader();

  // Copy buttons
  document.querySelectorAll('.support-copy-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-copy') || '';
      if (!val) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(() => {
          showToast(`Copied: ${val}`);
        }).catch(() => {
          showToast(val);
        });
      } else {
        showToast(val);
      }
    });
  });

  // Logout Modal
  const logoutBtn = document.getElementById('logoutBtn');
  const logoutModal = document.getElementById('logoutModal');
  const closeLogoutModalBtn = document.getElementById('closeLogoutModalBtn');
  const cancelLogoutBtn = document.getElementById('cancelLogoutBtn');
  const confirmLogoutBtn = document.getElementById('confirmLogoutBtn');

  const openLogoutModal = (e) => {
    if (e) e.preventDefault();
    if (!logoutModal) return;
    logoutModal.classList.add('active');
    logoutModal.setAttribute('aria-hidden', 'false');
  };

  const closeLogoutModal = () => {
    if (!logoutModal) return;
    logoutModal.classList.remove('active');
    logoutModal.setAttribute('aria-hidden', 'true');
  };

  if (logoutBtn) logoutBtn.addEventListener('click', openLogoutModal);
  if (closeLogoutModalBtn) closeLogoutModalBtn.addEventListener('click', closeLogoutModal);
  if (cancelLogoutBtn) cancelLogoutBtn.addEventListener('click', closeLogoutModal);
  if (logoutModal) {
    logoutModal.addEventListener('click', (e) => {
      if (e.target === logoutModal) closeLogoutModal();
    });
  }
  if (confirmLogoutBtn) {
    confirmLogoutBtn.addEventListener('click', async () => {
      try {
        await fetch('../api/logout.php', { method: 'POST' });
      } catch (_) {}
      [
        'ocayur_patient',
        'panchved_patient',
        'ocayur_patient_user',
        'panchved_patient_user',
        'ocayur_patient_logged_in',
        'panchved_patient_logged_in'
      ].forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
      window.location.href = '../index.html#logout';
    });
  }
});
