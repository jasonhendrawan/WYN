/**
 * JHCWCH Exact Original Client-Side Application
 * Full HD Direct Google Drive Lightbox + Fast Edge Thumbnails
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- PIN ACCESS GATE ---
  const PIN_STORAGE_KEY = 'wyn_pin_unlocked_v1';
  const PIN_SALT = 'wyn-pin-v1:';
  const PIN_EXPECTED_SHA256 = 'e006e104666162381213a72cd4d83da13a49cfe6862140492368d5341b4a758c';
  const PIN_EXPECTED_FNV = '71d1e5f5';

  const pinGateOverlay = document.getElementById('pinGateOverlay');
  const pinGateCard = document.getElementById('pinGateCard');
  const pinDotEls = Array.from(document.querySelectorAll('#pinDots .pin-dot'));
  const pinErrorMsg = document.getElementById('pinErrorMsg');
  const pinKeypad = document.getElementById('pinKeypad');
  const lockSiteBtn = document.getElementById('lockSiteBtn');

  let enteredPin = '';
  let pinChecking = false;

  async function verifyPinCode(pin) {
    const input = PIN_SALT + pin;
    if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
      try {
        const bytes = new TextEncoder().encode(input);
        const digest = await window.crypto.subtle.digest('SHA-256', bytes);
        const hex = Array.from(new Uint8Array(digest))
          .map(b => b.toString(16).padStart(2, '0'))
          .join('');
        return hex === PIN_EXPECTED_SHA256;
      } catch (_) {}
    }
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0') === PIN_EXPECTED_FNV;
  }

  function updatePinDots(isError = false) {
    pinDotEls.forEach((dot, idx) => {
      dot.classList.toggle('filled', idx < enteredPin.length);
      dot.classList.toggle('error', isError);
    });
  }

  async function handlePinDigit(digit) {
    if (pinChecking || document.documentElement.classList.contains('pin-unlocked')) return;
    if (enteredPin.length >= 4) return;
    enteredPin += digit;
    if (pinErrorMsg) pinErrorMsg.textContent = '';
    updatePinDots(false);

    if (enteredPin.length === 4) {
      pinChecking = true;
      const ok = await verifyPinCode(enteredPin);
      if (ok) {
        try { localStorage.setItem(PIN_STORAGE_KEY, 'true'); } catch (_) {}
        if (pinGateOverlay) pinGateOverlay.classList.add('unlocking');
        setTimeout(() => {
          document.documentElement.classList.add('pin-unlocked');
          if (pinGateOverlay) pinGateOverlay.classList.remove('unlocking');
          enteredPin = '';
          pinChecking = false;
          updatePinDots(false);
          if (typeof updateActiveCardVisuals === 'function') updateActiveCardVisuals();
          if (typeof memoryMap !== 'undefined' && memoryMap) memoryMap.invalidateSize();
        }, 260);
      } else {
        if (pinErrorMsg) pinErrorMsg.textContent = 'Incorrect PIN, try again';
        updatePinDots(true);
        if (pinGateCard) {
          pinGateCard.classList.remove('shake');
          void pinGateCard.offsetWidth;
          pinGateCard.classList.add('shake');
        }
        setTimeout(() => {
          enteredPin = '';
          updatePinDots(false);
          if (pinGateCard) pinGateCard.classList.remove('shake');
          pinChecking = false;
        }, 480);
      }
    }
  }

  function handlePinBackspace() {
    if (pinChecking || document.documentElement.classList.contains('pin-unlocked')) return;
    if (enteredPin.length === 0) return;
    enteredPin = enteredPin.slice(0, -1);
    if (pinErrorMsg) pinErrorMsg.textContent = '';
    updatePinDots(false);
  }

  function handlePinClear() {
    if (pinChecking || document.documentElement.classList.contains('pin-unlocked')) return;
    enteredPin = '';
    if (pinErrorMsg) pinErrorMsg.textContent = '';
    updatePinDots(false);
  }

  if (pinKeypad) {
    pinKeypad.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.pinDigit !== undefined) {
        handlePinDigit(btn.dataset.pinDigit);
      } else if (btn.dataset.pinAction === 'backspace') {
        handlePinBackspace();
      } else if (btn.dataset.pinAction === 'clear') {
        handlePinClear();
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (document.documentElement.classList.contains('pin-unlocked')) return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      handlePinDigit(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      handlePinBackspace();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handlePinClear();
    }
  });

  if (lockSiteBtn) {
    lockSiteBtn.addEventListener('click', () => {
      try { localStorage.removeItem(PIN_STORAGE_KEY); } catch (_) {}
      if (typeof closeLightbox === 'function') closeLightbox();
      if (typeof closeGallery === 'function') closeGallery();
      enteredPin = '';
      pinChecking = false;
      if (pinErrorMsg) pinErrorMsg.textContent = '';
      updatePinDots(false);
      document.documentElement.classList.remove('pin-unlocked');
      if (window.lucide) window.lucide.createIcons();
    });
  }

  const data = window.WYN_DATA || { past_dates: [], bucket_list: [], favorites: [] };
  const trips = (data.past_dates || []).filter(t => !t.title.toLowerCase().includes('pap sayang aku'));
  
  // Safe HTML escaping helper
  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Video detection helper (.mp4, .mov, .webm, .m4v)
  function isVideoMedia(itemOrUrl) {
    if (!itemOrUrl) return false;
    if (typeof itemOrUrl === 'object') {
      if (itemOrUrl.type === 'video') return true;
      itemOrUrl = itemOrUrl.url || '';
    }
    const clean = String(itemOrUrl).split('?')[0].toLowerCase();
    return clean.endsWith('.mp4') || clean.endsWith('.mov') || clean.endsWith('.webm') || clean.endsWith('.m4v');
  }

  // Return a safe image thumbnail path (maps video paths to _thumb.jpg)
  function getMediaThumbUrl(url, thumb) {
    const raw = thumb || url || '';
    if (!raw) return '';
    let clean = resolveUrl(raw);
    if (isVideoMedia(clean)) {
      const id = extractGDriveId(url) || extractGDriveId(clean);
      if (id) clean = `gdrive_cache/${id}_thumb.jpg`;
    }
    return clean;
  }

  // Date Helpers for Chronological Sorting & Date Picker
  function parseDateToTimestamp(dateStr) {
    if (!dateStr) return 0;
    const str = String(dateStr).trim();

    // Parse YYYY-MM-DD (or YYYY:MM:DD) in local time to avoid UTC timezone shift
    const isoMatch = str.match(/^(\d{4})[-:](\d{2})[-:](\d{2})/);
    if (isoMatch) {
      const y = parseInt(isoMatch[1], 10);
      const m = parseInt(isoMatch[2], 10) - 1;
      const day = parseInt(isoMatch[3], 10);
      return new Date(y, m, day).getTime();
    }

    const parts = str.match(/^(\d{1,2})[\/\-\s](\d{1,2}|[a-zA-Z]+)[\/\-\s](\d{4})/);
    if (parts) {
      const day = parseInt(parts[1], 10);
      let month = parts[2];
      const year = parseInt(parts[3], 10);
      const months = {
        jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6,
        ags: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11
      };
      if (isNaN(month)) {
        const mKey = month.toLowerCase().slice(0, 3);
        month = months[mKey] !== undefined ? months[mKey] : 0;
      } else {
        month = parseInt(month, 10) - 1;
      }
      return new Date(year, month, day).getTime();
    }

    const d = new Date(str);
    if (!isNaN(d.getTime())) return d.getTime();
    return 0;
  }

  function formatDateToIso(dateStr) {
    const ts = parseDateToTimestamp(dateStr);
    if (!ts) {
      return new Date().toISOString().split('T')[0];
    }
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr) return '';
    const ts = parseDateToTimestamp(dateStr);
    if (!ts) return dateStr;
    const d = new Date(ts);
    const day = d.getDate();
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const month = monthNames[d.getMonth()];
    const year = d.getFullYear();
    return `${day} ${month} ${year}`;
  }

  function formatExifDateDisplay(dateStr) {
    if (!dateStr) return '';
    const clean = dateStr.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3');
    return formatDisplayDate(clean);
  }

  function sortTripsChronologically() {
    trips.sort((a, b) => parseDateToTimestamp(a.date) - parseDateToTimestamp(b.date));
  }

  function applyOverridesToTrips(dateOverrides, coverOverrides) {
    let changed = false;
    trips.forEach(trip => {
      const newDateRaw = (dateOverrides && (dateOverrides[trip.id] || dateOverrides[trip.title])) || trip.date;
      const formattedDate = formatDisplayDate(newDateRaw);
      if (trip.date !== formattedDate) {
        trip.date = formattedDate;
        changed = true;
      }
      const newCover = coverOverrides && (coverOverrides[trip.id] || coverOverrides[trip.title]);
      if (newCover && trip.image_path !== newCover) {
        trip.image_path = newCover;
        changed = true;
      }
    });
    if (changed) sortTripsChronologically();
    return changed;
  }

  // Apply initial cached overrides & uniform '6 Aug 2026' date formatting
  const savedDateOverrides = JSON.parse(localStorage.getItem('trip_date_overrides') || '{}');
  const savedCoverOverrides = JSON.parse(localStorage.getItem('trip_cover_overrides') || '{}');
  applyOverridesToTrips(savedDateOverrides, savedCoverOverrides);
  sortTripsChronologically();

  let bucketList = JSON.parse(localStorage.getItem('wyn_bucket_list')) || (data.bucket_list || []);
  let favorites = JSON.parse(localStorage.getItem('wyn_favorites')) || (data.favorites || []);
  let theme = localStorage.getItem('wyn_theme') || 'dark';

  // --- LIVE CLOUD SYNC ENGINE (Cloudflare Pages Functions + Neon Edge DB) ---
  async function pushToCloud(updates) {
    try {
      const resp = await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (resp.ok) return await resp.json();
    } catch (err) {
      console.warn('Cloud sync push warning:', err);
    }
  }

  let bucketSyncTimer = null;
  function syncBucketListDebounced() {
    localStorage.setItem('wyn_bucket_list', JSON.stringify(bucketList));
    if (bucketSyncTimer) clearTimeout(bucketSyncTimer);
    bucketSyncTimer = setTimeout(() => {
      pushToCloud({ bucket_list: bucketList });
    }, 350);
  }

  async function fetchCloudState() {
    try {
      const resp = await fetch('/api/state', { cache: 'no-store' });
      if (resp.ok) {
        const json = await resp.json();
        if (json && json.ok) return json;
      }
    } catch (_) {}
    return null;
  }

  async function syncFromCloud() {
    try {
      const remote = await fetchCloudState();
      if (!remote) return;

      const localCovers = JSON.parse(localStorage.getItem('trip_cover_overrides') || '{}');
      const localDates = JSON.parse(localStorage.getItem('trip_date_overrides') || '{}');
      const remoteCovers = remote.cover_overrides || {};
      const remoteDates = remote.date_overrides || {};

      // Check if this device has local covers/dates not yet uploaded to the cloud
      let unpushedCovers = {};
      for (const [k, v] of Object.entries(localCovers)) {
        if (!remoteCovers[k]) unpushedCovers[k] = v;
      }
      let unpushedDates = {};
      for (const [k, v] of Object.entries(localDates)) {
        if (!remoteDates[k]) unpushedDates[k] = v;
      }

      // Remote overrides take priority over local so changes on other devices win
      const mergedCovers = { ...localCovers, ...remoteCovers };
      const mergedDates = { ...localDates, ...remoteDates };

      localStorage.setItem('trip_cover_overrides', JSON.stringify(mergedCovers));
      localStorage.setItem('trip_date_overrides', JSON.stringify(mergedDates));

      const tripsChanged = applyOverridesToTrips(mergedDates, mergedCovers);

      let favsChanged = false;
      if (Array.isArray(remote.favorites)) {
        if (JSON.stringify(remote.favorites) !== JSON.stringify(favorites)) {
          favorites = remote.favorites;
          localStorage.setItem('wyn_favorites', JSON.stringify(favorites));
          favsChanged = true;
        }
      } else if (favorites.length > 0) {
        pushToCloud({ favorites });
      }

      let bucketChanged = false;
      if (Array.isArray(remote.bucket_list)) {
        if (JSON.stringify(remote.bucket_list) !== JSON.stringify(bucketList)) {
          bucketList = remote.bucket_list;
          localStorage.setItem('wyn_bucket_list', JSON.stringify(bucketList));
          bucketChanged = true;
        }
      } else if (bucketList.length > 0) {
        pushToCloud({ bucket_list: bucketList });
      }

      // Push any unpushed local cover/date overrides up to the server
      const toPush = {};
      if (Object.keys(unpushedCovers).length > 0) toPush.cover_overrides = mergedCovers;
      if (Object.keys(unpushedDates).length > 0) toPush.date_overrides = mergedDates;
      if (Object.keys(toPush).length > 0) {
        pushToCloud(toPush);
      }

      if (tripsChanged) {
        renderTimeline();
        if (galleryModal && galleryModal.classList.contains('open') && currentEditingTrip) {
          openGalleryModal(currentEditingTrip);
        }
        if (mapInitialized && !mapIsPlaying) {
          renderMap(true);
        }
        updateLightboxCoverBtnState();
      }
      if (tripsChanged || favsChanged) {
        renderHighlights();
        updateStats();
      }
      if (bucketChanged) {
        updateStats();
        renderCountdown();
        if (!document.activeElement || !document.activeElement.classList.contains('keep-input-text')) {
          renderKeepChecklist();
        }
      }
    } catch (err) {
      console.warn('Cloud sync fetch warning:', err);
    }
  }

  // Helper for URL resolution
  function resolveUrl(url) {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return url.replace(/^\/+/, '');
  }

  // Extract Google Drive ID
  function extractGDriveId(url) {
    if (!url) return '';
    const match = url.match(/(?:\/d\/|[?&]id=|\/gdrive_cache\/|^gdrive_cache\/|^)([a-zA-Z0-9_-]{20,})/);
    if (match) {
      return match[1].replace(/_thumb$/, '').replace(/\.(jpg|jpeg|png|mp4|mov|webm|m4v)$/i, '');
    }
    return '';
  }

  // Full HD Local & Direct URLs (uses correctly rotated & transposed local images)
  function getFullHDUrl(url) {
    return resolveUrl(url);
  }

  function getCoverHDUrl(url) {
    return resolveUrl(url);
  }

  // Apply Theme
  document.documentElement.setAttribute('data-theme', theme);
  updateThemeIcon(theme);

  // 1. Calculate Days Together
  function updateDaysTogether() {
    const startDate = new Date('2026-08-02T00:00:00');
    const today = new Date();
    const diffTime = Math.abs(today - startDate);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
    const daysEl = document.getElementById('daysCount');
    if (daysEl) daysEl.textContent = diffDays;
  }
  updateDaysTogether();

  // 2. Update Stats
  function updateStats() {
    const statTimeline = document.getElementById('statTimelineCount');
    const statHighlights = document.getElementById('statHighlightsCount');
    const statMap = document.getElementById('statMapCount');
    const statPlans = document.getElementById('statPlansCount');

    const favSet = new Set(favorites);
    let favCount = 0;
    trips.forEach(t => {
      (t.images || []).forEach(img => {
        const u = typeof img === 'string' ? img : img.url;
        if (favSet.has(u) || favSet.has(resolveUrl(u))) favCount++;
      });
    });

    if (statTimeline) statTimeline.textContent = trips.length;
    if (statHighlights) statHighlights.textContent = favCount;
    if (statMap) statMap.textContent = trips.length;
    if (statPlans) statPlans.textContent = bucketList.length;
  }
  updateStats();

  // 3. Countdown Banner
  function renderCountdown() {
    const banner = document.getElementById('countdownBanner');
    const titleEl = document.getElementById('countdownTitle');
    const daysEl = document.getElementById('countdownDays');
    const dateEl = document.getElementById('countdownDate');

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let futurePlans = [];
    bucketList.forEach(plan => {
      if (plan.completed || !plan.date) return;
      const pDate = new Date(plan.date);
      if (pDate >= today) {
        const diffDays = Math.ceil((pDate - today) / (1000 * 60 * 60 * 24));
        futurePlans.push({ title: plan.idea, days: diffDays, date: plan.date });
      }
    });

    if (futurePlans.length > 0 && banner) {
      futurePlans.sort((a, b) => a.days - b.days);
      const closest = futurePlans[0];
      titleEl.textContent = closest.title;
      daysEl.textContent = closest.days;
      dateEl.textContent = `(${closest.date})`;
      banner.style.display = 'flex';
    } else if (banner) {
      banner.style.display = 'none';
    }
  }
  renderCountdown();

  // 4. Render Horizontal Alternating Timeline with Fluid 1-Card Stepping
  const timelineRow = document.getElementById('timelineRow');
  const scrollContainer = document.querySelector('.timeline-scroll-container');
  let isDown = false;
  let startX = 0;
  let scrollStartLeft = 0;
  let dragMoved = false;
  let isWheelScrolling = false;
  let wheelTimeout = null;

  const getCardColumns = () => timelineRow ? Array.from(timelineRow.querySelectorAll('.timeline-column')) : [];

  const getCurrentCardIndex = () => {
    if (!scrollContainer) return 0;
    const cols = getCardColumns();
    if (!cols.length) return 0;
    const containerCenter = scrollContainer.scrollLeft + scrollContainer.clientWidth / 2;
    let closestIdx = 0;
    let minDistance = Infinity;
    cols.forEach((col, idx) => {
      const colCenter = col.offsetLeft + col.clientWidth / 2;
      const dist = Math.abs(containerCenter - colCenter);
      if (dist < minDistance) {
        minDistance = dist;
        closestIdx = idx;
      }
    });
    return closestIdx;
  };

  const scrollToCard = (index, behavior = 'smooth') => {
    if (!scrollContainer) return;
    const cols = getCardColumns();
    if (!cols.length) return;
    const clampedIndex = Math.max(0, Math.min(index, cols.length - 1));
    const targetCol = cols[clampedIndex];
    if (!targetCol) return;
    const targetLeft = targetCol.offsetLeft - (scrollContainer.clientWidth - targetCol.clientWidth) / 2;
    scrollContainer.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: behavior
    });
  };

  const updateActiveCardVisuals = () => {
    if (!scrollContainer) return;
    const cols = getCardColumns();
    if (!cols.length) return;
    const containerCenter = scrollContainer.scrollLeft + scrollContainer.clientWidth / 2;

    cols.forEach((col) => {
      const card = col.querySelector('.glass-trip-card');
      const dot = col.querySelector('.timeline-center-dot');
      const guide = col.querySelector('.vertical-guide');
      const colCenter = col.offsetLeft + col.clientWidth / 2;
      const dist = Math.abs(containerCenter - colCenter);

      // Active card threshold
      const isActive = dist < (col.clientWidth * 0.45);

      if (card) {
        if (isActive) {
          card.classList.add('is-active-card');
        } else {
          card.classList.remove('is-active-card');
        }
      }
      if (dot) {
        if (isActive) {
          dot.classList.add('active-dot');
        } else {
          dot.classList.remove('active-dot');
        }
      }
      if (guide) {
        if (isActive) {
          guide.classList.add('active-guide');
        } else {
          guide.classList.remove('active-guide');
        }
      }
    });
  };

  if (scrollContainer) {
    scrollContainer.addEventListener('mousedown', (e) => {
      isDown = true;
      dragMoved = false;
      scrollContainer.classList.add('is-dragging');
      startX = e.pageX - scrollContainer.offsetLeft;
      scrollStartLeft = scrollContainer.scrollLeft;
    });

    window.addEventListener('mouseup', () => {
      if (!isDown) return;
      isDown = false;
      scrollContainer.classList.remove('is-dragging');
      // Snap smoothly to nearest card after drag release
      if (dragMoved) {
        const nearestIdx = getCurrentCardIndex();
        scrollToCard(nearestIdx, 'smooth');
        setTimeout(() => { dragMoved = false; }, 50);
      }
    });

    scrollContainer.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - scrollContainer.offsetLeft;
      const walk = (x - startX) * 1.5;
      if (Math.abs(walk) > 6) dragMoved = true;
      scrollContainer.scrollLeft = scrollStartLeft - walk;
    });

    // Fluid 1-Card at-a-time Wheel Stepping
    const handleTimelineWheel = (e) => {
      if (document.querySelector('.custom-modal-backdrop.open, .lightbox-modal-backdrop.open')) return;

      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 8) return;

      e.preventDefault();

      if (isWheelScrolling) return;

      isWheelScrolling = true;
      const currentIdx = getCurrentCardIndex();
      const nextIdx = delta > 0 ? currentIdx + 1 : currentIdx - 1;
      scrollToCard(nextIdx, 'smooth');

      clearTimeout(wheelTimeout);
      wheelTimeout = setTimeout(() => {
        isWheelScrolling = false;
      }, 320); // Snappy, responsive transition throttle
    };

    scrollContainer.addEventListener('wheel', handleTimelineWheel, { passive: false });

    const timelineViewSection = document.getElementById('timelineView');
    if (timelineViewSection) {
      timelineViewSection.addEventListener('wheel', (e) => {
        if (e.currentTarget === timelineViewSection || e.target.closest('#timelineView')) {
          handleTimelineWheel(e);
        }
      }, { passive: false });
    }

    // Passive scroll visual observer
    let ticking = false;
    scrollContainer.addEventListener('scroll', () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          updateActiveCardVisuals();
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });

    // Keyboard Arrow navigation for Timeline
    window.addEventListener('keydown', (e) => {
      if (!document.documentElement.classList.contains('pin-unlocked')) return;
      const activeTimelineView = document.querySelector('#timelineView.active');
      if (!activeTimelineView) return;
      if (document.querySelector('.custom-modal-backdrop.open, .lightbox-modal-backdrop.open')) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const currentIdx = getCurrentCardIndex();
        scrollToCard(currentIdx + 1, 'smooth');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const currentIdx = getCurrentCardIndex();
        scrollToCard(currentIdx - 1, 'smooth');
      }
    });
  }

  function renderTimeline() {
    if (!timelineRow) return;
    const prevScroll = scrollContainer ? scrollContainer.scrollLeft : 0;
    timelineRow.innerHTML = '';

    trips.forEach((trip, index) => {
      const isEven = index % 2 === 0;
      const col = document.createElement('div');
      col.className = 'timeline-column';

      const isVideo = isVideoMedia(trip.image_path);
      const coverGdriveId = extractGDriveId(trip.image_path);
      const coverPoster = coverGdriveId ? `gdrive_cache/${coverGdriveId}_thumb.jpg` : '';
      const mediaCoverHD = getCoverHDUrl(trip.image_path);
      const mediaCount = trip.images ? trip.images.length : 0;
      const safeTitle = escapeHtml(trip.title);
      const safeDate = escapeHtml(trip.date);

      const cardHtml = `
        <div class="glass-trip-card" data-trip-id="${escapeHtml(trip.id)}">
          <div class="trip-card-cover">
            ${isVideo ?
              `<video src="${resolveUrl(trip.image_path)}" ${coverPoster ? `poster="${coverPoster}"` : ''} autoplay loop muted playsinline webkit-playsinline preload="metadata" style="width:100%; height:100%; object-fit:cover;"></video>` :
              `<img src="${mediaCoverHD}" alt="${safeTitle}" loading="lazy" onerror="if(this.src!=='${coverPoster}'&&'${coverPoster}')this.src='${coverPoster}';" />`
            }
            <div class="trip-media-count-badge">
              <i data-lucide="image" style="width: 12px; height: 12px;"></i>
              <span>${mediaCount}</span>
            </div>
          </div>
          <div class="trip-card-info">
            <span class="trip-badge-date">${safeDate}</span>
            <div class="trip-card-title">${safeTitle}</div>
          </div>
        </div>
      `;

      if (isEven) {
        col.innerHTML = `
          <div style="display: flex; flex-direction: column; align-items: center; width: 100%;">
            ${cardHtml}
            <div class="vertical-guide top"></div>
          </div>
          <div class="timeline-axis-row">
            <div class="timeline-line-segment"></div>
            <div class="timeline-center-dot"></div>
            <div class="timeline-line-segment"></div>
          </div>
          <div class="timeline-spacer"></div>
        `;
      } else {
        col.innerHTML = `
          <div class="timeline-spacer"></div>
          <div class="timeline-axis-row">
            <div class="timeline-line-segment"></div>
            <div class="timeline-center-dot"></div>
            <div class="timeline-line-segment"></div>
          </div>
          <div style="display: flex; flex-direction: column; align-items: center; width: 100%;">
            <div class="vertical-guide bottom"></div>
            ${cardHtml}
          </div>
        `;
      }

      col.querySelector('.glass-trip-card').addEventListener('click', (e) => {
        if (dragMoved) {
          e.preventDefault();
          return;
        }
        openGalleryModal(trip);
      });

      timelineRow.appendChild(col);
    });

    if (scrollContainer && prevScroll > 0) {
      scrollContainer.scrollLeft = prevScroll;
    }

    // Update active card states initially
    setTimeout(updateActiveCardVisuals, 100);
  }
  renderTimeline();

  // 5. Revamped Romantic Highlights Memory Wall
  const highlightsGrid = document.getElementById('highlightsGrid');
  const highlightsTotalText = document.getElementById('highlightsTotalText');
  let activeHighlightFilter = 'all';

  // Filter Buttons
  const hlFilterBtns = document.querySelectorAll('.hl-filter-btn');
  hlFilterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      hlFilterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeHighlightFilter = btn.dataset.filter;
      renderHighlights();
    });
  });

  function renderHighlights() {
    if (!highlightsGrid) return;
    highlightsGrid.innerHTML = '';

    const favSet = new Set(favorites);
    let favList = [];

    trips.forEach(trip => {
      (trip.images || []).forEach(img => {
        const u = typeof img === 'string' ? img : img.url;
        const thumb = typeof img === 'object' && img.thumb_url ? img.thumb_url : u;
        const cleanU = resolveUrl(u);

        if (favSet.has(u) || favSet.has(cleanU)) {
          const isVid = isVideoMedia(img);
          favList.push({
            url: u,
            thumbUrl: thumb,
            trip: trip,
            tripTitle: trip.title,
            tripDate: trip.date,
            dateTaken: typeof img === 'object' ? img.date_taken : '',
            type: isVid ? 'video' : 'image',
            isVideo: isVid
          });
        }
      });
    });

    if (highlightsTotalText) {
      highlightsTotalText.textContent = `${favList.length} Favorite ${favList.length === 1 ? 'Memory' : 'Memories'}`;
    }

    // Filter by type
    let filteredList = favList;
    if (activeHighlightFilter === 'photo') {
      filteredList = favList.filter(item => !item.isVideo);
    } else if (activeHighlightFilter === 'video') {
      filteredList = favList.filter(item => item.isVideo);
    }

    if (filteredList.length === 0) {
      highlightsGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1.5rem; background: var(--glass-bg); border: 1px solid var(--border); border-radius: 24px;">
          <div style="width: 64px; height: 64px; border-radius: 50%; background: rgba(236, 72, 153, 0.12); display: flex; align-items: center; justify-content: center; margin: 0 auto 1rem;">
            <i data-lucide="heart" style="width: 32px; height: 32px; color: #ec4899;"></i>
          </div>
          <h3 style="font-family: var(--font-heading); color: var(--text-main); font-size: 1.35rem; margin-bottom: 0.5rem;">No Moments Here Yet</h3>
          <p style="color: var(--text-muted); font-size: 0.9rem; max-width: 420px; margin: 0 auto 1.5rem; line-height: 1.5;">
            ${favList.length === 0 ? 'Click the ❤️ heart icon on any photo in the timeline gallery to collect your favorite memories here!' : 'No items match this filter category.'}
          </p>
          ${favList.length === 0 ? `
            <button id="goToTimelineFromHlBtn" style="background: linear-gradient(135deg, #ec4899, #a855f7); color: #fff; border: none; border-radius: 999px; padding: 0.55rem 1.4rem; font-weight: 700; font-size: 0.88rem; cursor: pointer; box-shadow: 0 4px 15px rgba(236, 72, 153, 0.4);">
              Explore Timeline ✨
            </button>
          ` : ''}
        </div>
      `;

      const goBtn = document.getElementById('goToTimelineFromHlBtn');
      if (goBtn) {
        goBtn.addEventListener('click', () => {
          const timelineTab = document.querySelector('.stat-card[data-tab="timeline"]');
          if (timelineTab) timelineTab.click();
        });
      }

      if (window.lucide) window.lucide.createIcons();
      return;
    }

    filteredList.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'polaroid-highlight-card';
      const cleanThumb = getMediaThumbUrl(item.url, item.thumbUrl);
      const gdriveId = extractGDriveId(item.url);
      const fallbackThumb = gdriveId ? `https://drive.google.com/thumbnail?id=${gdriveId}&sz=w800` : getFullHDUrl(item.url);
      const safeTitle = escapeHtml(item.tripTitle);

      card.innerHTML = `
        <div class="polaroid-media-box">
          <img src="${cleanThumb}" alt="${safeTitle}" loading="lazy" onerror="if(this.src!=='${fallbackThumb}')this.src='${fallbackThumb}';" />
          ${item.isVideo ? `
            <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.25);">
              <div style="background: rgba(15, 12, 30, 0.75); backdrop-filter: blur(6px); border-radius: 50%; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border: 1.5px solid #fff; box-shadow: 0 4px 15px rgba(0,0,0,0.5);">
                <i data-lucide="play" style="width: 20px; height: 20px; fill: #fff; color: #fff; margin-left: 2px;"></i>
              </div>
            </div>
          ` : ''}
          <button class="heart-unfav-btn" title="Remove from favorites">
            <i data-lucide="heart" style="width: 14px; height: 14px; fill: #ec4899; color: #ec4899;"></i>
          </button>
        </div>
        <div class="polaroid-info-bar">
          <div class="polaroid-title">${safeTitle}</div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px;">
            <span class="trip-badge-date" style="font-size: 0.72rem;">${escapeHtml(formatDisplayDate(item.tripDate))}</span>
            ${item.dateTaken ? `<span style="font-size: 0.7rem; color: var(--text-muted);">${escapeHtml(formatExifDateDisplay(item.dateTaken))}</span>` : ''}
          </div>
        </div>
      `;

      // Click card to open fullscreen lightbox
      card.addEventListener('click', (e) => {
        if (!e.target.closest('.heart-unfav-btn')) {
          openLightbox(item.url, item.isVideo ? 'video' : 'image', item.thumbUrl, item.trip, filteredList, idx);
        }
      });

      // Click heart to unfavorite instantly with smooth fade animation
      card.querySelector('.heart-unfav-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(item.url);
        updateStats();
        card.style.transition = 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)';
        card.style.opacity = '0';
        card.style.transform = 'scale(0.85) translateY(10px)';
        setTimeout(() => {
          renderHighlights();
        }, 220);
      });

      highlightsGrid.appendChild(card);
    });

    if (window.lucide) window.lucide.createIcons();
  }

  // 6. Native Interactive Leaflet Memory Map & Journey Visualizer
  let memoryMap = null;
  let activeBaseLayer = null;
  let mapMarkers = [];
  let mapDayStopMarkers = [];
  let mapPathPolylines = [];
  let mapMovingMarker = null;
  let mapCurrentMode = 'all'; // 'all' | 'day'
  let mapSelectedDayIndex = 0;
  let mapLocations = [];
  let mapIsPlaying = false;
  let mapPlayIndex = 0;
  let mapSpeedMultiplier = 1;
  let mapPlayTimer = null;
  let mapFlyTimer = null;
  let mapAutoReturnTimer = null;
  let mapInitialized = false;

  const mapBackAllBtn = document.getElementById('mapBackAllBtn');
  const mapPlayBtn = document.getElementById('mapPlayBtn');
  const mapPlayIcon = document.getElementById('mapPlayIcon');
  const mapPlayLabel = document.getElementById('mapPlayLabel');
  const mapSpeedBtn = document.getElementById('mapSpeedBtn');
  const mapStatusText = document.getElementById('mapJourneyStatus');

  function buildBasemapLayer(isLight) {
    if (isLight) {
      return L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri',
        maxNativeZoom: 18,
        maxZoom: 19
      });
    }
    return L.layerGroup([
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri',
        maxNativeZoom: 16,
        maxZoom: 19
      }),
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
        maxNativeZoom: 16,
        maxZoom: 19
      })
    ]);
  }

  function updateMapTheme() {
    if (!memoryMap) return;
    if (activeBaseLayer) {
      memoryMap.removeLayer(activeBaseLayer);
      activeBaseLayer = null;
    }
    activeBaseLayer = buildBasemapLayer(theme === 'light');
    activeBaseLayer.addTo(memoryMap);
    // Keep tile layers behind overlays/markers
    if (typeof activeBaseLayer.bringToBack === 'function') {
      activeBaseLayer.bringToBack();
    } else if (typeof activeBaseLayer.eachLayer === 'function') {
      activeBaseLayer.eachLayer((l) => {
        if (typeof l.bringToBack === 'function') l.bringToBack();
      });
    }
  }

  function createNumberedPin(num) {
    return L.divIcon({
      className: 'leaflet-custom-marker',
      html: `<div class="custom-pin-container">
              <div class="pin-pulse"></div>
              <div class="pin-teardrop">
                <div class="pin-inner-number">${num}</div>
              </div>
            </div>`,
      iconSize: [38, 48],
      iconAnchor: [19, 44],
      popupAnchor: [0, -42]
    });
  }

  function createStopIcon(sidx) {
    return L.divIcon({
      className: 'stop-numbered-marker',
      html: `<div class="stop-dot-number">${sidx + 1}</div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      popupAnchor: [0, -10]
    });
  }

  function createTravelerIcon() {
    return L.divIcon({
      className: 'traveler-marker',
      html: '<div class="traveling-avatar">🚘</div>',
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
  }

  function clearAllMapTimers() {
    if (mapPlayTimer) { clearTimeout(mapPlayTimer); mapPlayTimer = null; }
    if (mapFlyTimer) { clearTimeout(mapFlyTimer); mapFlyTimer = null; }
    if (mapAutoReturnTimer) { clearTimeout(mapAutoReturnTimer); mapAutoReturnTimer = null; }
  }

  function clearMapLayers() {
    if (!memoryMap) return;
    mapMarkers.forEach(m => memoryMap.removeLayer(m));
    mapDayStopMarkers.forEach(m => memoryMap.removeLayer(m));
    mapPathPolylines.forEach(p => memoryMap.removeLayer(p));
    mapMarkers = [];
    mapDayStopMarkers = [];
    mapPathPolylines = [];
    if (mapMovingMarker) {
      memoryMap.removeLayer(mapMovingMarker);
      mapMovingMarker = null;
    }
  }

  function resetMapPlayButton() {
    mapIsPlaying = false;
    mapPlayIndex = 0;
    clearAllMapTimers();
    if (mapPlayIcon) mapPlayIcon.textContent = '▶';
    if (mapPlayLabel) mapPlayLabel.textContent = 'Play';
    if (mapPlayBtn) mapPlayBtn.classList.remove('active');
  }

  function stopMapJourney() {
    mapIsPlaying = false;
    clearAllMapTimers();
    const targetList = mapCurrentMode === 'all' ? mapMarkers : (mapDayStopMarkers.length > 0 ? mapDayStopMarkers : mapMarkers);
    if (mapPlayIndex >= targetList.length && targetList.length > 0) {
      if (mapPlayIcon) mapPlayIcon.textContent = '🔁';
      if (mapPlayLabel) mapPlayLabel.textContent = 'Replay';
    } else {
      if (mapPlayIcon) mapPlayIcon.textContent = '▶';
      if (mapPlayLabel) mapPlayLabel.textContent = 'Play';
    }
    if (mapPlayBtn) mapPlayBtn.classList.remove('active');
  }

  // Spread overlapping pins (e.g. fallback Jakarta coordinates) evenly on a small ring
  function computeSpreadCoords(locations) {
    const spread = locations.map(l => [l.lat, l.lng]);
    const visited = new Set();
    const threshold = 0.002;
    const ringRadius = 0.0045;

    for (let i = 0; i < locations.length; i++) {
      if (visited.has(i)) continue;
      const cluster = [i];
      visited.add(i);
      for (let j = i + 1; j < locations.length; j++) {
        if (visited.has(j)) continue;
        if (Math.abs(locations[i].lat - locations[j].lat) < threshold &&
            Math.abs(locations[i].lng - locations[j].lng) < threshold) {
          cluster.push(j);
          visited.add(j);
        }
      }
      if (cluster.length > 1) {
        const centerLat = cluster.reduce((sum, idx) => sum + locations[idx].lat, 0) / cluster.length;
        const centerLng = cluster.reduce((sum, idx) => sum + locations[idx].lng, 0) / cluster.length;
        cluster.forEach((locIdx, k) => {
          const angle = (2 * Math.PI * k) / cluster.length - Math.PI / 2;
          spread[locIdx] = [
            centerLat + Math.sin(angle) * ringRadius,
            centerLng + Math.cos(angle) * ringRadius
          ];
        });
      }
    }
    return spread;
  }

  // Collapse consecutive generic "Stop #N" pins within ~150m
  function collapseGenericStops(stops) {
    if (!Array.isArray(stops) || stops.length <= 1) return stops || [];
    const result = [];
    for (const st of stops) {
      if (!st || !Array.isArray(st.coords) || st.coords.length !== 2) continue;
      const isGeneric = !st.name || /^Stop #\d+$/i.test(String(st.name).trim());
      if (isGeneric && result.length > 0) {
        const prev = result[result.length - 1];
        if (Math.abs(st.coords[0] - prev.coords[0]) < 0.0015 &&
            Math.abs(st.coords[1] - prev.coords[1]) < 0.0015) {
          continue;
        }
      }
      result.push(st);
    }
    return result;
  }

  function buildPopupHtml(loc, displayIndex, includeRouteBtn) {
    const thumbUrl = getMediaThumbUrl(loc.image);
    const gdriveId = extractGDriveId(loc.image);
    const fallbackThumb = gdriveId ? `https://drive.google.com/thumbnail?id=${gdriveId}&sz=w800` : '';
    const safeTitle = escapeHtml(loc.title);
    const safeDate = escapeHtml(loc.date);
    const stopsCount = loc.cleanStops.length > 0 ? loc.cleanStops.length : 1;

    const mediaHtml = thumbUrl ? `
      <img src="${escapeHtml(thumbUrl)}" alt="${safeTitle}" class="map-popup-thumb"
        onerror="if('${fallbackThumb}' && this.src!=='${fallbackThumb}'){this.src='${fallbackThumb}';}else{this.style.display='none';}" />
    ` : '';

    const routeBtnHtml = includeRouteBtn
      ? `<button type="button" class="map-popup-btn" data-map-action="play-day" data-day-index="${displayIndex}">▶ Play Day Route (${stopsCount} ${stopsCount === 1 ? 'stop' : 'stops'})</button>`
      : '';

    return `
      <div class="map-popup-card">
        ${mediaHtml}
        <strong class="map-popup-title">${displayIndex + 1}. ${safeTitle}</strong>
        <span class="map-popup-date">${safeDate}</span>
        <div class="map-popup-meta">${loc.count ? `${loc.count} memories captured 📸` : 'Visited Spot 📍'}</div>
        <div class="map-popup-actions">
          ${routeBtnHtml}
          <button type="button" class="map-popup-btn map-popup-btn-secondary" data-map-action="open-photos" data-day-index="${displayIndex}">📸 Photos</button>
        </div>
      </div>
    `;
  }

  function renderAllTripsView() {
    if (!memoryMap) return;
    stopMapJourney();
    mapCurrentMode = 'all';
    clearMapLayers();
    resetMapPlayButton();
    if (mapBackAllBtn) mapBackAllBtn.style.display = 'none';

    const spreadCoords = computeSpreadCoords(mapLocations);
    const bounds = [];

    mapLocations.forEach((loc, index) => {
      const latlng = spreadCoords[index];
      bounds.push(latlng);

      const marker = L.marker(latlng, { icon: createNumberedPin(index + 1) })
        .addTo(memoryMap)
        .bindPopup(buildPopupHtml(loc, index, true), { maxWidth: 260 });
      marker._locData = loc;
      marker._index = index;
      mapMarkers.push(marker);
    });

    if (bounds.length > 0) {
      memoryMap.fitBounds(bounds, { padding: [55, 55], maxZoom: 14 });
    }
    if (mapStatusText) {
      mapStatusText.textContent = `📍 ${mapLocations.length} Adventures`;
    }
  }

  function renderDayRouteView(dayIdx, autoPlay = false) {
    if (!memoryMap) return;
    stopMapJourney();
    mapCurrentMode = 'day';
    mapSelectedDayIndex = dayIdx;
    clearMapLayers();
    resetMapPlayButton();
    if (mapBackAllBtn) mapBackAllBtn.style.display = 'inline-flex';

    const loc = mapLocations[dayIdx];
    if (!loc) return;

    const bounds = [];

    if (loc.lat && loc.lng) {
      bounds.push([loc.lat, loc.lng]);
      const marker = L.marker([loc.lat, loc.lng], { icon: createNumberedPin(dayIdx + 1) })
        .addTo(memoryMap)
        .bindPopup(buildPopupHtml(loc, dayIdx, false), { maxWidth: 260 });
      marker._locData = loc;
      mapMarkers.push(marker);
    }

    const stops = loc.cleanStops;
    stops.forEach((st, sidx) => {
      if (st.coords) {
        bounds.push(st.coords);
        const stopName = escapeHtml(st.name || `Stop #${sidx + 1}`);
        const stopTime = escapeHtml(st.time || loc.date);
        const sMarker = L.marker(st.coords, { icon: createStopIcon(sidx) })
          .addTo(memoryMap)
          .bindPopup(
            `<div class="map-popup-card" style="min-width:140px;">
              <strong class="map-popup-title" style="font-size:12px;">${sidx + 1}. ${stopName}</strong>
              <span class="map-popup-date" style="margin-bottom:0;">${stopTime}</span>
            </div>`
          );
        sMarker._stopData = st;
        sMarker._stopIdx = sidx;
        mapDayStopMarkers.push(sMarker);
      }
    });

    if (loc.path && loc.path.length > 1) {
      loc.path.forEach(pt => bounds.push(pt));
      const dayPolyline = L.polyline(loc.path, {
        color: '#ec4899',
        weight: 4.5,
        opacity: 0.95,
        className: 'journey-polyline'
      }).addTo(memoryMap);
      mapPathPolylines.push(dayPolyline);
    }

    if (bounds.length > 0) {
      memoryMap.fitBounds(bounds, { padding: [55, 55], maxZoom: 15 });
    }
    if (mapStatusText) {
      const stopCount = stops.length || 1;
      mapStatusText.textContent = `📅 ${dayIdx + 1}. ${loc.title} (${stopCount} ${stopCount === 1 ? 'stop' : 'stops'})`;
    }

    if (autoPlay) {
      mapPlayTimer = setTimeout(() => {
        startMapJourney();
      }, 400);
    }
  }

  function stepMapJourney() {
    if (!memoryMap) return;
    const targetList = mapCurrentMode === 'all' ? mapMarkers : (mapDayStopMarkers.length > 0 ? mapDayStopMarkers : mapMarkers);

    if (!mapIsPlaying || mapPlayIndex >= targetList.length) {
      stopMapJourney();
      if (mapPlayIndex >= targetList.length && targetList.length > 0) {
        if (mapCurrentMode === 'day') {
          if (mapStatusText) mapStatusText.textContent = '✨ Day Route Complete! Returning...';
          if (mapPlayLabel) mapPlayLabel.textContent = 'Replay';
          if (mapPlayIcon) mapPlayIcon.textContent = '🔁';
          mapAutoReturnTimer = setTimeout(() => {
            if (!mapIsPlaying && mapCurrentMode === 'day') {
              renderAllTripsView();
            }
          }, 2200);
        } else {
          if (mapStatusText) mapStatusText.textContent = '✨ All Adventures Completed!';
          if (mapPlayLabel) mapPlayLabel.textContent = 'Replay';
          if (mapPlayIcon) mapPlayIcon.textContent = '🔁';
        }
      }
      return;
    }

    const marker = targetList[mapPlayIndex];
    const latLng = marker.getLatLng();

    if (mapCurrentMode === 'all') {
      const loc = marker._locData;
      if (mapStatusText) mapStatusText.textContent = `📍 (${mapPlayIndex + 1}/${targetList.length}) ${loc.title} • ${loc.date}`;
    } else {
      const loc = mapLocations[mapSelectedDayIndex];
      const stopObj = marker._stopData;
      const stopName = (stopObj && stopObj.name) ? stopObj.name : `Stop ${mapPlayIndex + 1}`;
      const stopTime = (stopObj && stopObj.time) ? stopObj.time : loc.date;
      if (mapStatusText) mapStatusText.textContent = `📍 ${mapPlayIndex + 1}. ${stopName} (${stopTime})`;
    }

    if (!mapMovingMarker) {
      mapMovingMarker = L.marker([latLng.lat, latLng.lng], { icon: createTravelerIcon(), zIndexOffset: 2000 }).addTo(memoryMap);
    } else {
      mapMovingMarker.setLatLng([latLng.lat, latLng.lng]);
    }

    const flyDuration = 1.5 / mapSpeedMultiplier;
    memoryMap.flyTo([latLng.lat, latLng.lng], Math.max(memoryMap.getZoom(), mapCurrentMode === 'all' ? 13 : 15), {
      animate: true,
      duration: flyDuration
    });

    mapFlyTimer = setTimeout(() => {
      if (!mapIsPlaying) return;
      marker.openPopup();
      mapPlayIndex++;
      mapPlayTimer = setTimeout(stepMapJourney, 2000 / mapSpeedMultiplier);
    }, flyDuration * 1000);
  }

  function startMapJourney() {
    const targetList = mapCurrentMode === 'all' ? mapMarkers : (mapDayStopMarkers.length > 0 ? mapDayStopMarkers : mapMarkers);
    if (targetList.length === 0) return;
    if (mapPlayIndex >= targetList.length) mapPlayIndex = 0;
    clearAllMapTimers();
    mapIsPlaying = true;
    if (mapPlayIcon) mapPlayIcon.textContent = '⏸';
    if (mapPlayLabel) mapPlayLabel.textContent = 'Pause';
    if (mapPlayBtn) mapPlayBtn.classList.add('active');
    stepMapJourney();
  }

  function buildMapLocations() {
    const sortedTrips = [...trips].sort((a, b) => parseDateToTimestamp(a.date) - parseDateToTimestamp(b.date));
    return sortedTrips
      .filter(trip => trip.location && Array.isArray(trip.location) && trip.location.length === 2)
      .map(trip => ({
        id: trip.id,
        title: trip.title,
        date: trip.date,
        lat: Number(trip.location[0]),
        lng: Number(trip.location[1]),
        image: trip.image_path || '',
        count: trip.images ? trip.images.length : 0,
        stops: trip.timeline_stops || [],
        cleanStops: collapseGenericStops(trip.timeline_stops || []),
        path: trip.timeline_path || [],
        trip: trip
      }));
  }

  function renderMap(forceRebuild = false) {
    const mapContainer = document.getElementById('memoryMap');
    if (!mapContainer || typeof L === 'undefined') return;

    mapLocations = buildMapLocations();

    if (!mapInitialized) {
      memoryMap = L.map(mapContainer, {
        center: [-6.2088, 106.8456],
        zoom: 11,
        zoomControl: false,
        preferCanvas: true
      });
      L.control.zoom({ position: 'topright' }).addTo(memoryMap);
      updateMapTheme();

      // Delegate popup action buttons cleanly without inline onclick escaping
      memoryMap.on('popupopen', (e) => {
        const popupEl = e.popup.getElement();
        if (!popupEl) return;
        popupEl.querySelectorAll('[data-map-action]').forEach((btn) => {
          btn.onclick = (ev) => {
            ev.stopPropagation();
            const action = btn.dataset.mapAction;
            const dayIndex = parseInt(btn.dataset.dayIndex, 10);
            if (isNaN(dayIndex)) return;
            if (action === 'play-day') {
              renderDayRouteView(dayIndex, true);
            } else if (action === 'open-photos' && mapLocations[dayIndex]) {
              openGalleryModal(mapLocations[dayIndex].trip);
            }
          };
        });
      });

      mapInitialized = true;
      renderAllTripsView();
    } else if (forceRebuild) {
      if (mapCurrentMode === 'day' && mapLocations[mapSelectedDayIndex]) {
        renderDayRouteView(mapSelectedDayIndex, false);
      } else {
        renderAllTripsView();
      }
    }

    setTimeout(() => {
      if (memoryMap) memoryMap.invalidateSize();
    }, 60);
  }

  if (mapBackAllBtn) {
    mapBackAllBtn.addEventListener('click', () => renderAllTripsView());
  }
  if (mapPlayBtn) {
    mapPlayBtn.addEventListener('click', () => {
      if (mapIsPlaying) {
        stopMapJourney();
      } else {
        startMapJourney();
      }
    });
  }
  if (mapSpeedBtn) {
    const mapSpeeds = [1, 2, 4];
    let mapSpeedIdx = 0;
    mapSpeedBtn.addEventListener('click', () => {
      mapSpeedIdx = (mapSpeedIdx + 1) % mapSpeeds.length;
      mapSpeedMultiplier = mapSpeeds[mapSpeedIdx];
      mapSpeedBtn.textContent = `${mapSpeedMultiplier}x`;
    });
  }

  // 7. Google Keep Style Pure Interactive Checklist
  const keepActiveList = document.getElementById('keepActiveList');
  const keepAddInput = document.getElementById('keepAddInput');
  const keepCompletedToggle = document.getElementById('keepCompletedToggle');
  const keepCompletedList = document.getElementById('keepCompletedList');
  const keepCompletedCountLabel = document.getElementById('keepCompletedCountLabel');
  const keepChevronIcon = document.getElementById('keepChevronIcon');
  let completedExpanded = false;

  function renderKeepChecklist(focusIdx = null) {
    if (!keepActiveList || !keepCompletedList) return;
    keepActiveList.innerHTML = '';
    keepCompletedList.innerHTML = '';

    const completedItems = bucketList.filter(b => b.completed);
    const uncompletedItems = bucketList.filter(b => !b.completed);
    const progressSummary = document.getElementById('plansProgressSummary');

    if (progressSummary) {
      progressSummary.textContent = `${completedItems.length} of ${bucketList.length} completed ✨`;
    }

    // Render Active (Uncompleted) Items
    uncompletedItems.forEach((plan) => {
      const globalIdx = bucketList.indexOf(plan);
      const row = createKeepRow(plan, globalIdx, false);
      keepActiveList.appendChild(row);
    });

    // Render Completed Section
    if (completedItems.length > 0 && keepCompletedToggle) {
      keepCompletedToggle.style.display = 'flex';
      if (keepCompletedCountLabel) {
        keepCompletedCountLabel.textContent = `${completedItems.length} Completed ${completedItems.length === 1 ? 'item' : 'items'}`;
      }
      keepCompletedList.style.display = completedExpanded ? 'flex' : 'none';
      if (keepChevronIcon) {
        keepChevronIcon.style.transform = completedExpanded ? 'rotate(0deg)' : 'rotate(-90deg)';
      }

      completedItems.forEach((plan) => {
        const globalIdx = bucketList.indexOf(plan);
        const row = createKeepRow(plan, globalIdx, true);
        keepCompletedList.appendChild(row);
      });
    } else if (keepCompletedToggle) {
      keepCompletedToggle.style.display = 'none';
      keepCompletedList.style.display = 'none';
    }

    if (focusIdx !== null) {
      const inputs = document.querySelectorAll('.keep-input-text');
      if (inputs[focusIdx]) {
        inputs[focusIdx].focus();
        inputs[focusIdx].setSelectionRange(inputs[focusIdx].value.length, inputs[focusIdx].value.length);
      }
    }

    if (window.lucide) window.lucide.createIcons();
  }

  function createKeepRow(plan, globalIdx, isCompleted) {
    const row = document.createElement('div');
    row.className = 'keep-item-row';

    row.innerHTML = `
      <input type="checkbox" class="keep-checkbox" ${isCompleted ? 'checked' : ''} aria-label="Toggle task" />
      <input type="text" class="keep-input-text ${isCompleted ? 'completed' : ''}" placeholder="List item" />
      <button class="keep-delete-btn" title="Delete item">
        <i data-lucide="x" style="width: 14px; height: 14px;"></i>
      </button>
    `;

    const checkbox = row.querySelector('.keep-checkbox');
    const input = row.querySelector('.keep-input-text');
    const deleteBtn = row.querySelector('.keep-delete-btn');
    input.value = plan.idea || '';

    // Checkbox toggle
    checkbox.addEventListener('change', () => {
      plan.completed = checkbox.checked;
      syncBucketListDebounced();
      updateStats();
      renderCountdown();
      renderKeepChecklist();
    });

    // Realtime typing
    input.addEventListener('input', () => {
      plan.idea = input.value;
      syncBucketListDebounced();
      renderCountdown();
    });

    // Keyboard navigation (Enter / Backspace / Arrows)
    input.addEventListener('keydown', (e) => {
      const allInputs = Array.from(document.querySelectorAll('.keep-input-text'));
      const currentIdx = allInputs.indexOf(input);

      if (e.key === 'Enter') {
        e.preventDefault();
        const newItem = { idea: '', category: 'General', date: '', notes: '', completed: false, trip_id: '' };
        bucketList.splice(globalIdx + 1, 0, newItem);
        syncBucketListDebounced();
        updateStats();
        renderKeepChecklist(currentIdx + 1);
      } else if (e.key === 'Backspace' && input.value === '') {
        e.preventDefault();
        bucketList.splice(globalIdx, 1);
        syncBucketListDebounced();
        updateStats();
        renderCountdown();
        renderKeepChecklist(Math.max(0, currentIdx - 1));
      } else if (e.key === 'ArrowDown' && currentIdx < allInputs.length - 1) {
        e.preventDefault();
        allInputs[currentIdx + 1].focus();
      } else if (e.key === 'ArrowUp' && currentIdx > 0) {
        e.preventDefault();
        allInputs[currentIdx - 1].focus();
      }
    });

    // Delete button
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      bucketList.splice(globalIdx, 1);
      syncBucketListDebounced();
      updateStats();
      renderCountdown();
      renderKeepChecklist();
    });

    return row;
  }

  // "+ List item" input handler
  if (keepAddInput) {
    keepAddInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = keepAddInput.value.trim();
        if (val) {
          bucketList.push({ idea: val, category: 'General', date: '', notes: '', completed: false, trip_id: '' });
          syncBucketListDebounced();
          keepAddInput.value = '';
          updateStats();
          renderCountdown();
          renderKeepChecklist();
          // Keep focus in add input for fast typing
          keepAddInput.focus();
        }
      }
    });
  }

  // Completed items toggle
  if (keepCompletedToggle) {
    keepCompletedToggle.addEventListener('click', () => {
      completedExpanded = !completedExpanded;
      if (keepCompletedList) {
        keepCompletedList.style.display = completedExpanded ? 'flex' : 'none';
      }
      if (keepChevronIcon) {
        keepChevronIcon.style.transform = completedExpanded ? 'rotate(0deg)' : 'rotate(-90deg)';
      }
    });
  }

  // 8. Tab Switching (4 Tabs)
  const statCards = document.querySelectorAll('.stat-card');
  const sections = document.querySelectorAll('.view-section');

  statCards.forEach(card => {
    card.addEventListener('click', () => {
      const tab = card.dataset.tab;
      statCards.forEach(c => c.className = 'stat-card');
      card.classList.add(`active-${tab}`);

      sections.forEach(s => s.classList.remove('active'));
      const activeSection = document.getElementById(`${tab}View`);
      if (activeSection) activeSection.classList.add('active');

      if (tab === 'timeline') renderTimeline();
      if (tab === 'highlights') renderHighlights();
      if (tab === 'map') renderMap();
      if (tab === 'plans') renderKeepChecklist();

      if (window.lucide) window.lucide.createIcons();
    });
  });

  // 9. Gallery Modal (Thumbnail Image + Play Badge for Videos)
  const galleryModal = document.getElementById('galleryModal');
  const closeGalleryModal = document.getElementById('closeGalleryModal');
  const galleryModalDate = document.getElementById('galleryModalDate');
  const editGalleryDateBtn = document.getElementById('editGalleryDateBtn');
  const galleryDateEditContainer = document.getElementById('galleryDateEditContainer');
  const galleryDateEditInput = document.getElementById('galleryDateEditInput');
  const saveGalleryDateBtn = document.getElementById('saveGalleryDateBtn');
  const cancelGalleryDateBtn = document.getElementById('cancelGalleryDateBtn');
  const galleryModalTitle = document.getElementById('galleryModalTitle');
  const galleryModalDesc = document.getElementById('galleryModalDesc');
  const galleryModalGrid = document.getElementById('galleryModalGrid');

  let currentEditingTrip = null;

  if (editGalleryDateBtn && galleryDateEditContainer) {
    editGalleryDateBtn.addEventListener('click', () => {
      if (!currentEditingTrip) return;
      galleryDateEditInput.value = formatDateToIso(currentEditingTrip.date);
      galleryDateEditContainer.style.display = 'inline-flex';
      editGalleryDateBtn.style.display = 'none';
      if (typeof galleryDateEditInput.showPicker === 'function') {
        try { galleryDateEditInput.showPicker(); } catch (err) {}
      } else {
        galleryDateEditInput.focus();
      }
    });

    cancelGalleryDateBtn.addEventListener('click', () => {
      galleryDateEditContainer.style.display = 'none';
      editGalleryDateBtn.style.display = 'inline-flex';
    });

    const handleSaveDate = () => {
      if (!currentEditingTrip) return;
      const isoVal = galleryDateEditInput.value;
      if (isoVal) {
        const displayDate = formatDisplayDate(isoVal);
        currentEditingTrip.date = displayDate;
        galleryModalDate.textContent = displayDate;

        // Persist date overrides to localStorage & live cloud server
        const dateOverrides = JSON.parse(localStorage.getItem('trip_date_overrides') || '{}');
        dateOverrides[currentEditingTrip.title] = displayDate;
        if (currentEditingTrip.id) dateOverrides[currentEditingTrip.id] = displayDate;
        localStorage.setItem('trip_date_overrides', JSON.stringify(dateOverrides));
        pushToCloud({ date_overrides: dateOverrides });

        // Re-sort chronologically and rearrange timeline cards
        sortTripsChronologically();
        renderTimeline();
        renderHighlights();
        updateStats();
      }
      galleryDateEditContainer.style.display = 'none';
      editGalleryDateBtn.style.display = 'inline-flex';
    };

    saveGalleryDateBtn.addEventListener('click', handleSaveDate);
    galleryDateEditInput.addEventListener('change', handleSaveDate);
    galleryDateEditInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleSaveDate();
      if (e.key === 'Escape') {
        galleryDateEditContainer.style.display = 'none';
        editGalleryDateBtn.style.display = 'inline-flex';
      }
    });
  }

  // Toast Notification Helper
  let toastTimer = null;
  function showToast(message, iconName = 'sparkles') {
    const toast = document.getElementById('toastNotification');
    if (!toast) return;
    toast.innerHTML = `<i data-lucide="${iconName}" style="width: 16px; height: 16px; color: #ec4899;"></i> <span>${message}</span>`;
    toast.classList.add('show');
    if (window.lucide) window.lucide.createIcons();
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2400);
  }

  // Check if a media item is the active cover for a trip
  function isTripCover(trip, url, thumb) {
    if (!trip || !trip.image_path) return false;
    const currentCover = resolveUrl(trip.image_path);
    const cleanU = resolveUrl(url);
    const cleanT = resolveUrl(thumb || url);
    const currentId = extractGDriveId(currentCover);
    const uId = extractGDriveId(cleanU) || extractGDriveId(cleanT);
    if (currentId && uId && currentId === uId) return true;
    return currentCover === cleanU || currentCover === cleanT;
  }

  // Set the cover photo / video for a trip
  function setTripCover(trip, targetPath) {
    if (!trip || !targetPath) return;
    const cleanPath = resolveUrl(targetPath);
    trip.image_path = cleanPath;

    // Persist cover override to localStorage & live cloud server
    const coverOverrides = JSON.parse(localStorage.getItem('trip_cover_overrides') || '{}');
    coverOverrides[trip.title] = cleanPath;
    if (trip.id) coverOverrides[trip.id] = cleanPath;
    localStorage.setItem('trip_cover_overrides', JSON.stringify(coverOverrides));
    pushToCloud({ cover_overrides: coverOverrides });

    // Instantly refresh timeline cards
    renderTimeline();

    // Re-render gallery modal items if open
    if (galleryModal && galleryModal.classList.contains('open') && currentEditingTrip === trip) {
      openGalleryModal(trip);
    }

    // Update lightbox button if open
    updateLightboxCoverBtnState();

    showToast(`Cover synced for "${trip.title}" across all devices! ✨`, 'check');
  }

  function openGalleryModal(trip) {
    if (!galleryModal) return;
    currentEditingTrip = trip;
    galleryModalDate.textContent = formatDisplayDate(trip.date);
    galleryModalTitle.textContent = trip.title;
    galleryModalDesc.textContent = trip.description || '';

    // Reset date edit state
    if (galleryDateEditContainer) galleryDateEditContainer.style.display = 'none';
    if (editGalleryDateBtn) editGalleryDateBtn.style.display = 'inline-flex';

    galleryModalGrid.innerHTML = '';
    const images = trip.images || [];
    const galleryMediaList = images.map(img => {
      const u = typeof img === 'string' ? img : img.url;
      const th = typeof img === 'object' && img.thumb_url ? img.thumb_url : u;
      const isVid = isVideoMedia(img);
      return { url: u, thumbUrl: th, type: isVid ? 'video' : 'image', isVideo: isVid, trip: trip };
    });

    images.forEach((img, idx) => {
      const url = typeof img === 'string' ? img : img.url;
      const thumb = typeof img === 'object' && img.thumb_url ? img.thumb_url : url;
      const isVideo = isVideoMedia(img);
      const cleanUrl = resolveUrl(url);
      const gdriveId = extractGDriveId(url);
      const cleanThumb = getMediaThumbUrl(url, thumb);
      const fallbackThumb = gdriveId ? `https://drive.google.com/thumbnail?id=${gdriveId}&sz=w800` : getFullHDUrl(url);
      const dateTaken = typeof img === 'object' ? (img.date_taken || '') : '';
      const isFav = favorites.includes(url) || favorites.includes(cleanUrl);
      const isCover = isTripCover(trip, url, thumb);

      const item = document.createElement('div');
      item.className = `gallery-grid-item ${isCover ? 'is-cover' : ''}`;

      item.innerHTML = `
        <img src="${cleanThumb}" alt="Photo" loading="lazy" onerror="if(this.src!=='${fallbackThumb}')this.src='${fallbackThumb}';" />
        ${isVideo ? `
          <div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.25);">
            <div style="background: rgba(15, 12, 30, 0.75); backdrop-filter: blur(6px); border-radius: 50%; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border: 1.5px solid #fff; box-shadow: 0 4px 15px rgba(0,0,0,0.5);">
              <i data-lucide="play" style="width: 20px; height: 20px; fill: #fff; color: #fff; margin-left: 2px;"></i>
            </div>
          </div>
        ` : ''}
        ${isCover ? `
          <div class="cover-badge" title="Current Cover Photo">
            <i data-lucide="sparkles" style="width: 11px; height: 11px;"></i>
            <span>Cover</span>
          </div>
        ` : `
          <button class="set-cover-btn" title="Set as Cover Photo for this date">
            <i data-lucide="image" style="width: 12px; height: 12px;"></i>
            <span>Set Cover</span>
          </button>
        `}
        <button class="heart-fav-btn ${isFav ? 'active' : ''}" title="Favorite this memory">
          <i data-lucide="heart" style="width: 13px; height: 13px; fill: ${isFav ? '#ec4899' : 'transparent'}; color: ${isFav ? '#ec4899' : '#fff'};"></i>
        </button>
        ${dateTaken ? `<div class="exif-date-badge"><i data-lucide="calendar" style="width: 10px; height: 10px;"></i> ${formatExifDateDisplay(dateTaken)}</div>` : ''}
      `;

      item.addEventListener('click', (e) => {
        if (!e.target.closest('.heart-fav-btn') && !e.target.closest('.set-cover-btn')) {
          openLightbox(url, isVideo ? 'video' : 'image', thumb, trip, galleryMediaList, idx);
        }
      });

      const setCoverBtn = item.querySelector('.set-cover-btn');
      if (setCoverBtn) {
        setCoverBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          setTripCover(trip, isVideo ? url : (thumb || url));
        });
      }

      const heartBtn = item.querySelector('.heart-fav-btn');
      heartBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        heartBtn.classList.remove('heart-burst');
        void heartBtn.offsetWidth; // restart anim
        heartBtn.classList.add('heart-burst');
        
        const wasFav = favorites.includes(url) || favorites.includes(cleanUrl);
        const nowFav = !wasFav;
        toggleFavorite(url);
        heartBtn.classList.toggle('active', nowFav);
        const heartIcon = heartBtn.querySelector('i') || heartBtn.querySelector('svg');
        if (heartIcon) {
          heartIcon.style.fill = nowFav ? '#ec4899' : 'transparent';
          heartIcon.style.color = nowFav ? '#ec4899' : '#fff';
        }
        updateStats();
      });

      galleryModalGrid.appendChild(item);
    });

    galleryModal.classList.add('open');
    if (window.lucide) window.lucide.createIcons();
  }

  function closeGallery() {
    if (galleryModal) galleryModal.classList.remove('open');
    currentEditingTrip = null;
  }

  if (closeGalleryModal) {
    closeGalleryModal.addEventListener('click', closeGallery);
  }

  // 10. Fullscreen Full HD Lightbox with Interactive Zoom, Pan & Rotate
  const lightboxModal = document.getElementById('lightboxModal');
  const closeLightboxModal = document.getElementById('closeLightboxModal');
  const lightboxMediaBox = document.getElementById('lightboxMediaBox');
  const lightboxViewport = document.getElementById('lightboxViewport');
  const lightboxImageTools = document.getElementById('lightboxImageTools');
  const lightboxPrevBtn = document.getElementById('lightboxPrevBtn');
  const lightboxNextBtn = document.getElementById('lightboxNextBtn');
  const lightboxZoomInBtn = document.getElementById('lightboxZoomInBtn');
  const lightboxZoomOutBtn = document.getElementById('lightboxZoomOutBtn');
  const lightboxResetBtn = document.getElementById('lightboxResetBtn');
  const lightboxRotateBtn = document.getElementById('lightboxRotateBtn');
  const lightboxZoomBadge = document.getElementById('lightboxZoomBadge');

  let currentLightboxTrip = null;
  let currentLightboxList = [];
  let currentLightboxIndex = -1;

  let currentZoom = 1.0;
  let panX = 0;
  let panY = 0;
  let currentRotation = 0;
  let isPanning = false;
  let panStartX = 0;
  let panStartY = 0;
  let initialPinchDist = 0;
  let initialPinchZoom = 1.0;

  function updateTransform() {
    if (!lightboxMediaBox) return;
    lightboxMediaBox.style.transform = `translate(${panX}px, ${panY}px) scale(${currentZoom}) rotate(${currentRotation}deg)`;
    if (lightboxZoomBadge) {
      lightboxZoomBadge.textContent = `${Math.round(currentZoom * 100)}%`;
    }
  }

  function resetZoom() {
    currentZoom = 1.0;
    panX = 0;
    panY = 0;
    currentRotation = 0;
    updateTransform();
  }

  function setZoom(newZoom, centerX, centerY) {
    const clampedZoom = Math.min(Math.max(newZoom, 1.0), 5.0);
    if (clampedZoom === currentZoom) return;

    if (centerX !== undefined && centerY !== undefined && lightboxViewport) {
      const rect = lightboxViewport.getBoundingClientRect();
      const ox = centerX - rect.left - rect.width / 2;
      const oy = centerY - rect.top - rect.height / 2;
      const factor = clampedZoom / currentZoom;
      panX = ox - (ox - panX) * factor;
      panY = oy - (oy - panY) * factor;
    }

    if (clampedZoom === 1.0) {
      panX = 0;
      panY = 0;
    }

    currentZoom = clampedZoom;
    updateTransform();
  }

  if (lightboxZoomInBtn) {
    lightboxZoomInBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setZoom(currentZoom + 0.35);
    });
  }

  if (lightboxZoomOutBtn) {
    lightboxZoomOutBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setZoom(currentZoom - 0.35);
    });
  }

  if (lightboxResetBtn) {
    lightboxResetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      resetZoom();
    });
  }

  if (lightboxRotateBtn) {
    lightboxRotateBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      currentRotation = (currentRotation + 90) % 360;
      updateTransform();
    });
  }

  // Mouse Wheel Zoom (images only)
  if (lightboxViewport) {
    lightboxViewport.addEventListener('wheel', (e) => {
      if (currentLightboxData.type === 'video') return;
      e.preventDefault();
      const zoomDelta = e.deltaY < 0 ? 0.25 : -0.25;
      setZoom(currentZoom + zoomDelta, e.clientX, e.clientY);
    }, { passive: false });

    // Mouse Drag / Pan (images only)
    lightboxViewport.addEventListener('mousedown', (e) => {
      if (currentLightboxData.type === 'video') return;
      if (e.target.closest('.lightbox-top-bar') || e.target.closest('.lightbox-nav-btn')) return;
      isPanning = true;
      lightboxViewport.classList.add('is-panning');
      panStartX = e.clientX - panX;
      panStartY = e.clientY - panY;
    });

    window.addEventListener('mousemove', (e) => {
      if (!isPanning) return;
      panX = e.clientX - panStartX;
      panY = e.clientY - panStartY;
      updateTransform();
    });

    window.addEventListener('mouseup', () => {
      if (isPanning) {
        isPanning = false;
        if (lightboxViewport) lightboxViewport.classList.remove('is-panning');
      }
    });

    // Double click to toggle zoom (1x <-> 2.2x)
    lightboxViewport.addEventListener('dblclick', (e) => {
      if (currentLightboxData.type === 'video') return;
      if (e.target.closest('.lightbox-top-bar') || e.target.closest('.lightbox-nav-btn')) return;
      if (currentZoom > 1.1) {
        resetZoom();
      } else {
        setZoom(2.2, e.clientX, e.clientY);
      }
    });

    // Touch Pinch-to-Zoom & Touch Pan for Mobile
    lightboxViewport.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        isPanning = true;
        panStartX = e.touches[0].clientX - panX;
        panStartY = e.touches[0].clientY - panY;
      } else if (e.touches.length === 2) {
        isPanning = false;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        initialPinchDist = Math.hypot(dx, dy);
        initialPinchZoom = currentZoom;
      }
    }, { passive: true });

    lightboxViewport.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1 && isPanning && currentZoom > 1.0) {
        e.preventDefault();
        panX = e.touches[0].clientX - panStartX;
        panY = e.touches[0].clientY - panStartY;
        updateTransform();
      } else if (e.touches.length === 2 && initialPinchDist > 0) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const factor = dist / initialPinchDist;
        const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        setZoom(initialPinchZoom * factor, midX, midY);
      }
    }, { passive: false });

    lightboxViewport.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) initialPinchDist = 0;
      if (e.touches.length === 0) isPanning = false;
    });
  }

  const lightboxSetCoverBtn = document.getElementById('lightboxSetCoverBtn');
  let currentLightboxData = { url: '', type: '', thumb: '' };

  function updateLightboxCoverBtnState(activeUrl) {
    if (!lightboxSetCoverBtn) return;
    const ownerTrip = currentLightboxTrip || currentEditingTrip;
    if (!ownerTrip) {
      lightboxSetCoverBtn.style.display = 'none';
      return;
    }
    lightboxSetCoverBtn.style.display = 'inline-flex';
    const targetUrl = activeUrl || currentLightboxData.url;
    const isCover = isTripCover(ownerTrip, targetUrl, currentLightboxData.thumb);
    if (isCover) {
      lightboxSetCoverBtn.classList.add('is-active');
      lightboxSetCoverBtn.innerHTML = `<i data-lucide="sparkles" style="width: 14px; height: 14px;"></i> <span>Cover Photo</span>`;
    } else {
      lightboxSetCoverBtn.classList.remove('is-active');
      lightboxSetCoverBtn.innerHTML = `<i data-lucide="image" style="width: 14px; height: 14px;"></i> <span>Set Cover</span>`;
    }
    if (window.lucide) window.lucide.createIcons();
  }

  if (lightboxSetCoverBtn) {
    lightboxSetCoverBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const ownerTrip = currentLightboxTrip || currentEditingTrip;
      if (!ownerTrip || !currentLightboxData.url) return;
      const target = (currentLightboxData.type === 'video') ? currentLightboxData.url : (currentLightboxData.thumb || currentLightboxData.url);
      setTripCover(ownerTrip, target);
    });
  }

  function stepLightbox(delta) {
    if (!currentLightboxList.length || currentLightboxIndex < 0) return;
    const nextIdx = (currentLightboxIndex + delta + currentLightboxList.length) % currentLightboxList.length;
    const nextItem = currentLightboxList[nextIdx];
    if (!nextItem) return;
    openLightbox(
      nextItem.url,
      nextItem.isVideo ? 'video' : 'image',
      nextItem.thumbUrl || nextItem.url,
      nextItem.trip || currentLightboxTrip,
      currentLightboxList,
      nextIdx
    );
  }

  if (lightboxPrevBtn) {
    lightboxPrevBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      stepLightbox(-1);
    });
  }

  if (lightboxNextBtn) {
    lightboxNextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      stepLightbox(1);
    });
  }

  function closeLightbox() {
    if (lightboxModal) lightboxModal.classList.remove('open');
    if (lightboxMediaBox) lightboxMediaBox.innerHTML = '';
    currentLightboxTrip = null;
    currentLightboxList = [];
    currentLightboxIndex = -1;
  }

  function openLightbox(url, type, thumb, tripObj = null, mediaList = [], mediaIndex = -1) {
    if (!lightboxModal) return;
    resetZoom();
    currentLightboxData = { url, type, thumb: thumb || url };
    currentLightboxTrip = tripObj || currentEditingTrip || null;
    currentLightboxList = Array.isArray(mediaList) ? mediaList : [];
    currentLightboxIndex = mediaIndex;

    if (lightboxImageTools) {
      lightboxImageTools.style.display = (type === 'video') ? 'none' : 'flex';
    }
    const showNav = currentLightboxList.length > 1 && currentLightboxIndex >= 0;
    if (lightboxPrevBtn) lightboxPrevBtn.style.display = showNav ? 'flex' : 'none';
    if (lightboxNextBtn) lightboxNextBtn.style.display = showNav ? 'flex' : 'none';

    const cleanUrl = resolveUrl(url);
    const gdriveId = extractGDriveId(url);

    if (type === 'video') {
      if (gdriveId) {
        lightboxMediaBox.innerHTML = `
          <div style="width: 80vw; max-width: 900px; height: 75vh; display: flex; align-items: center; justify-content: center;">
            <iframe src="https://drive.google.com/file/d/${gdriveId}/preview" 
              style="width: 100%; height: 100%; border: none; border-radius: 12px; box-shadow: 0 10px 40px rgba(0,0,0,0.8);" 
              allow="autoplay; fullscreen" 
              allowfullscreen>
            </iframe>
          </div>
        `;
      } else {
        lightboxMediaBox.innerHTML = `
          <video src="${cleanUrl}" controls autoplay playsinline style="max-height: 75vh; max-width: 100%; border-radius: 8px; box-shadow: 0 10px 40px rgba(0,0,0,0.8);">
            Your browser does not support HTML5 video.
          </video>
        `;
      }
    } else {
      const cleanThumb = resolveUrl(thumb || url);
      const hdDriveFallback = gdriveId ? `https://drive.google.com/thumbnail?id=${gdriveId}&sz=w2048` : cleanThumb;
      lightboxMediaBox.innerHTML = `
        <img src="${cleanUrl}" alt="Media" class="lightbox-zoom-img" onerror="if(this.src!=='${hdDriveFallback}'){this.src='${hdDriveFallback}';}else if(this.src!=='${cleanThumb}'){this.src='${cleanThumb}';}" />
      `;
    }

    updateLightboxCoverBtnState();
    lightboxModal.classList.add('open');
    if (window.lucide) window.lucide.createIcons();
  }

  if (closeLightboxModal) {
    closeLightboxModal.addEventListener('click', closeLightbox);
  }

  // Close modals on backdrop or ESC, navigate lightbox with arrow keys
  window.addEventListener('click', (e) => {
    if (e.target === galleryModal) closeGallery();
    if (e.target === lightboxModal) closeLightbox();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (lightboxModal && lightboxModal.classList.contains('open')) {
        closeLightbox();
      } else if (galleryModal && galleryModal.classList.contains('open')) {
        closeGallery();
      }
    } else if (lightboxModal && lightboxModal.classList.contains('open')) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepLightbox(1);
      }
    }
  });

  // 11. Add / Edit Plan Modal
  const planModal = document.getElementById('planModal');
  const openAddPlanBtn = document.getElementById('openAddPlanBtn');
  const closePlanModal = document.getElementById('closePlanModal');
  const cancelPlanBtn = document.getElementById('cancelPlanBtn');
  const savePlanBtn = document.getElementById('savePlanBtn');
  const deletePlanBtn = document.getElementById('deletePlanBtn');
  const planModalHeading = document.getElementById('planModalHeading');
  const planIdeaInput = document.getElementById('planIdeaInput');
  const planCategoryInput = document.getElementById('planCategoryInput');
  const planDateInput = document.getElementById('planDateInput');
  const planNotesInput = document.getElementById('planNotesInput');
  const planCompletedInput = document.getElementById('planCompletedInput');

  let editingOriginalIdea = '';

  function openAddPlanModal() {
    editingOriginalIdea = '';
    planModalHeading.textContent = 'Add New Plan';
    planIdeaInput.value = '';
    planCategoryInput.value = 'General';
    planDateInput.value = '';
    planNotesInput.value = '';
    planCompletedInput.checked = false;
    deletePlanBtn.style.display = 'none';
    planModal.classList.add('open');
  }

  function openEditPlanModal(plan) {
    editingOriginalIdea = plan.idea;
    planModalHeading.textContent = 'Edit Plan';
    planIdeaInput.value = plan.idea || '';
    planCategoryInput.value = plan.category || 'General';
    planDateInput.value = plan.date || '';
    planNotesInput.value = plan.notes || '';
    planCompletedInput.checked = Boolean(plan.completed);
    deletePlanBtn.style.display = 'block';
    planModal.classList.add('open');
  }

  if (openAddPlanBtn) openAddPlanBtn.addEventListener('click', openAddPlanModal);
  if (closePlanModal) closePlanModal.addEventListener('click', () => planModal.classList.remove('open'));
  if (cancelPlanBtn) cancelPlanBtn.addEventListener('click', () => planModal.classList.remove('open'));

  if (savePlanBtn) {
    savePlanBtn.addEventListener('click', () => {
      const idea = planIdeaInput.value.trim();
      if (!idea) return alert('Plan title cannot be empty!');

      const newItem = {
        idea: idea,
        category: planCategoryInput.value.trim() || 'General',
        date: planDateInput.value,
        notes: planNotesInput.value.trim(),
        completed: planCompletedInput.checked,
        trip_id: ''
      };

      if (editingOriginalIdea) {
        const idx = bucketList.findIndex(b => b.idea === editingOriginalIdea);
        if (idx !== -1) bucketList[idx] = newItem;
      } else {
        bucketList.push(newItem);
      }

      syncBucketListDebounced();
      planModal.classList.remove('open');
      renderKeepChecklist();
      updateStats();
      renderCountdown();
    });
  }

  if (deletePlanBtn) {
    deletePlanBtn.addEventListener('click', () => {
      if (editingOriginalIdea) {
        bucketList = bucketList.filter(b => b.idea !== editingOriginalIdea);
        syncBucketListDebounced();
        planModal.classList.remove('open');
        renderKeepChecklist();
        updateStats();
        renderCountdown();
      }
    });
  }

  // 12. Helper: Toggle Favorites
  function toggleFavorite(url) {
    const cleanU = resolveUrl(url);
    if (favorites.includes(url) || favorites.includes(cleanU)) {
      favorites = favorites.filter(u => u !== url && u !== cleanU);
    } else {
      favorites.push(cleanU);
    }
    localStorage.setItem('wyn_favorites', JSON.stringify(favorites));
    pushToCloud({ favorites });
  }

  // 13. Theme Switcher
  const themeToggle = document.getElementById('themeToggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', theme);
      localStorage.setItem('wyn_theme', theme);
      updateThemeIcon(theme);
      updateMapTheme();
    });
  }

  function updateThemeIcon(t) {
    const icon = document.getElementById('themeIcon');
    if (!icon) return;
    icon.setAttribute('data-lucide', t === 'dark' ? 'sun' : 'moon');
    if (window.lucide) window.lucide.createIcons();
  }

  // 14. Start Live Cloud Synchronization
  syncFromCloud();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncFromCloud();
  });
  setInterval(() => {
    if (document.visibilityState === 'visible') syncFromCloud();
  }, 10000);

  if (window.lucide) window.lucide.createIcons();
});
