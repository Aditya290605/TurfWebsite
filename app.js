/**
 * CA Sports Arena - Core Application Logic
 * Standalone Landing Page + Dedicated Player Portal (booking.html)
 * Accurate Multi-Hour Slot Booking, Dynamic Pricing, Mock UPI Flow & WhatsApp Integration
 */
'use strict';

(function (globalScope) {
  const DEFAULT_CFG = {
    name: 'CA Sports Arena',
    shortName: 'CA Turf',
    contact: { whatsappNumber: '919604715698', phone: '+91 96047 15698' },
    hours: { openHour: 6, closeHour: 24, slotLengthMinutes: 60 },
    pricing: { weekdayPerHour: 500, weekendPerHour: 800, advancePercentage: 25, advanceMinAmount: 200 }
  };

  const CFG = (globalScope && globalScope.TURF_CONFIG) ? {
    ...DEFAULT_CFG,
    ...globalScope.TURF_CONFIG,
    contact: { ...DEFAULT_CFG.contact, ...(globalScope.TURF_CONFIG.contact || {}) },
    hours: { ...DEFAULT_CFG.hours, ...(globalScope.TURF_CONFIG.hours || {}) },
    pricing: { ...DEFAULT_CFG.pricing, ...(globalScope.TURF_CONFIG.pricing || {}) }
  } : DEFAULT_CFG;

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MAX_BOOKING_HOURS = 4;

  /* -------------------------------------------------------------
     PURE BOOKING & PRICING HELPERS (Testable & Single Source of Truth)
  ------------------------------------------------------------- */
  function formatHour12(hour24) {
    const normalized = ((hour24 % 24) + 24) % 24;
    const period = normalized >= 12 ? 'PM' : 'AM';
    const hour12 = normalized % 12 === 0 ? 12 : normalized % 12;
    return `${String(hour12).padStart(2, '0')}:00 ${period}`;
  }

  function formatINR(amount) {
    return `₹${Number(amount).toLocaleString('en-IN')}`;
  }

  function getSlotId(startHour) {
    return `h${String(startHour).padStart(2, '0')}`;
  }

  function getSlotRangeLabel(startHour, duration) {
    const safeDuration = Math.max(1, Number(duration) || 1);
    return `${formatHour12(startHour)} – ${formatHour12(startHour + safeDuration)}`;
  }

  function getSlotIdsForRange(startHour, duration) {
    const safeDuration = Math.max(1, Number(duration) || 1);
    const ids = [];
    for (let i = 0; i < safeDuration; i++) {
      ids.push(getSlotId(startHour + i));
    }
    return ids;
  }

  function getPeriodForHour(hour) {
    if (hour < 12) return 'Morning';
    if (hour < 17) return 'Afternoon';
    if (hour < 21) return 'Evening';
    return 'Night Match';
  }

  function isWeekendDate(date) {
    const day = date.getDay();
    return day === 0 || day === 6;
  }

  function getDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getMaxAvailableDuration(startHour, daySlots, maxHours = MAX_BOOKING_HOURS, closeHour = CFG.hours.closeHour) {
    const byHour = new Map(daySlots.map(s => [s.startHour, s]));
    let maxDur = 0;
    let limitReason = '';

    for (let i = 0; i < maxHours; i++) {
      const h = startHour + i;
      if (h >= closeHour) {
        limitReason = `Arena closes at ${formatHour12(closeHour)}`;
        break;
      }
      const slot = byHour.get(h);
      if (!slot || slot.isBooked) {
        if (i > 0 && slot) {
          limitReason = `Next slot (${formatHour12(h)}) is already booked`;
        }
        break;
      }
      maxDur++;
    }

    if (maxDur > 0 && maxDur < maxHours && !limitReason) {
      const nextHour = startHour + maxDur;
      if (nextHour >= closeHour) {
        limitReason = `Arena closes at ${formatHour12(closeHour)}`;
      } else {
        const nextSlot = byHour.get(nextHour);
        if (nextSlot && nextSlot.isBooked) {
          limitReason = `Next slot (${formatHour12(nextHour)}) is booked`;
        }
      }
    }

    return { maxDuration: maxDur, limitReason };
  }

  function computePricing(date, duration, paymentMode, pricingCfg = CFG.pricing) {
    const safeDuration = Math.max(1, Number(duration) || 1);
    const isWknd = isWeekendDate(date);
    const rate = isWknd ? pricingCfg.weekendPerHour : pricingCfg.weekdayPerHour;
    const total = rate * safeDuration;

    const pctAdvance = Math.round(total * (pricingCfg.advancePercentage / 100));
    const minApplied = pctAdvance < pricingCfg.advanceMinAmount && total >= pricingCfg.advanceMinAmount;
    const advance = Math.min(total, Math.max(pctAdvance, pricingCfg.advanceMinAmount));

    const payNow = paymentMode === 'full' ? total : advance;
    const balanceAtVenue = Math.max(0, total - payNow);

    return {
      date,
      isWeekend: isWknd,
      rate,
      duration: safeDuration,
      total,
      advance,
      minApplied,
      payNow,
      balanceAtVenue
    };
  }

  // Build base 1-hour slots from config openHour to closeHour (6:00 AM to 12:00 AM)
  const HOURLY_SLOTS = [];
  for (let h = CFG.hours.openHour; h < CFG.hours.closeHour; h++) {
    HOURLY_SLOTS.push({
      id: getSlotId(h),
      startHour: h,
      label: formatHour12(h),
      end: formatHour12(h + 1),
      period: getPeriodForHour(h)
    });
  }

  const BookingLogic = {
    HOURLY_SLOTS,
    MAX_BOOKING_HOURS,
    formatHour12,
    formatINR,
    getSlotId,
    getSlotRangeLabel,
    getSlotIdsForRange,
    isWeekendDate,
    getDateKey,
    getMaxAvailableDuration,
    computePricing
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BookingLogic;
  }
  if (globalScope) {
    globalScope.TURF_BOOKING_LOGIC = BookingLogic;
  }

  // Stop before DOM wiring when imported in Node for unit tests
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return;
  }

  const DEFAULT_SEED_BOOKINGS = {
    0: ['h08', 'h18', 'h20'],
    1: ['h07', 'h19'],
    2: ['h18', 'h21']
  };

  const GALLERY_ITEMS = [
    { src: 'images/night_action.webp', fallback: 'images/night_action.png', title: 'Night Action Under 500 LUX Floodlights' },
    { src: 'images/hero_aerial.webp', fallback: 'images/hero_aerial.png', title: 'Full Arena Aerial View' },
    { src: 'images/turf_closeup.webp', fallback: 'images/turf_closeup.png', title: 'FIFA-Grade Synthetic Monofilament Turf' },
    { src: 'images/turf_panoramic.webp', fallback: 'images/turf_panoramic.png', title: 'Panoramic Court & Perimeter Netting' },
    { src: 'images/locker_room.webp', fallback: 'images/locker_room.png', title: 'Clean Changing Rooms & Hot Showers' },
    { src: 'images/facility_wide.webp', fallback: 'images/facility_wide.png', title: 'Spacious Dugouts & Canteen Lounge' }
  ];

  // Application State
  const state = {
    dayOffset: 0,
    selectedSlot: null, // { id, startHour, period, dayKey }
    selectedDuration: 1,
    maxAvailableDuration: MAX_BOOKING_HOURS,
    durationLimitReason: '',
    selectedFormat: 'Box Cricket (6–8 a side)',
    paymentMode: 'advance',
    currentUser: null,
    lightboxIndex: 0,
    pendingBooking: null,
    toastTimer: null
  };

  /* -------------------------------------------------------------
     STORAGE HELPERS
  ------------------------------------------------------------- */
  function getStoredBookings() {
    try {
      return JSON.parse(localStorage.getItem('ca_booked_slots') || '{}');
    } catch (e) {
      return {};
    }
  }

  function saveStoredBookings(bookings) {
    try {
      localStorage.setItem('ca_booked_slots', JSON.stringify(bookings));
    } catch (e) {}
  }

  function getDateForOffset(offset) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + offset);
    return d;
  }

  function formatDateDisplay(date) {
    return `${DAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
  }

  function getRawUserBookings() {
    try {
      return JSON.parse(localStorage.getItem('ca_my_bookings') || '[]');
    } catch (e) {
      return [];
    }
  }

  function getDemoSeedBooking() {
    const tmrw = getDateForOffset(1);
    const pricing = computePricing(tmrw, 1, 'advance');
    return {
      ref: 'CA-94821',
      name: 'Aditya Magar',
      phone: '9604715698',
      slotLabel: '07:00 PM – 08:00 PM',
      dateLabel: formatDateDisplay(tmrw),
      format: 'Box Cricket (6–8 a side)',
      duration: 1,
      total: pricing.total,
      payNow: pricing.payNow,
      balance: pricing.balanceAtVenue,
      paymentMode: 'advance',
      isDemoSeed: true,
      timestamp: new Date().toISOString()
    };
  }

  function getUserBookings() {
    const stored = getRawUserBookings();
    const userPhone = state.currentUser && state.currentUser.phone;
    const filtered = userPhone ? stored.filter(b => b.phone === userPhone) : stored;

    if (!filtered.length && userPhone === '9604715698') {
      return [getDemoSeedBooking()];
    }
    return filtered;
  }

  function saveUserBooking(booking) {
    const list = getRawUserBookings();
    list.unshift(booking);
    try {
      localStorage.setItem('ca_my_bookings', JSON.stringify(list));
    } catch (e) {}
  }

  function getCurrentUser() {
    try {
      return JSON.parse(localStorage.getItem('ca_user') || 'null');
    } catch (e) {
      return null;
    }
  }

  function setCurrentUser(user) {
    state.currentUser = user;
    if (user) {
      localStorage.setItem('ca_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('ca_user');
    }
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  /* -------------------------------------------------------------
     SLOT GENERATION WITH TEMPORAL FILTER & SEED PRESERVATION
  ------------------------------------------------------------- */
  function getSlotsForDay(offset) {
    const targetDate = getDateForOffset(offset);
    const now = new Date();
    const isToday = offset === 0;
    const currentHour = now.getHours();

    const storedBookings = getStoredBookings();
    const dayKey = getDateKey(targetDate);
    const seedList = DEFAULT_SEED_BOOKINGS[offset] || [];
    const savedList = storedBookings[dayKey] || [];
    const bookedSet = new Set([...seedList, ...savedList]);

    return HOURLY_SLOTS.map(slot => {
      const isPast = isToday && (slot.startHour <= currentHour);
      const isBooked = isPast || bookedSet.has(slot.id);

      return {
        ...slot,
        uid: `${dayKey}_${slot.id}`,
        dayKey,
        isPast,
        isBooked
      };
    });
  }

  function calculatePricing() {
    const date = getDateForOffset(state.dayOffset);
    return computePricing(date, state.selectedDuration, state.paymentMode, CFG.pricing);
  }

  function syncSelectedSlotConstraints() {
    if (!state.selectedSlot) {
      state.maxAvailableDuration = MAX_BOOKING_HOURS;
      state.durationLimitReason = '';
      state.selectedDuration = 1;
      return;
    }
    const daySlots = getSlotsForDay(state.dayOffset);
    const { maxDuration, limitReason } = getMaxAvailableDuration(state.selectedSlot.startHour, daySlots);
    if (maxDuration < 1) {
      state.selectedSlot = null;
      state.selectedDuration = 1;
      state.maxAvailableDuration = MAX_BOOKING_HOURS;
      state.durationLimitReason = '';
      return;
    }
    state.maxAvailableDuration = maxDuration;
    state.durationLimitReason = limitReason;
    if (state.selectedDuration > maxDuration) {
      state.selectedDuration = maxDuration;
    }
    if (state.selectedDuration < 1) {
      state.selectedDuration = 1;
    }
  }

  /* -------------------------------------------------------------
     RENDER: DATE TABS (In Dedicated Portal)
  ------------------------------------------------------------- */
  function renderDateTabs() {
    const container = document.getElementById('dateTabs');
    if (!container) return;

    container.innerHTML = '';

    for (let i = 0; i < 7; i++) {
      const d = getDateForOffset(i);
      const dayName = i === 0 ? 'Today' : (i === 1 ? 'Tmrw' : DAYS[d.getDay()]);
      const dateNum = d.getDate();
      const monthName = MONTHS[d.getMonth()];
      const wknd = isWeekendDate(d);
      const rate = wknd ? CFG.pricing.weekendPerHour : CFG.pricing.weekdayPerHour;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `date-tab-btn ${i === state.dayOffset ? 'active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', i === state.dayOffset ? 'true' : 'false');
      btn.setAttribute('aria-label', `${dayName}, ${dateNum} ${monthName}, ${formatINR(rate)} per hour`);

      btn.innerHTML = `
        <span class="date-tab-day">${dayName}</span>
        <span class="date-tab-num">${dateNum}</span>
        <span class="date-tab-month">${monthName}</span>
        <span class="date-tab-tag ${wknd ? 'weekend' : ''}">${formatINR(rate)}/hr</span>
      `;

      btn.addEventListener('click', () => {
        if (state.dayOffset === i) return;
        state.dayOffset = i;
        state.selectedSlot = null;
        state.selectedDuration = 1;
        state.maxAvailableDuration = MAX_BOOKING_HOURS;
        state.durationLimitReason = '';
        renderDateTabs();
        renderSlotsGrid();
        updateSummaryPanel();
      });

      container.appendChild(btn);
    }
  }

  /* -------------------------------------------------------------
     RENDER: SLOTS GRID (In Dedicated Portal)
  ------------------------------------------------------------- */
  function renderSlotsGrid() {
    const container = document.getElementById('slotsContainer');
    if (!container) return;

    syncSelectedSlotConstraints();
    const slots = getSlotsForDay(state.dayOffset);
    const availableCount = slots.filter(s => !s.isBooked).length;
    const dayDate = getDateForOffset(state.dayOffset);
    const hourlyRate = isWeekendDate(dayDate) ? CFG.pricing.weekendPerHour : CFG.pricing.weekdayPerHour;

    const selectedIds = state.selectedSlot
      ? new Set(getSlotIdsForRange(state.selectedSlot.startHour, state.selectedDuration))
      : new Set();

    const groups = {
      'Morning': [],
      'Afternoon': [],
      'Evening': [],
      'Night Match': []
    };

    slots.forEach(s => {
      if (groups[s.period]) groups[s.period].push(s);
    });

    const periodIcons = {
      'Morning': `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/></svg>`,
      'Afternoon': `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/></svg>`,
      'Evening': `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
      'Night Match': `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`
    };

    let html = '';

    if (availableCount === 0 && state.dayOffset === 0) {
      html += `
        <div class="slots-empty-banner">
          <div>
            <strong>All slots for today have passed or are booked.</strong>
            <p>Switch to tomorrow's schedule to reserve an upcoming slot.</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="switchToTomorrowBtn">View Tomorrow &rarr;</button>
        </div>
      `;
    }

    for (const [period, list] of Object.entries(groups)) {
      if (!list.length) continue;
      const openInPeriod = list.filter(s => !s.isBooked).length;
      html += `
        <div class="daypart-group">
          <div class="daypart-header">
            <span class="daypart-header-title">
              ${periodIcons[period] || ''}
              <span>${period}${period === 'Night Match' ? ' · Floodlit' : ''}</span>
            </span>
            <span class="daypart-avail-count">${openInPeriod} / ${list.length} Open</span>
          </div>
          <div class="slots-grid">
      `;

      list.forEach(slot => {
        const isStartSelected = state.selectedSlot && state.selectedSlot.id === slot.id;
        const isInSelectedRange = selectedIds.has(slot.id);
        const isRangeContinuation = isInSelectedRange && !isStartSelected;
        const disabledAttr = slot.isBooked ? 'disabled' : '';

        let statusLabel = 'Available';
        let statusClass = 'avail';
        if (slot.isPast) {
          statusLabel = 'Past';
          statusClass = 'taken';
        } else if (slot.isBooked) {
          statusLabel = 'Booked';
          statusClass = 'taken';
        } else if (isStartSelected) {
          statusLabel = state.selectedDuration > 1 ? `Start (${state.selectedDuration}h)` : 'Selected';
        } else if (isRangeContinuation) {
          const offsetHr = slot.startHour - state.selectedSlot.startHour + 1;
          statusLabel = `Hour ${offsetHr}`;
        }

        html += `
          <button type="button"
                  class="slot-btn ${isInSelectedRange ? 'selected' : ''} ${isRangeContinuation ? 'selected-continuation' : ''} ${slot.isBooked ? 'booked' : ''}"
                  data-slot-id="${slot.id}"
                  data-start-hour="${slot.startHour}"
                  data-period="${slot.period}"
                  data-daykey="${slot.dayKey}"
                  ${disabledAttr}
                  aria-pressed="${isInSelectedRange ? 'true' : 'false'}"
                  aria-label="${slot.label} to ${slot.end}, ${formatINR(hourlyRate)}, ${statusLabel}">
            <div class="slot-time-text">${slot.label}</div>
            <div class="slot-end-text">to ${slot.end}</div>
            <div class="slot-footer-row">
              <span class="slot-status-pill ${statusClass}">${statusLabel}</span>
              ${!slot.isBooked ? `<span class="slot-price-chip">${formatINR(hourlyRate)}</span>` : ''}
            </div>
          </button>
        `;
      });

      html += `</div></div>`;
    }

    container.innerHTML = html;

    const tomorrowBtn = document.getElementById('switchToTomorrowBtn');
    if (tomorrowBtn) {
      tomorrowBtn.addEventListener('click', () => {
        state.dayOffset = 1;
        state.selectedSlot = null;
        state.selectedDuration = 1;
        renderDateTabs();
        renderSlotsGrid();
        updateSummaryPanel();
      });
    }

    container.querySelectorAll('.slot-btn:not(:disabled)').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.slotId;
        const period = btn.dataset.period;
        const startHour = parseInt(btn.dataset.startHour, 10);
        const dayKey = btn.dataset.daykey;

        // Selecting a new slot resets duration cleanly if previous duration exceeds new availability
        const isSameStart = state.selectedSlot && state.selectedSlot.id === id;
        state.selectedSlot = { id, period, startHour, dayKey };
        if (!isSameStart) {
          state.selectedDuration = 1;
        }
        syncSelectedSlotConstraints();
        renderSlotsGrid();
        updateSummaryPanel();
      });
    });
  }

  /* -------------------------------------------------------------
     RENDER: SUMMARY PANEL & MOBILE FLOATING BAR
  ------------------------------------------------------------- */
  function updateSummaryPanel() {
    syncSelectedSlotConstraints();

    const emptyState = document.getElementById('summaryEmpty');
    const filledState = document.getElementById('summaryFilled');
    const bookBtn = document.getElementById('confirmBookBtn');
    const mobileBar = document.getElementById('mobileBookingBar');

    const pricing = calculatePricing();

    if (!state.selectedSlot) {
      if (emptyState) emptyState.style.display = 'block';
      if (filledState) filledState.style.display = 'none';
      if (bookBtn) {
        bookBtn.disabled = true;
        bookBtn.textContent = 'Select a Time Slot First';
      }
      if (mobileBar) mobileBar.classList.remove('visible');
      return;
    }

    if (emptyState) emptyState.style.display = 'none';
    if (filledState) filledState.style.display = 'block';

    const dateStr = formatDateDisplay(pricing.date);
    const rangeLabel = getSlotRangeLabel(state.selectedSlot.startHour, state.selectedDuration);

    const slotTimeEl = document.getElementById('summarySlotTime');
    const slotDateEl = document.getElementById('summarySlotDate');
    const rateTagEl = document.getElementById('summaryRateTag');

    if (slotTimeEl) slotTimeEl.textContent = rangeLabel;
    if (slotDateEl) {
      slotDateEl.textContent = `${dateStr} · ${state.selectedDuration} hr${state.selectedDuration > 1 ? 's' : ''} · ${state.selectedFormat}`;
    }
    if (rateTagEl) {
      rateTagEl.textContent = pricing.isWeekend
        ? `Weekend · ${formatINR(pricing.rate)}/hr`
        : `Weekday · ${formatINR(pricing.rate)}/hr`;
    }

    // Duration stepper & constraints
    const durVal = document.getElementById('durationVal');
    const durMinus = document.getElementById('durMinus');
    const durPlus = document.getElementById('durPlus');
    const durHint = document.getElementById('durationHint');

    if (durVal) durVal.textContent = `${state.selectedDuration} hr${state.selectedDuration > 1 ? 's' : ''}`;
    if (durMinus) durMinus.disabled = state.selectedDuration <= 1;
    if (durPlus) durPlus.disabled = state.selectedDuration >= state.maxAvailableDuration;
    if (durHint) {
      if (state.maxAvailableDuration < MAX_BOOKING_HOURS && state.durationLimitReason) {
        durHint.textContent = `${state.durationLimitReason} (max ${state.maxAvailableDuration} hr${state.maxAvailableDuration > 1 ? 's' : ''})`;
        durHint.style.display = 'block';
      } else {
        durHint.textContent = '';
        durHint.style.display = 'none';
      }
    }

    // Live payment toggle previews
    const advPreview = document.getElementById('payAdvancePreview');
    const fullPreview = document.getElementById('payFullPreview');
    if (advPreview) advPreview.textContent = `${formatINR(pricing.advance)} now · ${formatINR(pricing.total - pricing.advance)} at venue`;
    if (fullPreview) fullPreview.textContent = `${formatINR(pricing.total)} now · ₹0 at venue`;

    // Breakdown rows
    const rateRow = document.getElementById('summaryRateRow');
    const totalRow = document.getElementById('summaryTotalRow');
    const advanceRow = document.getElementById('summaryAdvanceRow');
    const advanceLabel = document.getElementById('summaryAdvanceLabel');
    const balanceRow = document.getElementById('summaryBalanceRow');

    if (rateRow) {
      rateRow.textContent = `${formatINR(pricing.rate)} × ${pricing.duration} hr${pricing.duration > 1 ? 's' : ''}`;
    }
    if (totalRow) totalRow.textContent = formatINR(pricing.total);

    if (state.paymentMode === 'advance') {
      if (advanceRow) advanceRow.style.display = 'flex';
      if (advanceLabel) {
        advanceLabel.textContent = pricing.minApplied
          ? `Due Now (Min ${formatINR(CFG.pricing.advanceMinAmount)} Advance)`
          : `Due Now (${CFG.pricing.advancePercentage}% Advance)`;
      }
      const advEl = document.getElementById('summaryAdvanceVal');
      if (advEl) advEl.textContent = formatINR(pricing.advance);

      if (balanceRow) balanceRow.style.display = 'flex';
      const balEl = document.getElementById('summaryBalanceVal');
      if (balEl) balEl.textContent = formatINR(pricing.balanceAtVenue);
    } else {
      if (advanceRow) advanceRow.style.display = 'flex';
      if (advanceLabel) advanceLabel.textContent = 'Due Now (100% Full Payment)';
      const advEl = document.getElementById('summaryAdvanceVal');
      if (advEl) advEl.textContent = formatINR(pricing.total);

      if (balanceRow) balanceRow.style.display = 'flex';
      const balEl = document.getElementById('summaryBalanceVal');
      if (balEl) balEl.textContent = '₹0 (Fully Settled)';
    }

    if (bookBtn) {
      bookBtn.disabled = false;
      bookBtn.textContent = state.paymentMode === 'advance'
        ? `Pay Advance (${formatINR(pricing.payNow)}) →`
        : `Pay Full Fee (${formatINR(pricing.total)}) →`;
    }

    // Update mobile floating bar on booking.html (auto-hides while summary panel is visible)
    if (mobileBar) {
      const mSlot = document.getElementById('mobileBarSlot');
      const mPrice = document.getElementById('mobileBarPrice');
      if (mSlot) mSlot.textContent = `${rangeLabel} (${state.selectedDuration}h)`;
      if (mPrice) {
        mPrice.textContent = state.paymentMode === 'advance'
          ? `${formatINR(pricing.total)} · Adv ${formatINR(pricing.payNow)}`
          : `${formatINR(pricing.total)} Full`;
      }
      if (!state.summaryInView) {
        mobileBar.classList.add('visible');
      } else {
        mobileBar.classList.remove('visible');
      }
    }
  }

  /* -------------------------------------------------------------
     BOOKING SUBMISSION -> MOCK PAYMENT FLOW
  ------------------------------------------------------------- */
  function handleBookingSubmission() {
    if (!state.selectedSlot) return;
    syncSelectedSlotConstraints();
    if (!state.selectedSlot) {
      showToast('Slot Unavailable', 'Please pick another available time slot.');
      renderSlotsGrid();
      updateSummaryPanel();
      return;
    }

    const nameInput = document.getElementById('bookName');
    const phoneInput = document.getElementById('bookPhone');
    const nameError = document.getElementById('bookNameError');
    const phoneError = document.getElementById('bookPhoneError');

    const name = nameInput ? nameInput.value.trim() : (state.currentUser?.name || '');
    const phone = phoneInput ? phoneInput.value.trim() : (state.currentUser?.phone || '');

    let hasError = false;

    if (!name || name.length < 2) {
      if (nameError) nameError.textContent = 'Please enter player or team name (min 2 characters).';
      if (nameInput) nameInput.classList.add('error');
      hasError = true;
    } else {
      if (nameError) nameError.textContent = '';
      if (nameInput) nameInput.classList.remove('error');
    }

    const phoneRegex = /^[6-9]\d{9}$/;
    if (!phone || !phoneRegex.test(phone)) {
      if (phoneError) phoneError.textContent = 'Please enter a valid 10-digit Indian mobile number.';
      if (phoneInput) phoneInput.classList.add('error');
      hasError = true;
    } else {
      if (phoneError) phoneError.textContent = '';
      if (phoneInput) phoneInput.classList.remove('error');
    }

    if (hasError) return;

    const pricing = calculatePricing();
    const dateFormatted = formatDateDisplay(pricing.date);
    const rangeLabel = getSlotRangeLabel(state.selectedSlot.startHour, state.selectedDuration);
    const slotIds = getSlotIdsForRange(state.selectedSlot.startHour, state.selectedDuration);
    const bookingRef = `CA-${Date.now().toString().slice(-5)}`;

    state.pendingBooking = {
      ref: bookingRef,
      name,
      phone,
      slotLabel: rangeLabel,
      startHour: state.selectedSlot.startHour,
      dateLabel: dateFormatted,
      format: state.selectedFormat,
      duration: state.selectedDuration,
      hourlyRate: pricing.rate,
      total: pricing.total,
      payNow: pricing.payNow,
      balance: pricing.balanceAtVenue,
      paymentMode: state.paymentMode,
      dayKey: state.selectedSlot.dayKey,
      slotId: state.selectedSlot.id,
      slotIds,
      timestamp: new Date().toISOString()
    };

    openMockPaymentModal(state.pendingBooking);
  }

  function openMockPaymentModal(b) {
    const modal = document.getElementById('mockPaymentModal');
    if (!modal) return;

    const titleEl = document.getElementById('mockPayTitle');
    const amtEl = document.getElementById('mockPayAmount');
    const refEl = document.getElementById('mockPayRef');
    const descEl = document.getElementById('mockPayDesc');
    const payBtn = document.getElementById('mockPaySuccessBtn');

    const isFull = b.paymentMode === 'full';
    if (titleEl) titleEl.textContent = isFull ? 'Pay Full Match Fee' : 'Pay Slot Advance';
    if (amtEl) amtEl.textContent = formatINR(b.payNow);
    if (refEl) refEl.textContent = `#${b.ref}`;
    if (descEl) {
      descEl.textContent = `${b.dateLabel} · ${b.slotLabel} (${b.duration} hr${b.duration > 1 ? 's' : ''}) · ${b.format}`;
    }
    if (payBtn) {
      payBtn.textContent = isFull
        ? `Complete Full Payment (${formatINR(b.payNow)}) →`
        : `Complete Advance Payment (${formatINR(b.payNow)}) →`;
    }

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function completeMockPayment() {
    if (!state.pendingBooking) return;
    const b = state.pendingBooking;

    saveUserBooking(b);

    // Lock ALL consecutive slot IDs for multi-hour booking while preserving existing entries
    const stored = getStoredBookings();
    const existing = Array.isArray(stored[b.dayKey]) ? stored[b.dayKey] : [];
    const idsToLock = Array.isArray(b.slotIds) && b.slotIds.length ? b.slotIds : [b.slotId];
    stored[b.dayKey] = Array.from(new Set([...existing, ...idsToLock]));
    saveStoredBookings(stored);

    const paymentLabel = b.paymentMode === 'full' ? '100% Full Paid' : `${CFG.pricing.advancePercentage}% Advance Paid`;
    const waText = encodeURIComponent(
      `🏏 *Match Booking Confirmed — ${CFG.name}*\n` +
      `---------------------------------\n` +
      `*Booking Ref:* #${b.ref}\n` +
      `*Player Name:* ${b.name}\n` +
      `*Contact:* ${b.phone}\n` +
      `*Date:* ${b.dateLabel}\n` +
      `*Slot Time:* ${b.slotLabel}\n` +
      `*Duration:* ${b.duration} Hour${b.duration > 1 ? 's' : ''}\n` +
      `*Sport / Format:* ${b.format}\n` +
      `*Total Fee:* ${formatINR(b.total)}\n` +
      `*Paid Online:* ${formatINR(b.payNow)} (${paymentLabel})\n` +
      `*Balance at Venue:* ${formatINR(b.balance)}\n` +
      `---------------------------------\n` +
      `Hi, I have completed my online booking on CA Sports Arena. Please confirm my match entry pass!`
    );

    const waUrl = `https://wa.me/${CFG.contact.whatsappNumber}?text=${waText}`;

    const payModal = document.getElementById('mockPaymentModal');
    if (payModal) payModal.classList.remove('open');

    showConfirmationModal(b, waUrl);

    state.selectedSlot = null;
    state.selectedDuration = 1;
    state.pendingBooking = null;
    renderSlotsGrid();
    updateSummaryPanel();
    renderBookingHistory();
    showToast('Booking Confirmed!', `${b.slotLabel} is locked under #${b.ref}`);
  }

  function showConfirmationModal(b, waUrl) {
    const modal = document.getElementById('confirmationModal');
    if (!modal) return;

    const isFull = b.paymentMode === 'full';
    const subEl = document.getElementById('confSubtitle');
    const refEl = document.getElementById('confRef');
    const slotEl = document.getElementById('confSlot');
    const dateEl = document.getElementById('confDate');
    const formatEl = document.getElementById('confFormat');
    const nameEl = document.getElementById('confName');
    const totalEl = document.getElementById('confTotal');
    const advLabelEl = document.getElementById('confAdvanceLabel');
    const advanceEl = document.getElementById('confAdvance');
    const balanceEl = document.getElementById('confBalance');
    const waLink = document.getElementById('confWhatsAppLink');

    if (subEl) {
      subEl.textContent = isFull
        ? 'Your match slot is fully paid and confirmed.'
        : 'Your slot has been locked with advance verification.';
    }
    if (refEl) refEl.textContent = `#${b.ref}`;
    if (slotEl) slotEl.textContent = `${b.slotLabel} (${b.duration}h)`;
    if (dateEl) dateEl.textContent = b.dateLabel;
    if (formatEl) formatEl.textContent = b.format;
    if (nameEl) nameEl.textContent = `${b.name} (${b.phone})`;
    if (totalEl) totalEl.textContent = formatINR(b.total);
    if (advLabelEl) advLabelEl.textContent = isFull ? 'Full Fee Paid Online' : 'Advance Paid Online';
    if (advanceEl) advanceEl.textContent = `${formatINR(b.payNow)} (Paid)`;
    if (balanceEl) balanceEl.textContent = b.balance === 0 ? '₹0 (Settled)' : formatINR(b.balance);

    if (waLink) {
      waLink.href = waUrl;
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
    }

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  /* -------------------------------------------------------------
     RENDER: BOOKING HISTORY TAB
  ------------------------------------------------------------- */
  function renderBookingHistory() {
    const container = document.getElementById('fullBookingsHistoryList');
    const badgeEl = document.getElementById('tabHistoryBadge');
    const countEl = document.getElementById('statBookingCount');

    const bookings = getUserBookings();
    if (badgeEl) badgeEl.textContent = bookings.length;
    if (countEl) countEl.textContent = bookings.length;

    if (!container) return;

    if (!bookings.length) {
      container.innerHTML = `
        <div class="history-empty-card">
          <div class="history-empty-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          </div>
          <h3>No Bookings Yet</h3>
          <p>You haven't reserved any match slots yet. Pick a date and time to lock your court under floodlights.</p>
          <button type="button" class="btn btn-primary btn-sm" id="emptyHistoryReserveBtn">Reserve a Slot Now</button>
        </div>
      `;
      const btn = document.getElementById('emptyHistoryReserveBtn');
      if (btn) {
        btn.addEventListener('click', () => {
          const tab = document.getElementById('tabBtnReserve');
          if (tab) tab.click();
        });
      }
      return;
    }

    container.innerHTML = bookings.map(b => {
      const isFull = b.paymentMode === 'full' || b.balance === 0;
      const dur = b.duration || 1;
      const waMsg = encodeURIComponent(
        `Hi, regarding my match booking #${b.ref} for ${b.slotLabel} (${dur}h) on ${b.dateLabel} at ${CFG.name}. Please share ground coordinator contact.`
      );
      const waLink = `https://wa.me/${CFG.contact.whatsappNumber}?text=${waMsg}`;

      return `
        <div class="history-card-item">
          <div class="history-card-main">
            <span class="history-badge-status confirmed">${isFull ? 'Confirmed · Full Paid' : 'Confirmed · Advance Verified'}</span>
            <div class="history-slot-title">${escapeHtml(b.slotLabel)} <span class="history-dur-chip">${dur} hr${dur > 1 ? 's' : ''}</span></div>
            <div class="history-slot-meta">${escapeHtml(b.dateLabel)} &middot; ${escapeHtml(b.format)} &middot; <strong style="color:var(--green-primary);">Ref: #${escapeHtml(b.ref)}</strong></div>
            <div class="history-player-meta">Booked by ${escapeHtml(b.name)} (+91 ${escapeHtml(b.phone)})</div>
          </div>

          <div class="history-financials">
            <div class="history-price-total">${formatINR(b.total)}</div>
            <span class="history-adv-pill">✓ ${isFull ? 'Paid in Full' : 'Advance Paid'}: ${formatINR(b.payNow)}</span>
            <span class="history-venue-due">${b.balance === 0 ? 'Venue balance: ₹0 (Settled)' : `Payable at venue: ${formatINR(b.balance)}`}</span>
            <a href="${waLink}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-sm history-wa-btn">
              WhatsApp Entry Pass
            </a>
          </div>
        </div>
      `;
    }).join('');
  }

  /* -------------------------------------------------------------
     DEDICATED PORTAL (booking.html) AUTH & TABS CONTROLLER
  ------------------------------------------------------------- */
  function pickInitialDayOffset() {
    const params = new URLSearchParams(window.location.search);
    const preferred = params.get('day');

    if (preferred === 'weekday' || preferred === 'weekend') {
      for (let i = 0; i < 7; i++) {
        const d = getDateForOffset(i);
        const wknd = isWeekendDate(d);
        const matches = (preferred === 'weekend' && wknd) || (preferred === 'weekday' && !wknd);
        if (matches && getSlotsForDay(i).some(s => !s.isBooked)) {
          return i;
        }
      }
    }

    // If today has no remaining open slots (e.g. after 11 PM), default cleanly to tomorrow
    if (!getSlotsForDay(0).some(s => !s.isBooked)) {
      return 1;
    }
    return 0;
  }

  function initDedicatedPortal() {
    const portalGate = document.getElementById('portalGateView');
    const portalDashboard = document.getElementById('portalDashboardView');

    if (!portalGate || !portalDashboard) return;

    state.currentUser = getCurrentUser();
    state.dayOffset = pickInitialDayOffset();

    function renderPortalAuth() {
      if (state.currentUser) {
        portalGate.style.display = 'none';
        portalDashboard.style.display = 'block';

        const userName = state.currentUser.name || 'Player';
        const userPhone = state.currentUser.phone || '';
        const initial = userName.charAt(0).toUpperCase();

        const avatarEl = document.getElementById('profileAvatar');
        const nameEl = document.getElementById('profileName');
        const phoneEl = document.getElementById('profilePhone');
        const dName = document.getElementById('profileDetailsName');
        const dPhone = document.getElementById('profileDetailsPhone');
        const bookName = document.getElementById('bookName');
        const bookPhone = document.getElementById('bookPhone');

        if (avatarEl) avatarEl.textContent = initial;
        if (nameEl) nameEl.textContent = userName;
        if (phoneEl) phoneEl.textContent = `+91 ${userPhone}`;
        if (dName) dName.textContent = userName;
        if (dPhone) dPhone.textContent = `+91 ${userPhone}`;
        if (bookName) bookName.value = userName;
        if (bookPhone) bookPhone.value = userPhone;

        renderDateTabs();
        renderSlotsGrid();
        updateSummaryPanel();
        renderBookingHistory();
      } else {
        portalGate.style.display = 'flex';
        portalDashboard.style.display = 'none';
        const mobileBar = document.getElementById('mobileBookingBar');
        if (mobileBar) mobileBar.classList.remove('visible');
      }
    }

    // Gate Login Form
    const gateForm = document.getElementById('gateLoginForm');
    if (gateForm) {
      gateForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const phoneInput = document.getElementById('gatePhone');
        const nameInput = document.getElementById('gateName');
        const phoneErr = document.getElementById('gatePhoneErr');
        const nameErr = document.getElementById('gateNameErr');

        const phone = phoneInput ? phoneInput.value.trim() : '';
        const name = nameInput ? nameInput.value.trim() : '';

        let hasErr = false;
        if (!/^[6-9]\d{9}$/.test(phone)) {
          if (phoneErr) phoneErr.textContent = 'Please enter a valid 10-digit Indian phone number.';
          if (phoneInput) phoneInput.classList.add('error');
          hasErr = true;
        } else {
          if (phoneErr) phoneErr.textContent = '';
          if (phoneInput) phoneInput.classList.remove('error');
        }

        if (!name || name.length < 2) {
          if (nameErr) nameErr.textContent = 'Please enter your name or team name (min 2 characters).';
          if (nameInput) nameInput.classList.add('error');
          hasErr = true;
        } else {
          if (nameErr) nameErr.textContent = '';
          if (nameInput) nameInput.classList.remove('error');
        }

        if (hasErr) return;

        setCurrentUser({ name, phone });
        renderPortalAuth();
        showToast(`Welcome, ${name}!`, 'Select a date and slot to reserve.');
      });
    }

    // One-Tap Client Presentation Demo Button
    const btnDemoLogin = document.getElementById('btnInstantDemoLogin');
    if (btnDemoLogin) {
      btnDemoLogin.addEventListener('click', () => {
        setCurrentUser({ name: 'Aditya Magar', phone: '9604715698' });
        renderPortalAuth();
        showToast('Logged in as Aditya Magar', 'Demo Player Portal ready.');
      });
    }

    // Log out handler
    const logoutBtn = document.getElementById('portalLogoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        setCurrentUser(null);
        state.selectedSlot = null;
        state.selectedDuration = 1;
        renderPortalAuth();
        showToast('Logged out', 'Sign in anytime to manage bookings.');
      });
    }

    // Portal Segmented Tabs
    const tabs = [
      { btn: document.getElementById('tabBtnReserve'), pane: document.getElementById('paneReserve'), key: 'reserve' },
      { btn: document.getElementById('tabBtnHistory'), pane: document.getElementById('paneHistory'), key: 'history' },
      { btn: document.getElementById('tabBtnProfile'), pane: document.getElementById('paneProfile'), key: 'profile' }
    ];

    if (tabs.every(t => t.btn && t.pane)) {
      tabs.forEach(activeTab => {
        activeTab.btn.addEventListener('click', () => {
          tabs.forEach(t => {
            const isMatch = t.key === activeTab.key;
            t.btn.classList.toggle('active', isMatch);
            t.btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
            t.pane.style.display = isMatch ? 'block' : 'none';
          });
          const mobileBar = document.getElementById('mobileBookingBar');
          if (mobileBar) {
            if (activeTab.key === 'reserve' && state.selectedSlot) {
              mobileBar.classList.add('visible');
            } else {
              mobileBar.classList.remove('visible');
            }
          }
          if (activeTab.key === 'history') {
            renderBookingHistory();
          }
        });
      });
    }

    // Mobile floating bar CTA -> smooth scroll to summary panel
    const mobileBarCta = document.getElementById('mobileBarCta');
    const bookingPanel = document.getElementById('bookingPanel');
    if (mobileBarCta && bookingPanel) {
      mobileBarCta.addEventListener('click', () => {
        bookingPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    // Hide mobile floating bar automatically when user scrolls onto the summary panel
    if (bookingPanel && typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver((entries) => {
        const entry = entries[0];
        state.summaryInView = Boolean(entry && entry.isIntersecting);
        const mobileBar = document.getElementById('mobileBookingBar');
        if (!mobileBar) return;
        const reserveVisible = document.getElementById('paneReserve')?.style.display !== 'none';
        if (state.selectedSlot && reserveVisible && !state.summaryInView) {
          mobileBar.classList.add('visible');
        } else {
          mobileBar.classList.remove('visible');
        }
      }, { threshold: 0.2 });
      observer.observe(bookingPanel);
    }

    renderPortalAuth();
  }

  /* -------------------------------------------------------------
     STANDALONE LANDING PAGE (index.html) CONTROLLER
  ------------------------------------------------------------- */
  function initLandingPage() {
    const userBtn = document.getElementById('userAuthBtn');
    const mobileUserLink = document.getElementById('mobileUserLink');
    state.currentUser = getCurrentUser();

    if (userBtn) {
      if (state.currentUser && state.currentUser.name) {
        const firstName = escapeHtml(state.currentUser.name.split(' ')[0]);
        const initial = escapeHtml(state.currentUser.name.charAt(0).toUpperCase());
        userBtn.innerHTML = `
          <span class="user-avatar-initials">${initial}</span>
          <span>${firstName}</span>
        `;
      } else {
        userBtn.innerHTML = `
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          <span>Player Login</span>
        `;
      }
    }

    if (mobileUserLink && state.currentUser && state.currentUser.name) {
      mobileUserLink.textContent = `${state.currentUser.name.split(' ')[0]}'s Bookings & Profile`;
    }
  }

  /* -------------------------------------------------------------
     LIGHTBOX WITH KEYBOARD, SWIPE & RELIABLE DISMISS
  ------------------------------------------------------------- */
  function initLightbox() {
    const modal = document.getElementById('lightboxModal');
    const imgEl = document.getElementById('lightboxImg');
    const captionEl = document.getElementById('lightboxCaption');
    const counterEl = document.getElementById('lightboxCounter');
    const closeBtn = document.getElementById('lightboxClose');
    const prevBtn = document.getElementById('lightboxPrev');
    const nextBtn = document.getElementById('lightboxNext');

    if (!modal || !imgEl) return;

    function showImage(idx) {
      state.lightboxIndex = (idx + GALLERY_ITEMS.length) % GALLERY_ITEMS.length;
      const item = GALLERY_ITEMS[state.lightboxIndex];
      imgEl.src = item.src;
      imgEl.alt = item.title;
      if (captionEl) captionEl.textContent = item.title;
      if (counterEl) counterEl.textContent = `${state.lightboxIndex + 1} / ${GALLERY_ITEMS.length}`;
      modal.classList.add('open');
      document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
      modal.classList.remove('open');
      document.body.style.overflow = '';
    }

    window.closeLightbox = closeLightbox;

    document.querySelectorAll('[data-gallery-index]').forEach(el => {
      const openHandler = () => {
        const idx = parseInt(el.dataset.galleryIndex, 10);
        showImage(idx);
      };
      el.addEventListener('click', openHandler);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openHandler();
        }
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeLightbox();
      });
    }

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.id === 'lightboxModal') {
        closeLightbox();
      }
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showImage(state.lightboxIndex - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showImage(state.lightboxIndex + 1);
      });
    }

    document.addEventListener('keydown', (e) => {
      if (modal.classList.contains('open')) {
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') showImage(state.lightboxIndex - 1);
        if (e.key === 'ArrowRight') showImage(state.lightboxIndex + 1);
      }
    });

    let touchStartX = 0;
    modal.addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    modal.addEventListener('touchend', (e) => {
      const diff = e.changedTouches[0].screenX - touchStartX;
      if (Math.abs(diff) > 50) {
        if (diff > 0) showImage(state.lightboxIndex - 1);
        else showImage(state.lightboxIndex + 1);
      }
    }, { passive: true });
  }

  /* -------------------------------------------------------------
     UNIVERSAL MODAL DISMISSAL
  ------------------------------------------------------------- */
  function initModalDismissals() {
    const allModals = document.querySelectorAll('.app-modal');

    allModals.forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.remove('open');
          document.body.style.overflow = '';
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        allModals.forEach(m => m.classList.remove('open'));
        const drawer = document.getElementById('mobileNavDrawer');
        if (drawer && drawer.classList.contains('open')) {
          drawer.classList.remove('open');
          drawer.setAttribute('aria-hidden', 'true');
        }
        document.body.style.overflow = '';
      }
    });

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        const modalId = btn.dataset.closeModal;
        const target = document.getElementById(modalId);
        if (target) {
          target.classList.remove('open');
          document.body.style.overflow = '';
        }
        if (modalId === 'confirmationModal' && btn.dataset.goHistory === 'true') {
          const histTab = document.getElementById('tabBtnHistory');
          if (histTab) histTab.click();
        }
      });
    });
  }

  function showToast(title, desc = '') {
    const toast = document.getElementById('toastMsg');
    if (!toast) return;

    const tEl = document.getElementById('toastTitle');
    const dEl = document.getElementById('toastDesc');

    if (tEl) tEl.textContent = title;
    if (dEl) {
      dEl.textContent = desc;
      dEl.style.display = desc ? 'block' : 'none';
    }

    toast.classList.add('show');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 3600);
  }

  function initNavigation() {
    const toggleBtn = document.getElementById('navToggleBtn');
    const drawer = document.getElementById('mobileNavDrawer');
    const drawerClose = document.getElementById('mobileDrawerClose');

    function closeDrawer() {
      if (!drawer) return;
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }

    if (toggleBtn && drawer) {
      toggleBtn.addEventListener('click', () => {
        drawer.classList.add('open');
        drawer.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
      });
    }

    if (drawerClose) {
      drawerClose.addEventListener('click', closeDrawer);
    }

    document.querySelectorAll('.mobile-nav-link').forEach(link => {
      link.addEventListener('click', closeDrawer);
    });
  }

  /* -------------------------------------------------------------
     INIT
  ------------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', () => {
    // Shared format pills — also refresh summary panel immediately!
    document.querySelectorAll('.format-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.format-pill').forEach(p => {
          p.classList.remove('active');
          p.setAttribute('aria-pressed', 'false');
        });
        pill.classList.add('active');
        pill.setAttribute('aria-pressed', 'true');
        state.selectedFormat = pill.dataset.format;
        updateSummaryPanel();
      });
    });

    // Duration Stepper — updates slot time range, consecutive slot highlight, and pricing!
    const durMinus = document.getElementById('durMinus');
    const durPlus = document.getElementById('durPlus');
    if (durMinus && durPlus) {
      durMinus.addEventListener('click', () => {
        if (state.selectedDuration > 1) {
          state.selectedDuration--;
          renderSlotsGrid();
          updateSummaryPanel();
        }
      });
      durPlus.addEventListener('click', () => {
        syncSelectedSlotConstraints();
        if (state.selectedDuration < state.maxAvailableDuration) {
          state.selectedDuration++;
          renderSlotsGrid();
          updateSummaryPanel();
        }
      });
    }

    // Payment Mode Toggle
    const payAdvanceBtn = document.getElementById('payModeAdvance');
    const payFullBtn = document.getElementById('payModeFull');
    if (payAdvanceBtn && payFullBtn) {
      payAdvanceBtn.addEventListener('click', () => {
        payAdvanceBtn.classList.add('active');
        payFullBtn.classList.remove('active');
        state.paymentMode = 'advance';
        updateSummaryPanel();
      });
      payFullBtn.addEventListener('click', () => {
        payFullBtn.classList.add('active');
        payAdvanceBtn.classList.remove('active');
        state.paymentMode = 'full';
        updateSummaryPanel();
      });
    }

    // Digits-only sanitization on mobile number inputs
    document.querySelectorAll('input[type="tel"]').forEach(input => {
      input.addEventListener('input', () => {
        input.value = input.value.replace(/\D/g, '').slice(0, 10);
      });
    });

    // Booking submit button
    const confirmBtn = document.getElementById('confirmBookBtn');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', handleBookingSubmission);
    }

    // Mock payment success button
    const mockPaySuccessBtn = document.getElementById('mockPaySuccessBtn');
    if (mockPaySuccessBtn) {
      mockPaySuccessBtn.addEventListener('click', completeMockPayment);
    }

    // Initialize portal vs landing page
    initDedicatedPortal();
    initLandingPage();
    initLightbox();
    initModalDismissals();
    initNavigation();
  });
})(typeof window !== 'undefined' ? window : globalThis);
