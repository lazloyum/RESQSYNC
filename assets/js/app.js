
// ─── STATE ────────────────────────────────────────────────────────────────────
let currentScreen = 'home';
let stepIndex = 1;             // 0=Dispatch,1=EnRoute,2=OnScene,3=Returning
let dispatchActive = false;
let isOnline = true;
let isPoorConnection = false;
let isSyncing = false;
let pendingSyncCount = 0;
let bannerTimeout = null;
let poorBannerTimeout = null;
let retryCount = 0;
let retryTimer = null;
let currentFilter = 'all';
let activeIncidentData = null;
let pendingIncomingDispatch = null;

// Trip Ticket & Chart data
let tripTicketData = {};
let chartData = {};
let tripTicketFilled = false;
let chartFilled = false;
let narrativeText = '';

// ─── CONNECTION RELIABILITY ───────────────────────────────────────────────────
const RETRY_MAX = 3;
const RETRY_THRESHOLD_MS = 7000; // treat as offline after 7s no response

function setPoorConnection() {
  if (!isOnline) return;
  isPoorConnection = true;

  const btnPoor = document.getElementById('btnPoorConn');
  if (btnPoor) btnPoor.classList.add('active-poor');

  // Dim wifi icon to indicate weak signal
  const wifiIcon = document.getElementById('wifiIcon');
  if (wifiIcon) wifiIcon.classList.add('poor');

  showPoorBanner('Weak signal detected. Attempting server contact...');
  simulateConnectionTest();
}

function simulateConnectionTest() {
  if (!isPoorConnection) return;

  retryCount = 0;
  runRetryLoop();
}

function runRetryLoop() {
  if (!isPoorConnection) return;

  retryCount++;
  const sub = `Retry attempt ${retryCount} of ${RETRY_MAX} · No server response`;
  showPoorBanner(sub);

  retryTimer = setTimeout(() => {
    if (retryCount >= RETRY_MAX) {
      isPoorConnection = false;
      const btnPoor = document.getElementById('btnPoorConn');
      const wifiIcon = document.getElementById('wifiIcon');
      if (btnPoor) btnPoor.classList.remove('active-poor');
      if (wifiIcon) wifiIcon.classList.remove('poor');
      hidePoorBanner();
      setConnection(false, true); // true = auto-detected
    } else {
      runRetryLoop();
    }
  }, RETRY_THRESHOLD_MS / RETRY_MAX);
}

function showPoorBanner(sub) {
  const banner = document.getElementById('poorBanner');
  const bannerSub = document.getElementById('poorBannerSub');
  if (bannerSub) bannerSub.textContent = sub;
  if (banner) banner.classList.add('show');
}

function hidePoorBanner() {
  const banner = document.getElementById('poorBanner');
  if (banner) banner.classList.remove('show');
}

// ─── AUTH ─────────────────────────────────────────────────────────────────────
const STORAGE_KEYS = {
  loggedIn: 'resqsync_logged_in',
  responderId: 'resqsync_responder_id'
};

function isLoggedIn() {
  return localStorage.getItem(STORAGE_KEYS.loggedIn) === 'true';
}

function saveLoginSession(responderId) {
  localStorage.setItem(STORAGE_KEYS.loggedIn, 'true');
  localStorage.setItem(STORAGE_KEYS.responderId, responderId);
}

function showAppShell() {
  const authScreen = document.getElementById('authScreen');
  const topBanner = document.getElementById('topBanner');
  const bottomNav = document.getElementById('bottomNav');
  const appShell = document.getElementById('appShell');

  if (authScreen) authScreen.classList.add('hidden');
  if (topBanner) topBanner.style.display = '';
  if (bottomNav) bottomNav.style.display = 'flex';
  if (appShell) appShell.classList.remove('hidden');
}

function showLoginScreen() {
  const authScreen = document.getElementById('authScreen');
  const topBanner = document.getElementById('topBanner');
  const bottomNav = document.getElementById('bottomNav');
  const appShell = document.getElementById('appShell');

  if (authScreen) authScreen.classList.remove('hidden');
  if (topBanner) topBanner.style.display = 'none';
  if (bottomNav) bottomNav.style.display = 'none';
  if (appShell) appShell.classList.add('hidden');
}

function applySavedResponder() {
  const savedResponder = localStorage.getItem(STORAGE_KEYS.responderId);
  if (!savedResponder) return;
  const profileName = document.querySelector('.profile-name');
  if (profileName) profileName.textContent = savedResponder;
}

function handleLogin() {
  const userInput = document.getElementById('loginUser');
  const passInput = document.getElementById('loginPass');
  const errorEl = document.getElementById('loginError');

  const responderId = userInput ? userInput.value.trim() : '';
  const password = passInput ? passInput.value.trim() : '';

  if (!responderId || !password) {
    if (errorEl) errorEl.textContent = 'Enter your responder ID and password.';
    return;
  }

  if (errorEl) errorEl.textContent = '';
  saveLoginSession(responderId);
  applySavedResponder();
  showAppShell();
  navTo('home');
}

function initializeAuth() {
  applySavedResponder();
  const userInput = document.getElementById('loginUser');
  const passInput = document.getElementById('loginPass');

  [userInput, passInput].forEach(input => {
    if (!input) return;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleLogin();
    });
  });

  if (isLoggedIn()) {
    showAppShell();
  } else {
    showLoginScreen();
  }
}

