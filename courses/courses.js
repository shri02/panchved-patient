/**
 * Ocayur Patient Portal - Courses & Workshops Engine
 * Dynamic Database Backend Integration with MySQL workshops table
 * Displays workshops where attendee_type = 'Patient' or 'Both' / 'All'
 */

document.addEventListener('DOMContentLoaded', () => {
  // Navigation & Drawer Elements
  const mobileMenuToggle = document.getElementById('mobileMenuToggle');
  const dashboardSidebar = document.getElementById('dashboardSidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');

  // Tabs Elements (Screens 1 & 2)
  const tabMyWorkshops = document.getElementById('tabMyWorkshops');
  const tabAllWorkshops = document.getElementById('tabAllWorkshops');
  const myWorkshopsSection = document.getElementById('myWorkshopsSection');
  const allWorkshopsSection = document.getElementById('allWorkshopsSection');
  const workshopDetailSection = document.getElementById('workshopDetailSection');
  const btnBackToWorkshops = document.getElementById('btnBackToWorkshops');
  const navCourses = document.getElementById('navCourses');

  // Workshop Details Elements (Screen 3)
  const detailHeroImg = document.getElementById('detailHeroImg');
  const detailWorkshopTitle = document.getElementById('detailWorkshopTitle');
  const detailWorkshopSubtitle = document.getElementById('detailWorkshopSubtitle');
  const detailWorkshopDate = document.getElementById('detailWorkshopDate');
  const detailWorkshopTime = document.getElementById('detailWorkshopTime');
  const detailWorkshopPrice = document.getElementById('detailWorkshopPrice');
  const detailWorkshopType = document.getElementById('detailWorkshopType');
  const detailWorkshopDesc = document.getElementById('detailWorkshopDesc');
  const workshopDoctorName = document.getElementById('workshopDoctorName');
  const workshopDoctorRole = document.getElementById('workshopDoctorRole');
  const workshopDoctorDesc = document.getElementById('workshopDoctorDesc');
  const workshopDoctorAvatar = document.getElementById('workshopDoctorAvatar');
  const workshopSpeakerSection = document.getElementById('workshopSpeakerSection');
  const workshopSpeakerHeading = document.getElementById('workshopSpeakerHeading');
  const btnRegisterWorkshop = document.getElementById('btnRegisterWorkshop');
  const pageLoader = document.getElementById('pageLoader');

  // Page Loader Controller
  const hidePageLoader = () => {
    if (!pageLoader) return;
    pageLoader.classList.add('hidden');
    setTimeout(() => {
      pageLoader.style.display = 'none';
    }, 400);
  };

  // Safety fallback to dismiss loader after max 2.5 seconds
  setTimeout(hidePageLoader, 2500);

  // Memory store for DB patient workshops
  let loadedWorkshops = [];
  let currentSelectedWorkshop = null;
  const registeredWorkshopsMap = new Map();

  const isWorkshopRegistered = (ws) => {
    if (!ws) return false;
    if (ws.is_registered === true) return true;
    const numId = Number(ws.id);
    if (!isNaN(numId) && numId > 0 && registeredWorkshopsMap.has(numId)) return true;
    const wsIdNum = Number(ws.workshop_id);
    if (!isNaN(wsIdNum) && wsIdNum > 0 && registeredWorkshopsMap.has(wsIdNum)) return true;
    if (ws.workshop_id && registeredWorkshopsMap.has(String(ws.workshop_id).trim().toLowerCase())) return true;
    if (ws.ws_code && registeredWorkshopsMap.has(String(ws.ws_code).trim().toLowerCase())) return true;
    if (ws.title && registeredWorkshopsMap.has(String(ws.title).trim().toLowerCase())) return true;
    if (ws.workshopTitle && registeredWorkshopsMap.has(String(ws.workshopTitle).trim().toLowerCase())) return true;
    return false;
  };

  const getRegisteredWorkshopData = (ws) => {
    if (!ws) return null;
    const numId = Number(ws.id);
    if (!isNaN(numId) && numId > 0 && registeredWorkshopsMap.has(numId)) return registeredWorkshopsMap.get(numId);
    const wsIdNum = Number(ws.workshop_id);
    if (!isNaN(wsIdNum) && wsIdNum > 0 && registeredWorkshopsMap.has(wsIdNum)) return registeredWorkshopsMap.get(wsIdNum);
    if (ws.workshop_id && registeredWorkshopsMap.has(String(ws.workshop_id).trim().toLowerCase())) return registeredWorkshopsMap.get(String(ws.workshop_id).trim().toLowerCase());
    if (ws.ws_code && registeredWorkshopsMap.has(String(ws.ws_code).trim().toLowerCase())) return registeredWorkshopsMap.get(String(ws.ws_code).trim().toLowerCase());
    if (ws.title && registeredWorkshopsMap.has(String(ws.title).trim().toLowerCase())) return registeredWorkshopsMap.get(String(ws.title).trim().toLowerCase());
    if (ws.workshopTitle && registeredWorkshopsMap.has(String(ws.workshopTitle).trim().toLowerCase())) return registeredWorkshopsMap.get(String(ws.workshopTitle).trim().toLowerCase());
    return null;
  };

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
    sidebarOverlay.addEventListener('click', () => toggleMobileSidebar(false));
  }

  // Synchronize authenticated user header details
  let cachedUserObj = null;
  let cachedPatientObj = null;
  let cachedPhone = '';
  let cachedPatientId = '';

  const applyUserHeader = (user, patient) => {
    cachedUserObj = user;
    cachedPatientObj = patient;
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

  try {
    const storedUser = JSON.parse((localStorage.getItem('ocayur_user') || localStorage.getItem('panchved_user')) || 'null');
    const storedPatient = JSON.parse((localStorage.getItem('ocayur_patient') || localStorage.getItem('panchved_patient')) || 'null');
    if (storedUser || storedPatient) {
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
          applyUserHeader(data.user, data.patient);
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
  // 1. TABS SWITCHING (My Workshops vs All Workshops)
  // ========================================================
  const switchTab = (tabName) => {
    // Hide details view if open
    if (workshopDetailSection) workshopDetailSection.style.display = 'none';

    if (tabName === 'all') {
      tabMyWorkshops?.classList.remove('active');
      tabMyWorkshops?.setAttribute('aria-selected', 'false');
      tabAllWorkshops?.classList.add('active');
      tabAllWorkshops?.setAttribute('aria-selected', 'true');

      if (myWorkshopsSection) myWorkshopsSection.style.display = 'none';
      if (allWorkshopsSection) {
        allWorkshopsSection.style.display = 'grid';
        allWorkshopsSection.style.animation = 'none';
        void allWorkshopsSection.offsetWidth;
        allWorkshopsSection.style.animation = 'fadeInCard 0.3s ease-out forwards';
      }
      history.replaceState(null, '', '#all-workshops');
    } else {
      tabAllWorkshops?.classList.remove('active');
      tabAllWorkshops?.setAttribute('aria-selected', 'false');
      tabMyWorkshops?.classList.add('active');
      tabMyWorkshops?.setAttribute('aria-selected', 'true');

      if (allWorkshopsSection) allWorkshopsSection.style.display = 'none';
      if (myWorkshopsSection) {
        myWorkshopsSection.style.display = 'grid';
        myWorkshopsSection.style.animation = 'none';
        void myWorkshopsSection.offsetWidth;
        myWorkshopsSection.style.animation = 'fadeInCard 0.3s ease-out forwards';
      }
      history.replaceState(null, '', '#my-workshops');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (tabMyWorkshops) {
    tabMyWorkshops.addEventListener('click', () => switchTab('my'));
  }

  if (tabAllWorkshops) {
    tabAllWorkshops.addEventListener('click', () => switchTab('all'));
  }

  // ========================================================
  // 2. GOOGLE MEET LINK ACTIONS (Screen 1)
  // ========================================================
  const bindMeetLinkEvents = () => {
    // Copy button
    const copyMeetButtons = document.querySelectorAll('.btn-copy-meet-mini');
    copyMeetButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const link = btn.getAttribute('data-link') || 'https://meet.google.com/abc-xyz-pqrs';
        navigator.clipboard?.writeText(link)
          .then(() => showToast('Google Meet link copied to clipboard!'))
          .catch(() => showToast('Meet link: ' + link));
      });
    });

    // Join Meet Button
    const joinMeetButtons = document.querySelectorAll('.btn-join-meet:not(.btn-view-workshop-details)');
    joinMeetButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const link = btn.getAttribute('data-link') || 'https://meet.google.com/abc-xyz-pqrs';
        showToast('Opening Google Meet session...');
        window.open(link, '_blank');
      });
    });
  };
  bindMeetLinkEvents();

  // ========================================================
  // 3. POPULATE & DISPLAY WORKSHOP DETAILS (Screens 2 -> 3)
  // ========================================================
  const populateWorkshopDetailsView = (ws) => {
    if (!ws) return;
    currentSelectedWorkshop = ws;

    const resolveCourseImg = (u) => !u ? '../assets/courses/course_ayurveda_herbs.jpg' : (u.startsWith('http') || u.startsWith('../') ? u : '../' + u);
    const title = ws.title || 'Ayurveda Workshop';
    const subtitle = ws.subtitle || 'Holistic Health & Ayurveda Insights';
    const priceFormatted = ws.fee_formatted || (ws.fee ? `₹${ws.fee}/-` : '₹499/-');
    const duration = ws.duration_text || '90 mins';
    const date = ws.formatted_date || ws.date || '3 September, Wednesday';
    const time = ws.time || '8:00 AM';
    const img = resolveCourseImg(ws.image_url);
    const about = ws.about || subtitle || 'A comprehensive interactive workshop covering authentic Ayurvedic health strategies, nutrition guides, and lifestyle routines.';
    const speaker = (ws.speaker || ws.assign_speaker || ws.instructor || '').trim();
    const role = (ws.speaker_role || '').trim();
    const bio = (ws.speaker_bio || '').trim();

    // Determine if presenter is a Doctor or Speaker
    const isDoctor = /^Dr\.?\s+/i.test(speaker) || /doctor|physician/i.test(role);

    // Compute dynamic initials from presenter name
    let initials = ws.speaker_initials || '';
    if (!initials && speaker) {
      const cleanName = speaker.replace(/^(Dr\.|Dr)\s*/i, '').trim();
      const parts = cleanName.split(/\s+/);
      initials = parts.slice(0, 2).map(p => p[0]?.toUpperCase() || '').join('');
    }
    if (!initials) initials = isDoctor ? 'DR' : 'SP';

    // Update section heading dynamically: "ABOUT THE DOCTOR" or "ABOUT THE SPEAKER"
    const headingText = isDoctor ? 'ABOUT THE DOCTOR' : 'ABOUT THE SPEAKER';
    if (workshopSpeakerHeading) {
      workshopSpeakerHeading.textContent = headingText;
    } else {
      const h = document.querySelector('#workshopSpeakerHeading') || document.querySelector('#workshopSpeakerSection .package-section-heading') || document.querySelector('.package-detail-section:nth-of-type(2) .package-section-heading');
      if (h) h.textContent = headingText;
    }

    if (detailWorkshopTitle) detailWorkshopTitle.textContent = title;
    if (detailWorkshopSubtitle) detailWorkshopSubtitle.textContent = subtitle;
    if (detailWorkshopPrice) detailWorkshopPrice.textContent = priceFormatted;
    if (detailWorkshopType) detailWorkshopType.textContent = duration;
    if (detailWorkshopDate) detailWorkshopDate.textContent = date;
    if (detailWorkshopTime) detailWorkshopTime.textContent = time;
    if (detailHeroImg) {
      detailHeroImg.src = img;
      detailHeroImg.alt = title;
      detailHeroImg.onerror = () => {
        detailHeroImg.onerror = null;
        detailHeroImg.src = '../assets/courses/course_ayurveda_herbs.jpg';
      };
    }

    if (detailWorkshopDesc) detailWorkshopDesc.textContent = about;

    // About the Speaker / Doctor presentation
    if (!speaker && !role && !bio) {
      if (workshopSpeakerSection) workshopSpeakerSection.style.display = 'none';
    } else {
      if (workshopSpeakerSection) workshopSpeakerSection.style.display = 'block';
      if (workshopDoctorName) workshopDoctorName.textContent = speaker || (isDoctor ? 'Doctor' : 'Speaker');
      if (workshopDoctorRole) {
        workshopDoctorRole.textContent = role || (isDoctor ? 'Ayurveda Physician' : 'Guest Speaker');
        workshopDoctorRole.style.display = 'block';
      }
      if (workshopDoctorAvatar) {
        workshopDoctorAvatar.textContent = initials;
      } else {
        const avatarEl = document.querySelector('.doctor-avatar span');
        if (avatarEl) avatarEl.textContent = initials;
      }

      // Display bio ONLY if provided - do NOT show fabricated text!
      const docDescEl = workshopDoctorDesc || document.querySelector('.package-section-desc.doctor-desc');
      if (docDescEl) {
        if (bio) {
          docDescEl.textContent = bio;
          docDescEl.style.display = 'block';
        } else {
          docDescEl.textContent = '';
          docDescEl.style.display = 'none';
        }
      }
    }

    // Check if current workshop is already registered by the patient
    const isRegistered = ws.is_registered === true || isWorkshopRegistered(ws);
    const registeredData = isRegistered ? (getRegisteredWorkshopData(ws) || ws) : null;
    const meetLink = registeredData?.meet_link || ws.meet_link || 'https://meet.google.com/xyz-abcd-efg';

    // Remove any previous already-enrolled box
    const oldEnrolledBox = document.getElementById('workshopAlreadyEnrolledBox');
    if (oldEnrolledBox) oldEnrolledBox.remove();

    if (btnRegisterWorkshop) {
      if (isRegistered) {
        btnRegisterWorkshop.disabled = true;
        btnRegisterWorkshop.classList.add('is-registered-btn');
        btnRegisterWorkshop.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span>Already Registered</span>
        `;

        // Insert enrolled message & direct action buttons
        const enrolledBox = document.createElement('div');
        enrolledBox.id = 'workshopAlreadyEnrolledBox';
        enrolledBox.className = 'workshop-already-enrolled-box';
        enrolledBox.innerHTML = `
          <div class="workshop-already-enrolled-banner">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.5" style="flex-shrink: 0; margin-top: 2px;">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
            <div>
              <strong>You are already enrolled in this workshop!</strong>
              <p>Registration is confirmed. You can join the Google Meet session directly or view this workshop under My Workshops.</p>
            </div>
          </div>
          <div class="workshop-enrolled-action-row">
            <button type="button" class="btn-join-meet-from-details" id="btnJoinMeetFromDetails" data-link="${meetLink}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="23 7 16 12 23 17 23 7"></polygon>
                <rect x="1" y="5" width="15" height="14" rx="2" ry="2"></rect>
              </svg>
              <span>Join Google Meet</span>
            </button>
            <button type="button" class="btn-goto-my-workshops" id="btnGoToMyWorkshopsFromDetails">
              <span>View in My Workshops</span>
            </button>
          </div>
        `;
        btnRegisterWorkshop.parentNode.insertBefore(enrolledBox, btnRegisterWorkshop.nextSibling);

        const btnJoin = document.getElementById('btnJoinMeetFromDetails');
        if (btnJoin) {
          btnJoin.addEventListener('click', (e) => {
            e.preventDefault();
            const link = btnJoin.getAttribute('data-link') || meetLink;
            showToast('Opening Google Meet session...');
            window.open(link, '_blank');
          });
        }

        const btnMyWs = document.getElementById('btnGoToMyWorkshopsFromDetails');
        if (btnMyWs) {
          btnMyWs.addEventListener('click', (e) => {
            e.preventDefault();
            switchTab('my');
          });
        }
      } else {
        btnRegisterWorkshop.disabled = false;
        btnRegisterWorkshop.classList.remove('is-registered-btn');
        btnRegisterWorkshop.innerHTML = '<span>Register</span>';
      }
    }
  };

  const showWorkshopDetails = (wsOrCard) => {
    let wsData = null;

    if (wsOrCard && typeof wsOrCard === 'object' && wsOrCard.title) {
      wsData = wsOrCard;
    } else if (wsOrCard instanceof HTMLElement) {
      const wsId = wsOrCard.getAttribute('data-id') || wsOrCard.getAttribute('data-workshop-id');
      const wsTitle = wsOrCard.getAttribute('data-title') || wsOrCard.querySelector('.workshop-title')?.textContent.trim();

      if (wsId || wsTitle) {
        wsData = loadedWorkshops.find(w => 
          (wsId && (w.id == wsId || w.workshop_id === wsId)) || 
          (wsTitle && w.title && w.title.toLowerCase() === wsTitle.toLowerCase())
        );
      }

      // Fallback from element attributes if not found in loaded array
      if (!wsData) {
        wsData = {
          id: wsId || 1,
          workshop_id: wsOrCard.getAttribute('data-workshop-id') || 'WS-002',
          title: wsOrCard.getAttribute('data-title') || wsTitle || 'Ayurveda Workshop',
          subtitle: wsOrCard.getAttribute('data-subtitle') || 'Holistic Health & Ayurveda Insights',
          fee_formatted: wsOrCard.getAttribute('data-price') || '₹799/-',
          duration_text: wsOrCard.getAttribute('data-type') || '90 mins',
          formatted_date: wsOrCard.getAttribute('data-date') || '3 September, Wednesday',
          time: wsOrCard.getAttribute('data-time') || '8:00 AM',
          image_url: wsOrCard.getAttribute('data-img') || '../assets/courses/course_ayurveda_herbs.jpg',
          about: wsOrCard.getAttribute('data-about') || '',
          speaker: wsOrCard.getAttribute('data-doctor-name') || wsOrCard.getAttribute('data-speaker') || '',
          speaker_role: wsOrCard.getAttribute('data-doctor-role') || wsOrCard.getAttribute('data-speaker-role') || '',
          speaker_bio: wsOrCard.getAttribute('data-doctor-bio') || wsOrCard.getAttribute('data-speaker-bio') || '',
          attendee_type: wsOrCard.getAttribute('data-attendee') || 'Patient'
        };
      }
    }

    if (wsData) {
      populateWorkshopDetailsView(wsData);
    }

    // Hide tabs content & show details view
    if (myWorkshopsSection) myWorkshopsSection.style.display = 'none';
    if (allWorkshopsSection) allWorkshopsSection.style.display = 'none';
    if (workshopDetailSection) {
      workshopDetailSection.style.display = 'flex';
      workshopDetailSection.style.animation = 'none';
      void workshopDetailSection.offsetWidth;
      workshopDetailSection.style.animation = 'fadeInCard 0.32s ease-out forwards';
    }

    history.replaceState(null, '', '#details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Helper: Bind Workshop Card Events
  const bindWorkshopCardEvents = () => {
    const viewButtons = document.querySelectorAll('.btn-view-workshop-details');
    viewButtons.forEach(btn => {
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const card = btn.closest('.workshop-card');
        showWorkshopDetails(card || btn);
      };
    });

    const cards = document.querySelectorAll('.courses-grid .workshop-card');
    cards.forEach(card => {
      card.style.cursor = 'pointer';
      card.onclick = (e) => {
        if (e.target.closest('.btn-join-meet') || e.target.closest('.btn-copy-meet-mini')) return;
        showWorkshopDetails(card);
      };
    });
  };

  // ========================================================
  // ========================================================
  // 4A. RENDER ALL WORKSHOPS LIST (attendee_type = 'Patient' or 'Both' / 'All')
  // ========================================================
  const renderAllWorkshopsList = (workshops) => {
    if (!allWorkshopsSection) return;

    // Filter to guarantee only Patient and Both attendee workshops are rendered (excluding doctor-only)
    const patientWorkshops = (Array.isArray(workshops) ? workshops : []).filter(ws => {
      const att = (ws.attendee_type || '').toLowerCase().trim();
      return (att === 'patient' || att === 'both' || att === 'all' || att.includes('patient') || att.includes('both') || att.includes('all')) && att !== 'doctor';
    });

    if (patientWorkshops.length === 0) {
      allWorkshopsSection.innerHTML = `
        <div class="courses-empty-state" role="status">
          <div class="courses-empty-icon-wrap" aria-hidden="true">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>
          <h3 class="courses-empty-title">No Workshops Available</h3>
          <p class="courses-empty-desc">There are currently no workshops available. Please check back soon or explore our personalized wellness packages.</p>
          <a href="../packages/package.html" class="courses-empty-action-btn">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
            <span>Explore Packages</span>
          </a>
        </div>
      `;
      return;
    }

    allWorkshopsSection.innerHTML = patientWorkshops.map(ws => {
      const rawImg = ws.image_url || 'assets/courses/course_ayurveda_herbs.jpg';
      const img = (rawImg.startsWith('http') || rawImg.startsWith('../')) ? rawImg : '../' + rawImg;
      const priceText = ws.fee_formatted || (ws.fee ? `₹${ws.fee}/-` : '₹499/-');
      const duration = ws.duration_text || '90 mins';
      const dateText = ws.formatted_date || ws.date || '3 September, Wednesday';
      const timeText = ws.time || '8:00 AM';
      const speakerName = ws.speaker || ws.assign_speaker || ws.instructor || '';
      const speakerRole = ws.speaker_role || '';
      const speakerBio = ws.speaker_bio || '';
      const subtitleText = ws.subtitle || ws.title || 'Holistic Health & Ayurveda Insights';
      const aboutText = ws.about || subtitleText;
      const isRegistered = ws.is_registered === true || isWorkshopRegistered(ws);

      const enrolledChip = isRegistered ? `
        <div class="workshop-enrolled-badge" title="You are registered for this workshop">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span>Enrolled</span>
        </div>
      ` : '';

      const actionBtnHtml = isRegistered ? `
        <button type="button" class="btn-join-meet btn-view-workshop-details is-enrolled" 
          data-id="${ws.id}"
          data-workshop-id="${ws.workshop_id || ws.id}"
          data-title="${ws.title}" 
          data-subtitle="${subtitleText}" 
          data-price="${priceText}" 
          data-type="${duration}" 
          data-date="${dateText}" 
          data-time="${timeText}" 
          data-img="${img}"
          data-about="${aboutText.replace(/"/g, '&quot;')}"
          data-doctor-name="${speakerName.replace(/"/g, '&quot;')}"
          data-doctor-role="${speakerRole.replace(/"/g, '&quot;')}"
          data-doctor-bio="${speakerBio.replace(/"/g, '&quot;')}"
          data-registered="true"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
          <span>Enrolled &bull; View Details</span>
        </button>
      ` : `
        <button type="button" class="btn-join-meet btn-view-workshop-details" 
          data-id="${ws.id}"
          data-workshop-id="${ws.workshop_id || ws.id}"
          data-title="${ws.title}" 
          data-subtitle="${subtitleText}" 
          data-price="${priceText}" 
          data-type="${duration}" 
          data-date="${dateText}" 
          data-time="${timeText}" 
          data-img="${img}"
          data-about="${aboutText.replace(/"/g, '&quot;')}"
          data-doctor-name="${speakerName.replace(/"/g, '&quot;')}"
          data-doctor-role="${speakerRole.replace(/"/g, '&quot;')}"
          data-doctor-bio="${speakerBio.replace(/"/g, '&quot;')}"
        >
          <span>View Details</span>
        </button>
      `;

      return `
        <article class="workshop-card" 
          id="ws_${ws.workshop_id || ws.id}" 
          data-id="${ws.id}" 
          data-workshop-id="${ws.workshop_id || ws.id}" 
          data-title="${ws.title}"
          data-subtitle="${subtitleText}"
          data-price="${priceText}"
          data-type="${duration}"
          data-date="${dateText}"
          data-time="${timeText}"
          data-img="${img}"
          data-about="${aboutText.replace(/"/g, '&quot;')}"
          data-doctor-name="${speakerName.replace(/"/g, '&quot;')}"
          data-doctor-role="${speakerRole.replace(/"/g, '&quot;')}"
          data-doctor-bio="${speakerBio.replace(/"/g, '&quot;')}"
          data-attendee="${ws.attendee_type || 'Patient'}"
          data-registered="${isRegistered ? 'true' : 'false'}"
        >
          <div class="workshop-card-img-wrap">
            <img src="${img}" alt="${ws.title}" class="workshop-card-img" />
            ${enrolledChip}
          </div>
          <div class="workshop-card-content">
            <div class="workshop-card-header">
              <h2 class="workshop-title">${ws.title}</h2>
              <p class="workshop-subtitle">${subtitleText}</p>
            </div>

            <div class="workshop-meta-list">
              <div class="workshop-meta-item">
                <span class="meta-icon" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M6 3h12"/><path d="M6 8h12"/><path d="m6 13 8.5 8"/><path d="M6 13h3"/><path d="M9 13c6.667 0 6.667-10 0-10"/>
                  </svg>
                </span>
                <span><strong>${priceText}</strong> (${duration})</span>
              </div>
              <div class="workshop-meta-item">
                <span class="meta-icon" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                  </svg>
                </span>
                <span><strong>${dateText}</strong></span>
              </div>
              <div class="workshop-meta-item">
                <span class="meta-icon" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                </span>
                <span><strong>${timeText}</strong></span>
              </div>
            </div>

            ${actionBtnHtml}
          </div>
        </article>
      `;
    }).join('');

    bindWorkshopCardEvents();
  };

  // ========================================================
  // 4B. RENDER MY WORKSHOPS (Registered Workshops with Meet Links)
  // ========================================================
  // 4B. RENDER MY WORKSHOPS (Dynamically fetched from MySQL workshop_bookings)
  // ========================================================
  const fetchMyWorkshopsFromDB = async () => {
    if (!myWorkshopsSection) return;

    let registered = [];
    let dbFetchSuccessful = false;

    // 1. Fetch live enrolled workshops from database
    try {
      const params = new URLSearchParams();
      params.append('action', 'my_workshops');
      if (cachedPhone) params.append('phone', cachedPhone);
      if (cachedPatientId) params.append('patient_id', cachedPatientId);
      if (cachedPatientObj?.email || cachedUserObj?.email) {
        params.append('email', cachedPatientObj?.email || cachedUserObj?.email);
      }

      const res = await fetch(`../api/workshops.php?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.workshops)) {
          registered = data.workshops;
          dbFetchSuccessful = true;
          // Synchronize localStorage with live DB truth so deleted or phantom registrations are cleared
          try {
            localStorage.setItem('ocayur_registered_workshops', JSON.stringify(registered));
            localStorage.setItem('panchved_registered_workshops', JSON.stringify(registered));
          } catch (e) {}
        }
      }
    } catch (e) {
      console.warn('Could not fetch dynamic My Workshops from DB:', e);
    }

    // 2. Only if the DB fetch failed (offline or network error), fallback to cached local storage
    if (!dbFetchSuccessful) {
      try {
        const storedList = JSON.parse((localStorage.getItem('ocayur_registered_workshops') || localStorage.getItem('panchved_registered_workshops')) || '[]');
        if (Array.isArray(storedList)) {
          registered = storedList;
        }
      } catch (e) {}
    }

    // Populate registeredWorkshopsMap comprehensively
    registeredWorkshopsMap.clear();
    registered.forEach(ws => {
      // Find matching catalog item if any to associate all identifiers
      const matched = loadedWorkshops.find(lw => 
        (lw.id && (lw.id == ws.id || lw.id == ws.workshop_id)) ||
        (lw.workshop_id && (lw.workshop_id == ws.workshop_id || lw.workshop_id == ws.id || lw.workshop_id == ws.ws_code)) ||
        (lw.title && ws.title && lw.title.trim().toLowerCase() === ws.title.trim().toLowerCase())
      );

      if (ws.id && !isNaN(Number(ws.id))) registeredWorkshopsMap.set(Number(ws.id), ws);
      if (ws.workshop_id && !isNaN(Number(ws.workshop_id))) registeredWorkshopsMap.set(Number(ws.workshop_id), ws);
      if (ws.workshop_id) registeredWorkshopsMap.set(String(ws.workshop_id).trim().toLowerCase(), ws);
      if (ws.ws_code) registeredWorkshopsMap.set(String(ws.ws_code).trim().toLowerCase(), ws);
      if (ws.title) registeredWorkshopsMap.set(String(ws.title).trim().toLowerCase(), ws);
      if (ws.workshopTitle) registeredWorkshopsMap.set(String(ws.workshopTitle).trim().toLowerCase(), ws);

      if (matched) {
        if (matched.id) registeredWorkshopsMap.set(Number(matched.id), ws);
        if (matched.workshop_id) {
          if (!isNaN(Number(matched.workshop_id))) registeredWorkshopsMap.set(Number(matched.workshop_id), ws);
          registeredWorkshopsMap.set(String(matched.workshop_id).trim().toLowerCase(), ws);
        }
        if (matched.title) registeredWorkshopsMap.set(String(matched.title).trim().toLowerCase(), ws);
      }
    });

    if (registered.length === 0) {
      myWorkshopsSection.innerHTML = `
        <div class="courses-empty-state" role="status">
          <div class="courses-empty-icon-wrap" aria-hidden="true">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
          </div>
          <h3 class="courses-empty-title">No Registered Workshops Found</h3>
          <p class="courses-empty-desc">You have not enrolled in any live workshops yet. Explore available workshops to join interactive sessions with expert Ayurveda doctors.</p>
          <button type="button" class="courses-empty-action-btn" id="btnBrowseWorkshopsEmpty">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
              <polyline points="10 9 9 9 8 9"></polyline>
            </svg>
            <span>Browse Available Workshops</span>
          </button>
        </div>
      `;
      const btnBrowse = document.getElementById('btnBrowseWorkshopsEmpty');
      if (btnBrowse) {
        btnBrowse.addEventListener('click', (e) => {
          e.preventDefault();
          switchTab('all');
        });
      }
      return;
    }

    myWorkshopsSection.innerHTML = registered.map(ws => {
      // Look up dynamic workshop data from loadedWorkshops catalog
      const matchedWs = loadedWorkshops.find(lw => 
        (lw.id && (lw.id == ws.id || lw.id == ws.workshop_id)) ||
        (lw.workshop_id && (lw.workshop_id == ws.workshop_id || lw.workshop_id == ws.id)) ||
        (lw.title && ws.title && lw.title.trim().toLowerCase() === ws.title.trim().toLowerCase())
      );

      let rawImg = ws.image_url;
      // If image is missing or a legacy static fallback, resolve dynamically from matched catalog item
      if (!rawImg || rawImg.includes('course_ayurveda_herbs.jpg') || rawImg.includes('course_pre_pregnancy.jpg') || rawImg.includes('package-thumb')) {
        if (matchedWs?.image_url) {
          rawImg = matchedWs.image_url;
        }
      }
      if (!rawImg) rawImg = matchedWs?.image_url || 'assets/courses/course_ayurveda_herbs.jpg';
      const img = (rawImg.startsWith('http') || rawImg.startsWith('../')) ? rawImg : '../' + rawImg;

      const priceText = ws.price || ws.fee_formatted || (ws.fee ? `₹${ws.fee}/-` : '₹499/-');
      const dateText = ws.date || ws.formatted_date || '3 September, Wednesday';
      const timeText = ws.time || '8:00 AM';
      const meetLink = ws.meet_link || 'https://meet.google.com/abc-xyz-pqrs';
      const cleanMeet = meetLink.replace(/^https?:\/\//, '');

      const wsTitle = ws.title || matchedWs?.title || 'Ayurveda Workshop';
      const subtitleText = ws.subtitle || matchedWs?.subtitle || '';
      const speakerName = ws.speaker || matchedWs?.speaker || '';
      const speakerRole = ws.speaker_role || matchedWs?.speaker_role || '';
      const speakerBio = ws.speaker_bio || matchedWs?.speaker_bio || '';
      const aboutText = ws.about || matchedWs?.about || subtitleText;

      return `
        <article class="workshop-card" 
          id="my_ws_${ws.workshop_id || ws.id}" 
          data-id="${ws.id}" 
          data-workshop-id="${ws.workshop_id || ws.id}" 
          data-title="${wsTitle}"
          data-subtitle="${subtitleText}"
          data-price="${priceText}"
          data-type="${ws.duration_text || matchedWs?.duration_text || '90 mins'}"
          data-date="${dateText}"
          data-time="${timeText}"
          data-img="${img}"
          data-about="${aboutText.replace(/"/g, '&quot;')}"
          data-doctor-name="${speakerName.replace(/"/g, '&quot;')}"
          data-doctor-role="${speakerRole.replace(/"/g, '&quot;')}"
          data-doctor-bio="${speakerBio.replace(/"/g, '&quot;')}"
          data-registered="true"
        >
          <div class="workshop-card-img-wrap">
            <img src="${img}" alt="${wsTitle}" class="workshop-card-img" onerror="this.onerror=null;this.src='../assets/courses/course_ayurveda_herbs.jpg';" />
            <div class="workshop-enrolled-badge" title="You are registered for this workshop">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              <span>Enrolled</span>
            </div>
          </div>
          <div class="workshop-card-content">
            <div class="workshop-card-header">
              <h2 class="workshop-title">${wsTitle}</h2>
              ${subtitleText ? `<p class="workshop-subtitle">${subtitleText}</p>` : ''}
            </div>

            <div class="workshop-meta-list">
              <div class="workshop-meta-item">
                <span class="meta-icon" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M6 3h12"/><path d="M6 8h12"/><path d="m6 13 8.5 8"/><path d="M6 13h3"/><path d="M9 13c6.667 0 6.667-10 0-10"/>
                  </svg>
                </span>
                <span><strong>${priceText}</strong></span>
              </div>
              <div class="workshop-meta-item">
                <span class="meta-icon" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                  </svg>
                </span>
                <span><strong>${dateText}</strong></span>
              </div>
              <div class="workshop-meta-item">
                <span class="meta-icon" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                </span>
                <span><strong>${timeText}</strong></span>
              </div>
            </div>

            <div class="workshop-meet-link-box">
              <span class="workshop-meet-link-text">${cleanMeet}</span>
              <button type="button" class="btn-copy-meet-mini" data-link="${meetLink}" title="Copy Google Meet link">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
              </button>
            </div>

            <div class="workshop-actions-row" style="display: flex; flex-direction: column; gap: 8px;">
              <button type="button" class="btn-join-meet" data-link="${meetLink}">
                <span>Join with Google Meet</span>
              </button>
              <button type="button" class="btn-view-workshop-details" 
                style="background: #f8fafc; color: #166534; border: 1.5px solid #bbf7d0; border-radius: 8px; padding: 9px 14px; font-weight: 600; font-size: 0.85rem; cursor: pointer; transition: all 0.2s ease; display: inline-flex; align-items: center; justify-content: center; gap: 6px;"
                data-id="${ws.id}"
                data-workshop-id="${ws.workshop_id || ws.id}"
                data-title="${wsTitle}"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
                <span>Enrolled &bull; View Details</span>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    bindMeetLinkEvents();
    bindWorkshopCardEvents();
  };

  // ========================================================
  // 5. FETCH WORKSHOPS DYNAMICALLY FROM DATABASE
  // ========================================================
  const fetchPatientWorkshopsFromDB = async () => {
    try {
      // 1. Fetch catalog first so loadedWorkshops has all latest images and data ready
      const params = new URLSearchParams();
      params.append('action', 'list');
      params.append('attendee_type', 'Patient');
      if (cachedPhone) params.append('phone', cachedPhone);
      if (cachedPatientId) params.append('patient_id', cachedPatientId);
      if (cachedPatientObj?.email || cachedUserObj?.email) {
        params.append('email', cachedPatientObj?.email || cachedUserObj?.email);
      }

      const res = await fetch(`../api/workshops.php?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.workshops)) {
          loadedWorkshops = data.workshops;
        }
      }

      // 2. Fetch registered workshops (this populates registeredWorkshopsMap and renders My Workshops)
      await fetchMyWorkshopsFromDB();

      // 3. Render all workshops list (now registeredWorkshopsMap is fully populated so all enrolled badges and buttons display accurately!)
      renderAllWorkshopsList(loadedWorkshops);
    } catch (err) {
      console.warn('Notice: Error fetching workshops from DB:', err);
      renderAllWorkshopsList(loadedWorkshops.length ? loadedWorkshops : []);
    } finally {
      hidePageLoader();
    }
  };

  // Initial fetch from MySQL DB
  fetchPatientWorkshopsFromDB();
  bindWorkshopCardEvents();

  if (btnBackToWorkshops) {
    btnBackToWorkshops.addEventListener('click', (e) => {
      e.preventDefault();
      switchTab('all');
    });
  }

  if (navCourses) {
    navCourses.addEventListener('click', (e) => {
      if (workshopDetailSection && workshopDetailSection.style.display !== 'none') {
        e.preventDefault();
        switchTab('all');
      }
    });
  }

  // ========================================================
  // 6. REGISTER CTA -> PROCEED TO CHECKOUT (Screens 3 -> 4)
  // ========================================================
  if (btnRegisterWorkshop) {
    btnRegisterWorkshop.addEventListener('click', (e) => {
      e.preventDefault();

      // Guard: Do not allow registration if already registered
      if (isWorkshopRegistered(currentSelectedWorkshop) || currentSelectedWorkshop?.is_registered) {
        showToast('You are already registered for this workshop.', true);
        switchTab('my');
        return;
      }

      const title = detailWorkshopTitle?.textContent.trim() || 'Ayurveda Lifestyle Workshop';
      const date = detailWorkshopDate?.textContent.trim() || '2 September 2026';
      const time = detailWorkshopTime?.textContent.trim() || '08:00 AM';
      const priceText = detailWorkshopPrice?.textContent.trim() || '₹500.00';

      const docName = currentSelectedWorkshop?.speaker || currentSelectedWorkshop?.assign_speaker || currentSelectedWorkshop?.instructor || workshopDoctorName?.textContent.trim() || '';
      const docRole = currentSelectedWorkshop?.speaker_role || workshopDoctorRole?.textContent.trim() || '';

      const patientName = cachedPatientObj?.full_name || cachedUserObj?.full_name || 'Patient';
      const patientEmail = cachedPatientObj?.email || cachedUserObj?.email || '';
      const patientPhone = cachedPatientObj?.phone_number || cachedUserObj?.phone_number || '';

      // Save workshop checkout data into localStorage
      const workshopBooking = {
        isWorkshop: true,
        workshopId: currentSelectedWorkshop?.workshop_id || currentSelectedWorkshop?.id || 'WS-002',
        id: currentSelectedWorkshop?.id || 1,
        workshopTitle: title,
        title: title,
        image_url: currentSelectedWorkshop?.image_url || '',
        doctorName: docName,
        speaker: docName,
        doctorRole: docRole,
        date: date,
        time: time,
        fee: priceText,
        price: currentSelectedWorkshop?.price || currentSelectedWorkshop?.fee || 500,
        patientName: patientName,
        patientEmail: patientEmail,
        patientPhone: patientPhone
      };

      try {
        localStorage.setItem('ocayur_workshop_booking', JSON.stringify(workshopBooking));
        localStorage.setItem('ocayur_checkout_type', 'workshop');
      } catch (err) {
        console.warn('localStorage error', err);
      }

      const originalHtml = btnRegisterWorkshop.innerHTML;
      btnRegisterWorkshop.disabled = true;
      btnRegisterWorkshop.style.opacity = '0.85';
      btnRegisterWorkshop.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" style="animation: spin 0.8s linear infinite;">
          <circle cx="12" cy="12" r="10" stroke="rgba(255,255,255,0.3)"></circle>
          <path d="M12 2a10 10 0 0 1 10 10" stroke="#ffffff"></path>
        </svg>
        <span>Redirecting to Checkout...</span>
      `;

      const wsParam = currentSelectedWorkshop?.workshop_id 
        ? `workshop_id=${encodeURIComponent(currentSelectedWorkshop.workshop_id)}` 
        : (currentSelectedWorkshop?.id ? `id=${encodeURIComponent(currentSelectedWorkshop.id)}` : `title=${encodeURIComponent(title)}`);

      setTimeout(() => {
        btnRegisterWorkshop.disabled = false;
        btnRegisterWorkshop.style.opacity = '1';
        btnRegisterWorkshop.innerHTML = originalHtml;
        window.location.href = `courses-checkout.html?${wsParam}`;
      }, 500);
    });
  }

  // Check URL query parameters and hash on load
  const urlParams = new URLSearchParams(window.location.search);
  const qId = urlParams.get('id') || urlParams.get('workshop_id');
  const qTab = urlParams.get('tab');

  if (qId) {
    fetch(`../api/workshops.php?action=details&id=${encodeURIComponent(qId)}`)
      .then(res => res.json())
      .then(d => {
        if (d.success && d.workshop) {
          showWorkshopDetails(d.workshop);
        }
      })
      .catch(() => {});
  } else if (qTab === 'my' || qTab === 'my-workshops' || window.location.hash === '#my-workshops' || window.location.hash === '#my') {
    switchTab('my');
  } else if (qTab === 'all' || qTab === 'all-workshops' || window.location.hash === '#all-workshops' || window.location.hash === '#all') {
    switchTab('all');
  } else if (window.location.hash === '#details') {
    const firstBtn = document.querySelector('.btn-view-workshop-details');
    if (firstBtn) firstBtn.click();
  }
});
