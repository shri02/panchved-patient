(function () {
  function initMobileProfilePopover() {
    const avatarBtn = document.querySelector('.mobile-nav-bar .mobile-user-avatar');
    if (!avatarBtn) return;

    // Avoid duplicate initialization
    if (document.getElementById('mobileProfilePopover')) return;

    const currentPath = window.location.pathname.toLowerCase();
    const isProfile = currentPath.includes('/profile/');
    const isBilling = currentPath.includes('/billing/');
    const isSupport = currentPath.includes('/support/');

    const popover = document.createElement('div');
    popover.id = 'mobileProfilePopover';
    popover.className = 'mobile-profile-popover';
    popover.setAttribute('role', 'menu');
    popover.setAttribute('aria-hidden', 'true');
    popover.innerHTML = `
      <a href="../profile/profile.html" class="mobile-profile-popover-item${isProfile ? ' active' : ''}" role="menuitem">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
        </svg>
        <span>Profile</span>
      </a>
      <a href="../billing/billing.html" class="mobile-profile-popover-item${isBilling ? ' active' : ''}" role="menuitem">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="2" y="5" width="20" height="14" rx="2"></rect>
          <line x1="2" y1="10" x2="22" y2="10"></line>
        </svg>
        <span>Billing</span>
      </a>
      <a href="../support/support.html" class="mobile-profile-popover-item${isSupport ? ' active' : ''}" role="menuitem">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10"></circle>
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
          <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>
        <span>Support</span>
      </a>
      <div class="mobile-profile-popover-divider" role="separator"></div>
      <button type="button" class="mobile-profile-popover-item mobile-profile-logout" id="mobileProfileLogoutBtn" role="menuitem">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
          <polyline points="16 17 21 12 16 7"></polyline>
          <line x1="21" y1="12" x2="9" y2="12"></line>
        </svg>
        <span>Log out</span>
      </button>
    `;

    document.body.appendChild(popover);

    avatarBtn.setAttribute('aria-haspopup', 'menu');
    avatarBtn.setAttribute('aria-expanded', 'false');

    const closePopover = () => {
      popover.classList.remove('open');
      popover.setAttribute('aria-hidden', 'true');
      avatarBtn.setAttribute('aria-expanded', 'false');
    };

    const togglePopover = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = !popover.classList.contains('open');
      if (willOpen) {
        const navBar = document.getElementById('mobileNavBar');
        const topOffset = navBar ? Math.round(navBar.getBoundingClientRect().bottom + 8) : 64;
        popover.style.top = `${topOffset}px`;
        popover.classList.add('open');
        popover.setAttribute('aria-hidden', 'false');
        avatarBtn.setAttribute('aria-expanded', 'true');
      } else {
        closePopover();
      }
    };

    avatarBtn.addEventListener('click', togglePopover);

    document.addEventListener('click', (e) => {
      if (!popover.classList.contains('open')) return;
      if (!popover.contains(e.target) && !avatarBtn.contains(e.target)) {
        closePopover();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && popover.classList.contains('open')) {
        closePopover();
      }
    });

    const mobileLogoutBtn = document.getElementById('mobileProfileLogoutBtn');
    if (mobileLogoutBtn) {
      mobileLogoutBtn.addEventListener('click', () => {
        closePopover();
        const sidebarLogoutBtn = document.getElementById('logoutBtn');
        if (sidebarLogoutBtn) {
          sidebarLogoutBtn.click();
        } else {
          window.location.href = '../index.html';
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileProfilePopover);
  } else {
    initMobileProfilePopover();
  }

  // Load shared notification bell & browser alerts across all portal pages
  if (!document.querySelector('script[src*="notifications.js"]')) {
    const notifScript = document.createElement('script');
    notifScript.src = '../assets/notifications.js?v=20261215_03';
    document.body.appendChild(notifScript);
  }
})();