// ─── INCIDENT HISTORY ─────────────────────────────────────────────────────────
const incidentHistory = [
  {
    id: 'SMB-VAC-2026-0141',
    type: 'Vehicular Accident',
    category: 'Accident',
    loc: 'Pulong Buhangin, Santa Maria',
    time: 'Today · 07:52 AM',
    status: 'Resolved',
    responder: 'AM',
    summary: '2 victims assisted',
    reporter: 'Brgy. Pulong Buhangin Watchman',
    patientName: 'Juan Santos',
    date: '2026-03-27',
    timeDepart: '07:40',
    timeArrive: '07:52',
    purpose: 'Vehicular Accident Response',
    driver: 'Mario Reyes',
    plate: 'SMB-0012',
    from: 'Santa Maria MDRRMO',
    to: 'Sta. Maria District Hospital',
    contact: '0917 000 1111',
    crew: 'Ana Cruz, Pedro Lim',
    dispatcher: 'Dispatcher Gonzales',
    vitals: 'BP: 110/70 / PR: 88 / RR: 20',
    diagnosis: 'Polytrauma, moderate injuries',
    narrative: 'Responded to MVA involving two vehicles. Two victims with lacerations and possible fractures. Both were stabilized and transported to Sta. Maria District Hospital.',
    notes: 'Two victims with minor to moderate injuries. Both transported to hospital.'
  },
  {
    id: 'SMB-FIRE-2026-0140',
    type: 'Fire Incident',
    category: 'Fire',
    loc: 'Brgy. Guyong, Santa Maria',
    time: 'Yesterday · 08:15 AM',
    status: 'Resolved',
    responder: 'RL',
    summary: '1 family evacuated',
    reporter: 'Concerned Neighbor',
    patientName: 'Dela Torre Family',
    date: '2026-03-26',
    timeDepart: '08:05',
    timeArrive: '08:15',
    purpose: 'Fire Evacuation Assistance',
    driver: 'Ramon Luna',
    plate: 'SMB-0013',
    from: 'Santa Maria MDRRMO',
    to: 'Brgy. Guyong',
    contact: '0928 111 2222',
    crew: 'Cris Bautista, Len Santos',
    dispatcher: 'Dispatcher Ramos',
    vitals: '—',
    diagnosis: 'No injuries sustained',
    narrative: 'Family of 5 safely evacuated from burning structure. No casualties. Coordinated with BFP on scene.',
    notes: 'Single family evacuated safely. No casualties. Structural damage to one room.'
  },
  {
    id: 'SMB-MED-2026-0139',
    type: 'Collapse / Fainting',
    category: 'Medical',
    loc: 'Catmon, Santa Maria',
    time: 'Yesterday · 03:41 PM',
    status: 'Resolved',
    responder: 'JD',
    summary: 'Patient recovered onsite',
    reporter: 'Bystander',
    patientName: 'Maria Castillo',
    date: '2026-03-26',
    timeDepart: '15:30',
    timeArrive: '15:41',
    purpose: 'Medical Response – Fainting',
    driver: 'Mario Reyes',
    plate: 'SMB-0012',
    from: 'Santa Maria MDRRMO',
    to: 'Catmon Barangay Health Center',
    contact: '0917 333 4444',
    crew: 'Janjan Dela Cruz',
    dispatcher: 'Dispatcher Gonzales',
    vitals: 'BP: 90/60 / PR: 56 / RR: 16',
    diagnosis: 'Vasovagal syncope',
    narrative: 'Patient found unconscious on street. BLS applied. Patient regained consciousness within 3 minutes. Vitals stabilized. No transport needed.',
    notes: 'Patient regained consciousness on-site. Vitals stable. No hospital transport needed.'
  },
  {
    id: 'SMB-MED-2026-0138',
    type: 'Cardiac Complaint',
    category: 'Medical',
    loc: 'San Jose, Santa Maria',
    time: '2 days ago · 11:22 AM',
    status: 'Resolved',
    responder: 'JD',
    summary: 'Transported to hospital',
    reporter: 'Family member · 0927 881 2234',
    patientName: 'Roberto Mendoza',
    date: '2026-03-25',
    timeDepart: '11:10',
    timeArrive: '11:22',
    purpose: 'Cardiac Emergency',
    driver: 'Mario Reyes',
    plate: 'SMB-0012',
    from: 'San Jose, Santa Maria',
    to: 'Sta. Maria District Hospital',
    contact: '0927 881 2234',
    crew: 'Janjan Dela Cruz, Ana Cruz',
    dispatcher: 'Dispatcher Ramos',
    vitals: 'BP: 160/100 / PR: 110 / RR: 24',
    diagnosis: 'Acute MI – suspected',
    narrative: 'Patient complained of crushing chest pain radiating to left arm. CPR administered for 2 cycles. ROSC achieved. Transported urgently to hospital.',
    notes: 'Patient complained of chest pain. CPR applied. Successfully transported for further care.'
  },
  {
    id: 'SMB-ACC-2026-0137',
    type: 'Drowning / Near-Drowning',
    category: 'Accident',
    loc: 'Pulong Yantok, Santa Maria',
    time: '3 days ago · 04:05 PM',
    status: 'Resolved',
    responder: 'AM',
    summary: 'Victim recovered alive',
    reporter: 'Barangay Tanod',
    patientName: 'Child – unknown',
    date: '2026-03-24',
    timeDepart: '15:50',
    timeArrive: '16:05',
    purpose: 'Drowning Response',
    driver: 'Ramon Luna',
    plate: 'SMB-0013',
    from: 'Santa Maria MDRRMO',
    to: 'Sta. Maria District Hospital',
    contact: '0922 555 6666',
    crew: 'Ana Cruz',
    dispatcher: 'Dispatcher Gonzales',
    vitals: 'BP: 80/50 / PR: 40 / RR: 8',
    diagnosis: 'Near-drowning, respiratory compromise',
    narrative: 'Child recovered from irrigation canal. Unconscious on arrival. BLS applied. Spontaneous breathing returned after 4 minutes. Transported to hospital.',
    notes: 'Child recovered from irrigation canal. BLS applied onsite. Transferred to hospital.'
  }
];

// ─── RENDER INCIDENTS LIST ────────────────────────────────────────────────────
function renderIncidentsList() {
  const container = document.getElementById('incidentsList');
  if (!container) return;

  const filtered = incidentHistory.filter(inc => {
    if (currentFilter === 'all') return true;
    if (currentFilter === 'pending') return inc.status === 'Pending Sync';
    if (currentFilter === 'Resolved') return inc.status === 'Resolved';
    return inc.category === currentFilter || inc.type.toLowerCase().includes(currentFilter.toLowerCase());
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding: 40px 20px; color: var(--text-3);">
        <div style="font-size: 32px; margin-bottom: 10px;">📭</div>
        <div style="font-size: 13px; font-weight: 600;">No incidents found</div>
      </div>`;
    return;
  }

  container.innerHTML = filtered.map(inc => {
    const badgeClass = inc.status === 'Resolved'
      ? 'badge-done'
      : inc.status === 'Pending Sync'
        ? 'badge-pending'
        : inc.status === 'Active'
          ? 'badge-high'
          : 'badge-med';

    const isNew = inc._new ? 'new-entry' : '';

    return `
      <div class="inc-card ${isNew}" onclick="openIncidentDetail('${inc.id}')">
        <div class="inc-top">
          <div class="inc-type">${inc.type}</div>
          <div class="inc-badge ${badgeClass}">${inc.status}</div>
        </div>
        <div class="inc-loc">📍 ${inc.loc}</div>
        <div class="inc-footer">
          <div class="inc-time">${inc.time}</div>
          <div class="inc-responder">
            <div class="mini-avatar">${inc.responder}</div>
            <span>${inc.summary}</span>
          </div>
        </div>
      </div>`;
  }).join('');

  incidentHistory.forEach(i => delete i._new);
}

// ─── INCIDENT DETAIL MODAL ────────────────────────────────────────────────────
function openIncidentDetail(id) {
  const inc = incidentHistory.find(i => i.id === id);
  if (!inc) return;

  const modal = document.getElementById('modal');
  const modalBody = document.getElementById('modalBody');
  const actions = document.getElementById('modalActions');
  if (!modal || !modalBody || !actions) return;

  const badgeClass = inc.status === 'Resolved'
    ? 'badge-done'
    : inc.status === 'Pending Sync'
      ? 'badge-pending'
      : 'badge-high';

  modalBody.innerHTML = `
    <div style="padding: 0 20px 16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <div style="font-size:18px; font-weight:700; color:var(--text-1); letter-spacing:-0.4px;">${inc.type}</div>
        <div class="inc-badge ${badgeClass}">${inc.status}</div>
      </div>
      <div style="font-size:12px; color:var(--text-3); font-weight:500;">📍 ${inc.loc}</div>
    </div>

    <div class="inc-detail-section">
      <div class="inc-detail-label">Incident Code</div>
      <div class="inc-detail-value">${inc.id}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">Date &amp; Time of Departure</div>
      <div class="inc-detail-value">${inc.date || '—'} · ${inc.timeDepart ? formatTime12(inc.timeDepart) : '—'}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">Time of Arrival</div>
      <div class="inc-detail-value">${inc.timeArrive ? formatTime12(inc.timeArrive) : '—'}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">Case / Purpose</div>
      <div class="inc-detail-value">${inc.purpose || inc.type}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">Patient Name</div>
      <div class="inc-detail-value">${inc.patientName || '—'}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">Contact Number</div>
      <div class="inc-detail-value">${inc.contact || '—'}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">From → To</div>
      <div class="inc-detail-value">${inc.from || '—'} → ${inc.to || '—'}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">Driver · Ambulance</div>
      <div class="inc-detail-value">${inc.driver || '—'} · ${inc.plate || '—'}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">Crew</div>
      <div class="inc-detail-value">${inc.crew || '—'}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">Dispatcher</div>
      <div class="inc-detail-value">${inc.dispatcher || '—'}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">Vitals on Scene</div>
      <div class="inc-detail-value">${inc.vitals || '—'}</div>
    </div>
    <div class="inc-detail-section">
      <div class="inc-detail-label">Diagnosis / Impression</div>
      <div class="inc-detail-value">${inc.diagnosis || '—'}</div>
    </div>
    <div class="inc-detail-section" style="border-bottom:none;">
      <div class="inc-detail-label">Narrative Report</div>
      <div class="inc-detail-value" style="line-height:1.6;">${inc.narrative || inc.notes || '—'}</div>
    </div>
  `;

actions.innerHTML = `
  <button class="btn-secondary" onclick="viewHistoryTripTicket('${inc.id}')">Trip Ticket</button>
  <button class="btn-secondary" onclick="viewHistoryChart('${inc.id}')">Patient Chart</button>
  <button class="btn-primary" onclick="closeModal()">Close</button>
`;  modal.classList.add('open');
}

function formatTime12(timeStr) {
  if (!timeStr) return '—';
  const [h, m] = timeStr.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

// ─── NAV ──────────────────────────────────────────────────────────────────────
function navTo(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const screen = document.getElementById('screen-' + name);
  if (screen) screen.classList.add('active');

  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navItem = document.getElementById('nav-' + name);
  if (navItem) navItem.classList.add('active');

  currentScreen = name;
  closeModal();
  resetScroll(name);

  if (name === 'incidents') renderIncidentsList();
}

function resetScroll(name) {
  const map = { home: 'homeScroll', incidents: 'incidentsScroll', profile: 'profileScroll' };
  const target = document.getElementById(map[name]);
  if (target) target.scrollTop = 0;
}

function filterSel(button, filterKey) {
  document.querySelectorAll('.filter-chip').forEach(chip => chip.classList.remove('sel'));
  if (button) button.classList.add('sel');
  currentFilter = filterKey;
  renderIncidentsList();
}

// ─── DISPATCH ─────────────────────────────────────────────────────────────────
const dispatchPool = [
  {
    type: 'Medical Emergency',
    priority: 'High',
    loc: 'Poblacion, Santa Maria, Bulacan',
    code: 'SMB-MED-2026-0142',
    category: 'Medical'
  },
  {
    type: 'Vehicular Accident',
    priority: 'High',
    loc: 'Bagbaguin, Santa Maria, Bulacan',
    code: 'SMB-VAC-2026-0143',
    category: 'Accident'
  },
  {
    type: 'Patient Transport',
    priority: 'Low',
    loc: 'Lias, Santa Maria, Bulacan',
    code: 'SMB-TRN-2026-0144',
    category: 'Medical'
  }
];

let dispatchPoolIndex = 0;

function triggerIncomingDispatch() {
  if (!isOnline) {
    openModal('offlineDispatchBlocked');
    return;
  }

  if (dispatchActive) {
    openModal('alreadyActive');
    return;
  }

  const dispatch = dispatchPool[dispatchPoolIndex % dispatchPool.length];

  pendingIncomingDispatch = {
    ...dispatch,
    dispatcherDetails: {
      patientName: '',
      address: '',
      contact: '',
      complaint: '',
      dispatcher: 'Dispatcher Gonzales'
    }
  };

  openModal('incomingDispatch');
}

function viewIncomingDispatch() {
  closeModal();
  startDispatch();
}
function viewHistoryTripTicket(id) {
  const inc = incidentHistory.find(i => i.id === id);
  if (!inc) return;

  alert(
    `TRIP TICKET\n\n` +
    `Patient: ${inc.patientName || '—'}\n` +
    `Date: ${inc.date || '—'}\n` +
    `Depart: ${inc.timeDepart || '—'}\n` +
    `Arrive: ${inc.timeArrive || '—'}\n` +
    `From: ${inc.from || '—'}\n` +
    `To: ${inc.to || '—'}\n` +
    `Driver: ${inc.driver || '—'}\n` +
    `Crew: ${inc.crew || '—'}\n` +
    `Dispatcher: ${inc.dispatcher || '—'}`
  );
}

function viewHistoryChart(id) {
  const inc = incidentHistory.find(i => i.id === id);
  if (!inc) return;

  alert(
    `PATIENT CHART\n\n` +
    `Patient: ${inc.patientName || '—'}\n` +
    `Diagnosis: ${inc.diagnosis || '—'}\n` +
    `Vitals: ${inc.vitals || '—'}\n` +
    `Narrative: ${inc.narrative || '—'}`
  );
}


function startDispatch() {
  dispatchActive = true;
  stepIndex = 1;

  let dispatch;

  if (pendingIncomingDispatch) {
    dispatch = { ...pendingIncomingDispatch };
    pendingIncomingDispatch = null;
    dispatchPoolIndex++;
  } else {
    dispatch = dispatchPool[dispatchPoolIndex % dispatchPool.length];
    dispatchPoolIndex++;
  }

  activeIncidentData = { ...dispatch };

  tripTicketData = {};
  chartData = {};
  tripTicketFilled = false;
  chartFilled = false;
  narrativeText = '';

  const narrativeInput = document.getElementById('narrativeInput');
  if (narrativeInput) narrativeInput.value = '';
  updateNarrativeCount();

  const today = new Date().toISOString().split('T')[0];

  document.getElementById('tt_date').value = today;
  document.getElementById('tt_case').value = dispatch.type;
  document.getElementById('tt_priority').value = dispatch.priority;
  document.getElementById('tt_from').value = 'Santa Maria MDRRMO';
  document.getElementById('tt_to').value = dispatch.loc;

  // dispatcher-given details
  document.getElementById('tt_patientName').value = dispatch.dispatcherDetails?.patientName || '';
  document.getElementById('tt_address').value = dispatch.dispatcherDetails?.address || '';
  document.getElementById('tt_contact').value = dispatch.dispatcherDetails?.contact || '';
  document.getElementById('tt_dispatcher').value = dispatch.dispatcherDetails?.dispatcher || '';

  document.getElementById('ch_name').value = dispatch.dispatcherDetails?.patientName || '';
  document.getElementById('ch_complaint').value = dispatch.dispatcherDetails?.complaint || '';

  const activeIncidentType = document.getElementById('activeIncidentType');
  const activeIncidentLoc = document.getElementById('activeIncidentLoc');
  const priorityPill = document.getElementById('activePriorityPill');

  if (activeIncidentType) activeIncidentType.textContent = dispatch.type;
  if (activeIncidentLoc) activeIncidentLoc.textContent = '📍 ' + dispatch.loc;

  if (priorityPill) {
    if (dispatch.priority === 'High') {
      priorityPill.textContent = '⚡ High';
      priorityPill.style.background = '';
    } else {
      priorityPill.textContent = '🟢 Low';
      priorityPill.style.background = 'rgba(29,185,84,0.22)';
    }
  }

  document.getElementById('waitingWrap').classList.add('hidden');
  document.getElementById('activeDispatchSection').classList.remove('hidden');
  document.getElementById('profileActiveCount').textContent = '1';

  renderSteps();
  updateNextButton();
  updateTripTicketPreview();
  updateChartPreview();
  updateSyncUI();
  updateDispatchButtonState();
  closeModal();

  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  document.getElementById('tt_timeDepart').value = `${hh}:${mm}`;

  navTo('home');
  document.getElementById('homeScroll').scrollTop = 0;
}

// ─── STEP PROGRESSION ─────────────────────────────────────────────────────────
function renderSteps() {
  const dots = document.querySelectorAll('#stepRow .step-dot');
  const lines = document.querySelectorAll('#stepRow .step-line');
  const stepNames = ['Dispatch', 'En Route', 'On Scene', 'Returning'];

  dots.forEach((dot, i) => {
    dot.classList.remove('done', 'current');
    const circle = dot.querySelector('.step-circle');
    const name = dot.querySelector('.step-name');
    if (name) name.textContent = stepNames[i];

    if (i < stepIndex) {
      dot.classList.add('done');
      if (circle) circle.textContent = '✓';
    } else if (i === stepIndex) {
      dot.classList.add('current');
      if (circle) circle.textContent = i + 1;
    } else {
      if (circle) circle.textContent = i + 1;
    }
  });

  lines.forEach((line, i) => {
    line.classList.toggle('done', i < stepIndex);
  });
}

function updateNextButton() {
  const btn = document.getElementById('nextStatusBtn');
  const returningBtn = document.getElementById('returningBtn');
  if (!btn || !returningBtn) return;

  if (stepIndex === 1) {
    btn.textContent = 'Mark as On Scene';
    btn.style.display = '';
    returningBtn.style.display = 'none';
  } else if (stepIndex === 2) {
    btn.style.display = 'none';
    returningBtn.style.display = '';
  } else if (stepIndex >= 3) {
    btn.style.display = 'none';
    returningBtn.style.display = 'none';
  }
}

function advanceStep() {
  if (!dispatchActive) return;

  if (stepIndex === 1) {
    stepIndex = 2;
    renderSteps();
    updateNextButton();
    registerChange('Arrived on scene');

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

    if (!document.getElementById('tt_timeArrive').value) {
      document.getElementById('tt_timeArrive').value = `${hh}:${mm}`;
    }
  }
}


function markReturning() {
  if (!dispatchActive) return;
  stepIndex = 3;
  renderSteps();
  updateNextButton();
  registerChange('Returning to base — responder now available');

  setTimeout(() => {
    openModal('returningConfirm');
  }, 400);
}

// ─── TRIP TICKET ──────────────────────────────────────────────────────────────
function openTripTicketModal() {
  const modal = document.getElementById('tripTicketModal');
  if (modal) modal.classList.add('open');
}

function closeTripTicketModal() {
  const modal = document.getElementById('tripTicketModal');
  if (modal) modal.classList.remove('open');
}

function saveTripTicket() {
  const data = {
    date: document.getElementById('tt_date').value.trim(),
    timeDepart: document.getElementById('tt_timeDepart').value.trim(),
    timeArrive: document.getElementById('tt_timeArrive').value.trim(),
    case: document.getElementById('tt_case').value.trim(),
    priority: document.getElementById('tt_priority').value.trim(),
    plate: document.getElementById('tt_plate').value.trim(),
    from: document.getElementById('tt_from').value.trim(),
    to: document.getElementById('tt_to').value.trim(),
    patientName: document.getElementById('tt_patientName').value.trim(),
    address: document.getElementById('tt_address').value.trim(),
    contact: document.getElementById('tt_contact').value.trim(),
    driver: document.getElementById('tt_driver').value.trim(),
    crew: document.getElementById('tt_crew').value.trim(),
    dispatcher: document.getElementById('tt_dispatcher').value.trim()
  };

  const requiredFields = [
    ['tt_patientName', data.patientName, 'Patient Name'],
    ['tt_address', data.address, 'Address'],
    ['tt_contact', data.contact, 'Contact Number'],
    ['tt_driver', data.driver, 'Driver'],
    ['tt_crew', data.crew, 'Crew Members'],
    ['tt_dispatcher', data.dispatcher, 'Dispatcher']
  ];

  const firstMissing = requiredFields.find(field => !field[1]);
  if (firstMissing) {
    alert(`${firstMissing[2]} is required.`);
    document.getElementById(firstMissing[0]).focus();
    return;
  }

  tripTicketData = data;
  tripTicketFilled = true;
  updateTripTicketPreview();
  registerChange('Trip ticket saved');
  closeTripTicketModal();
}

// ─── PATIENT CHART ────────────────────────────────────────────────────────────
function openChartModal() {
  const modal = document.getElementById('chartModal');
  if (modal) modal.classList.add('open');
}

function closeChartModal() {
  const modal = document.getElementById('chartModal');
  if (modal) modal.classList.remove('open');
}

function saveChart() {
  const data = {
    name: document.getElementById('ch_name').value.trim(),
    age: document.getElementById('ch_age').value.trim(),
    sex: document.getElementById('ch_sex').value.trim(),
    complaint: document.getElementById('ch_complaint').value.trim(),
    diagnosis: document.getElementById('ch_diagnosis').value.trim(),
    bp: document.getElementById('ch_bp').value.trim(),
    pr: document.getElementById('ch_pr').value.trim(),
    rr: document.getElementById('ch_rr').value.trim(),
    o2: document.getElementById('ch_o2').value.trim(),
    temp: document.getElementById('ch_temp').value.trim(),
    gcs: document.getElementById('ch_gcs').value.trim(),
    treatment: document.getElementById('ch_treatment').value.trim(),
    response: document.getElementById('ch_response').value.trim(),
    disposition: document.getElementById('ch_disposition').value.trim()
  };

  const requiredFields = [
    ['ch_name', data.name, 'Patient Name'],
    ['ch_complaint', data.complaint, 'Chief Complaint'],
    ['ch_diagnosis', data.diagnosis, 'Diagnosis'],
    ['ch_bp', data.bp, 'Blood Pressure'],
    ['ch_pr', data.pr, 'Pulse Rate'],
    ['ch_rr', data.rr, 'Respiratory Rate'],
    ['ch_treatment', data.treatment, 'Treatment Given'],
    ['ch_disposition', data.disposition, 'Disposition']
  ];

  const firstMissing = requiredFields.find(field => !field[1]);
  if (firstMissing) {
    alert(`${firstMissing[2]} is required.`);
    document.getElementById(firstMissing[0]).focus();
    return;
  }

  chartData = data;
  chartFilled = true;
  updateChartPreview();
  registerChange('Patient chart saved');
  closeChartModal();
}

function updateChartPreview() {
  const previewName = document.getElementById('chartPreviewName');
  const previewCase = document.getElementById('chartPreviewCase');
  const previewDx = document.getElementById('chartPreviewDx');
  const previewVitals = document.getElementById('chartPreviewVitals');
  const mockStamp = document.getElementById('chartMockStamp');

  if (previewName) previewName.textContent = chartData.name || '—';
  if (previewCase) previewCase.textContent = chartData.complaint || '—';
  if (previewDx) previewDx.textContent = chartData.diagnosis || '—';

  const vitalsStr = [
    chartData.bp ? `BP: ${chartData.bp}` : 'BP: —',
    chartData.pr ? `PR: ${chartData.pr}` : 'PR: —',
    chartData.rr ? `RR: ${chartData.rr}` : 'RR: —'
  ].join(' / ');

  if (previewVitals) previewVitals.textContent = vitalsStr;

  if (mockStamp) {
    if (chartFilled) {
      mockStamp.textContent = '✓ CHART FILLED';
      mockStamp.style.display = 'block';
    } else {
      mockStamp.style.display = 'none';
    }
  }
}

// ─── NARRATIVE REPORT ─────────────────────────────────────────────────────────
function onNarrativeChange() {
  const input = document.getElementById('narrativeInput');
  narrativeText = input ? input.value : '';
  updateNarrativeCount();
  registerChange('Narrative updated');
}
function updateTripTicketPreview() {
  const titleEl = document.getElementById('tripTicketPreviewTitle');
  const subEl = document.getElementById('tripTicketPreviewSub');
  const statusEl = document.getElementById('tripTicketStatusText');
  if (!titleEl || !subEl || !statusEl) return;

  if (tripTicketFilled && tripTicketData.patientName) {
    titleEl.textContent = `Trip Ticket — ${tripTicketData.patientName}`;
    subEl.textContent = `${tripTicketData.case || '—'} · ${tripTicketData.from || '—'} → ${tripTicketData.to || '—'}`;
    statusEl.textContent = '✓ Filled';
    statusEl.style.color = 'var(--green)';
  } else {
    titleEl.textContent = 'Trip Ticket — Required';
    subEl.textContent = 'Fill in patient, transport, crew, and dispatcher details.';
    statusEl.textContent = 'Required';
    statusEl.style.color = '#B56A00';
  }
}

function updateNarrativeCount() {
  const input = document.getElementById('narrativeInput');
  const count = document.getElementById('narrativeCount');
  if (!input || !count) return;
  count.textContent = input.value.length + ' characters';
}

// ─── RETURNING TO BASE ────────────────────────────────────────────────────────
function confirmReturnToBase() {
  if (!activeIncidentData) return;

  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-PH', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }) + ' · Today';

  const today = now.toISOString().split('T')[0];

  const newEntry = {
    id: activeIncidentData.code,
    type: activeIncidentData.type,
    category: activeIncidentData.category,
    loc: activeIncidentData.loc,
    time: timeStr,
    status: isOnline ? 'Resolved' : 'Pending Sync',
    responder: 'JD',
    summary: isOnline ? 'Response completed' : 'Pending sync',
    reporter: '—',
    patientName: tripTicketData.patientName || chartData.name || '—',
    date: tripTicketData.date || today,
    timeDepart: tripTicketData.timeDepart || '—',
    timeArrive: tripTicketData.timeArrive || '—',
    purpose: tripTicketData.case || activeIncidentData.type,
    driver: tripTicketData.driver || '—',
    plate: tripTicketData.plate || '—',
    from: tripTicketData.from || 'Santa Maria MDRRMO',
    to: tripTicketData.to || activeIncidentData.loc,
    contact: tripTicketData.contact || '—',
    crew: tripTicketData.crew || '—',
    dispatcher: tripTicketData.dispatcher || '—',
    vitals: chartData.bp
      ? `BP: ${chartData.bp} / PR: ${chartData.pr || '—'} / RR: ${chartData.rr || '—'}`
      : '—',
    diagnosis: chartData.diagnosis || '—',
    narrative: narrativeText || '—',
    notes: narrativeText || 'Response completed.',
    _new: true
  };

  incidentHistory.unshift(newEntry);

  const totalEl = document.getElementById('profileTotalCount');
  if (totalEl) totalEl.textContent = String(parseInt(totalEl.textContent || '0', 10) + 1);

  registerChange('Returned to base · Responder now available');
  closeModal();

  setTimeout(() => {
    resetToWaitingState();
    navTo('home');
  }, 250);
}

function resetToWaitingState() {
  dispatchActive = false;
  stepIndex = 1;
  activeIncidentData = null;
  pendingIncomingDispatch = null;

  tripTicketData = {};
  chartData = {};
  tripTicketFilled = false;
  chartFilled = false;
  narrativeText = '';

  const activeDispatchSection = document.getElementById('activeDispatchSection');
  const waitingWrap = document.getElementById('waitingWrap');
  const profileActiveCount = document.getElementById('profileActiveCount');
  const narrativeInput = document.getElementById('narrativeInput');

  if (activeDispatchSection) activeDispatchSection.classList.add('hidden');
  if (waitingWrap) waitingWrap.classList.remove('hidden');
  if (profileActiveCount) profileActiveCount.textContent = '0';
  if (narrativeInput) narrativeInput.value = '';

  renderSteps();
  updateNextButton();
  updateSyncUI();
  updateWaitingStateUI();
  updateDispatchButtonState();
  updateChartPreview();
  updateTripTicketPreview();
  updateNarrativeCount();
}

// ─── MODALS ───────────────────────────────────────────────────────────────────
function openModal(type) {
  const modal = document.getElementById('modal');
  const modalBody = document.getElementById('modalBody');
  const actions = document.getElementById('modalActions');
  if (!modal || !modalBody || !actions) return;

  actions.innerHTML = '';
  modalBody.innerHTML = `
    <div class="modal-icon" id="modalIcon"></div>
    <div class="modal-title" id="modalTitle"></div>
    <div class="modal-sub" id="modalSub"></div>
  `;

  const icon = document.getElementById('modalIcon');
  const title = document.getElementById('modalTitle');
  const sub = document.getElementById('modalSub');
  if (!icon || !title || !sub) return;

  if (type === 'incomingDispatch') {
    const dispatch = pendingIncomingDispatch;
    if (!dispatch) return;

    icon.textContent = '🚨';
    title.textContent = 'Incoming Dispatch';
    sub.innerHTML = `
      <div style="text-align:left; margin-top:8px;">
        <div style="font-size:16px; font-weight:700; color:var(--text-1); margin-bottom:6px;">
          ${dispatch.type}
        </div>
        <div style="font-size:12px; color:var(--text-2); margin-bottom:4px;">
          Priority: ${dispatch.priority}
        </div>
        <div style="font-size:12px; color:var(--text-2); margin-bottom:4px;">
          📍 ${dispatch.loc}
        </div>
        <div style="font-size:12px; color:var(--text-2);">
          Code: ${dispatch.code}
        </div>
      </div>
    `;
    actions.innerHTML = `
      <button class="btn-primary" onclick="viewIncomingDispatch()">View</button>
    `;
  } else if (type === 'offlineDispatchBlocked') {
    icon.textContent = '📴';
    title.textContent = 'Cannot Receive Dispatch Offline';
    sub.textContent = 'New dispatch requests cannot be received while the device is offline. Go online to receive dispatches.';
    actions.innerHTML = `<button class="btn-primary" onclick="closeModal()">Okay</button>`;
  } else if (type === 'alreadyActive') {
    icon.textContent = '🚑';
    title.textContent = 'Dispatch Already Active';
    sub.textContent = 'Return to base first before receiving another dispatch.';
    actions.innerHTML = `<button class="btn-primary" onclick="closeModal()">Okay</button>`;
  } else if (type === 'returningConfirm') {
    icon.textContent = '🏠';
    title.textContent = 'Returning to Base';
    sub.textContent = 'Confirm that the ambulance is now returning. This will mark the incident as resolved and set your status to available.';
    actions.innerHTML = `
      <button class="btn-primary" onclick="confirmReturnToBase()">Confirm Return</button>
      <button class="btn-secondary" onclick="closeModal()">Cancel</button>
    `;
  }

  modal.classList.add('open');
}

function closeModal() {
  const modal = document.getElementById('modal');
  if (modal) modal.classList.remove('open');
}

// ─── CONNECTION ───────────────────────────────────────────────────────────────
function setConnection(online, autoDetected = false) {
  const wasOffline = !isOnline;
  isOnline = online;
  isPoorConnection = false;

  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }

  retryCount = 0;

  const btnPoorConn = document.getElementById('btnPoorConn');
  const wifiIcon = document.getElementById('wifiIcon');
  const signalIcon = document.getElementById('signalIcon');
  const extChip = document.getElementById('externalDemoChip');
  const extChipText = document.getElementById('externalDemoChipText');
  const btnOnline = document.getElementById('btnOnline');
  const btnOffline = document.getElementById('btnOffline');

  if (btnPoorConn) btnPoorConn.classList.remove('active-poor');
  if (wifiIcon) wifiIcon.classList.remove('poor');
  hidePoorBanner();

  if (online) {
    if (extChip) extChip.className = 'status-chip online';
    if (extChipText) extChipText.textContent = 'Online';
    if (btnOnline) btnOnline.classList.add('active-online');
    if (btnOffline) btnOffline.classList.remove('active-offline');
    if (wifiIcon) wifiIcon.classList.remove('off');
    if (signalIcon) signalIcon.classList.remove('off');

    if (wasOffline) {
      showTopBanner('online-temporary');
    } else {
      showTopBanner('hide');
    }

    if (pendingSyncCount > 0) {
      isSyncing = true;
      updateSyncUI('Connection restored · Syncing offline records to server...');
      setTimeout(() => {
        isSyncing = false;
        pendingSyncCount = 0;
        updateSyncUI('All offline records synced successfully.');
        syncPendingHistoryEntries();
      }, 1400);
    } else {
      updateSyncUI();
    }
  } else {
    if (extChip) extChip.className = 'status-chip offline';
    if (extChipText) extChipText.textContent = autoDetected ? 'Auto-Offline' : 'Offline';
    if (btnOffline) btnOffline.classList.add('active-offline');
    if (btnOnline) btnOnline.classList.remove('active-online');
    if (wifiIcon) wifiIcon.classList.add('off');
    if (signalIcon) signalIcon.classList.add('off');
    isSyncing = false;
    showTopBanner(autoDetected ? 'auto-offline' : 'offline');
    updateSyncUI();
  }

  updateWaitingStateUI();
  updateOnlineDot();
  updateDispatchButtonState();
}

function showTopBanner(mode) {
  const topBanner = document.getElementById('topBanner');
  const bannerTitle = document.getElementById('bannerTitle');
  const bannerSub = document.getElementById('bannerSub');
  const connectionChip = document.getElementById('connectionChip');
  const connectionChipText = document.getElementById('connectionChipText');

  if (!topBanner || !bannerTitle || !bannerSub || !connectionChip || !connectionChipText) return;

  clearTimeout(bannerTimeout);

  if (mode === 'offline') {
    bannerTitle.textContent = 'Offline Mode';
    bannerSub.textContent = 'Cannot receive dispatch while offline.';
    connectionChip.className = 'status-chip offline';
    connectionChipText.textContent = 'Offline';
    topBanner.classList.add('show');
  } else if (mode === 'auto-offline') {
    bannerTitle.textContent = 'Connection Lost';
    bannerSub.textContent = 'No server response after retries. Switched to offline mode automatically.';
    connectionChip.className = 'status-chip offline';
    connectionChipText.textContent = 'Auto-Offline';
    topBanner.classList.add('show');
  } else if (mode === 'online-temporary') {
    bannerTitle.textContent = 'Now Online';
    bannerSub.textContent = 'Connection restored. Refreshing dispatch status...';
    connectionChip.className = 'status-chip online';
    connectionChipText.textContent = 'Online';
    topBanner.classList.add('show');
    bannerTimeout = setTimeout(() => {
      if (isOnline) topBanner.classList.remove('show');
    }, 2000);
  } else {
    topBanner.classList.remove('show');
  }
}

function updateWaitingStateUI() {
  const waitingStatusBadge = document.getElementById('waitingStatusBadge');
  const waitingStateTitle = document.getElementById('waitingStateTitle');
  const waitingStateSub = document.getElementById('waitingStateSub');
  const waitingIcon = document.getElementById('waitingIcon');
  const waitingCardTitle = document.getElementById('waitingCardTitle');
  const waitingCardSub = document.getElementById('waitingCardSub');
  const waitingBadge = document.getElementById('waitingBadge');
  const waitingBadgeText = document.getElementById('waitingBadgeText');

  if (
    !waitingStatusBadge ||
    !waitingStateTitle ||
    !waitingStateSub ||
    !waitingIcon ||
    !waitingCardTitle ||
    !waitingCardSub ||
    !waitingBadge ||
    !waitingBadgeText
  ) return;

  if (isOnline) {
    waitingStatusBadge.textContent = '✔ Available';
    waitingStatusBadge.style.background = 'rgba(29,185,84,0.22)';
    waitingStateTitle.textContent = 'Waiting for Dispatch';
    waitingStateSub.textContent = '📍 Monitoring incoming rescue requests';
    waitingIcon.textContent = '📡';
    waitingCardTitle.textContent = 'Waiting for Dispatch';
    waitingCardSub.textContent = 'Monitoring incoming rescue requests.';
    waitingBadge.style.background = 'rgba(29,185,84,0.10)';
    waitingBadge.style.color = '#158A3C';
    waitingBadge.style.borderColor = 'rgba(29,185,84,0.18)';
    waitingBadgeText.textContent = 'Ready to receive dispatch';
  } else {
    waitingStatusBadge.textContent = 'Offline';
    waitingStatusBadge.style.background = 'rgba(245,166,35,0.22)';
    waitingStateTitle.textContent = 'Offline Mode';
    waitingStateSub.textContent = '📍 Cannot receive dispatch while offline';
    waitingIcon.textContent = '📴';
    waitingCardTitle.textContent = 'Offline Mode';
    waitingCardSub.textContent = 'Dispatch unavailable until connection is restored.';
    waitingBadge.style.background = 'rgba(245,166,35,0.15)';
    waitingBadge.style.color = '#B56A00';
    waitingBadge.style.borderColor = 'rgba(245,166,35,0.18)';
    waitingBadgeText.textContent = 'Waiting for connection';
  }
}

function updateOnlineDot() {
  const dot = document.getElementById('profileOnlineDot');
  if (!dot) return;
  dot.className = 'online-dot';
  dot.classList.add(isOnline ? 'state-online' : 'state-offline');
}

function updateDispatchButtonState() {
  const btn = document.getElementById('externalDispatchBtn');
  if (btn) btn.disabled = !isOnline || dispatchActive;
}

// ─── SYNC ─────────────────────────────────────────────────────────────────────
function registerChange(message) {
  if (isOnline) {
    isSyncing = true;
    updateSyncUI(message + ' · Syncing to server...');
    setTimeout(() => {
      isSyncing = false;
      pendingSyncCount = 0;
      updateSyncUI('All changes are synced with the server.');
    }, 1200);
  } else {
    pendingSyncCount++;
    updateSyncUI(message + ' · Saved locally while offline.');
  }
}

function updateSyncUI(customMessage) {
  const syncMessage = document.getElementById('syncMessage');
  const syncPills = document.getElementById('syncPills');
  const waitingSyncMessage = document.getElementById('waitingSyncMessage');
  const waitingSyncPills = document.getElementById('waitingSyncPills');
  const profilePendingCount = document.getElementById('profilePendingCount');
  const profileStorageLabel = document.getElementById('profileStorageLabel');
  const profileConnectionLabel = document.getElementById('profileConnectionLabel');

  let activeMessage;
  let waitingMessage;
  let syncPillHtml;
  let waitingPillHtml;

  if (!isOnline && pendingSyncCount > 0) {
    activeMessage = customMessage || 'Changes are saved locally. Waiting for connection.';
    waitingMessage = 'Offline mode active. Local records will sync once internet returns.';
    syncPillHtml = `<div class="pill pending">${pendingSyncCount} Pending</div><div class="pill local">Stored Locally</div>`;
    waitingPillHtml = `<div class="pill pending">Offline</div><div class="pill local">${pendingSyncCount} Local Changes</div>`;
  } else if (!isOnline) {
    activeMessage = customMessage || 'Offline mode. Data stored locally.';
    waitingMessage = 'Offline mode active. Dispatch requests cannot be received.';
    syncPillHtml = `<div class="pill pending">Offline</div><div class="pill local">No New Sync</div>`;
    waitingPillHtml = `<div class="pill pending">Offline</div>`;
  } else if (isSyncing) {
    activeMessage = customMessage || 'Syncing local changes to server...';
    waitingMessage = 'Connection restored. Syncing local changes now.';
    syncPillHtml = '<div class="pill local">Syncing...</div>';
    waitingPillHtml = '<div class="pill local">Syncing...</div>';
  } else {
    activeMessage = customMessage || 'All changes are synced with the server.';
    waitingMessage = 'Connected and ready for real-time dispatch monitoring.';
    syncPillHtml = '<div class="pill synced">Synced</div>';
    waitingPillHtml = '<div class="pill synced">Realtime Ready</div>';
  }

  if (syncMessage) syncMessage.textContent = activeMessage;
  if (syncPills) syncPills.innerHTML = syncPillHtml;
  if (waitingSyncMessage) waitingSyncMessage.textContent = waitingMessage;
  if (waitingSyncPills) waitingSyncPills.innerHTML = waitingPillHtml;

  if (profilePendingCount) profilePendingCount.textContent = String(pendingSyncCount);
  if (profileStorageLabel) {
    profileStorageLabel.textContent = pendingSyncCount > 0
      ? pendingSyncCount + ' unsynced local record(s)'
      : 'No unsynced local records';
  }
  if (profileConnectionLabel) {
    profileConnectionLabel.textContent = isOnline
      ? 'Online · Realtime sync enabled'
      : 'Offline · Local storage active';
  }
}

function syncPendingHistoryEntries() {
  incidentHistory.forEach(inc => {
    if (inc.status === 'Pending Sync') {
      inc.status = 'Resolved';
      inc.summary = 'Response completed';
    }
  });

  if (currentScreen === 'incidents') renderIncidentsList();
}

function toggleDarkMode() {
  document.body.classList.toggle('dark');
}

// ─── INIT ─────────────────────────────────────────────────────────────────────
renderSteps();
updateNextButton();
updateSyncUI();
updateWaitingStateUI();
updateOnlineDot();
updateDispatchButtonState();
showTopBanner('hide');
renderIncidentsList();
initializeAuth();
