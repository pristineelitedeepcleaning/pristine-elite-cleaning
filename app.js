/* ==========================================================================
   Pristine Elite Deep Cleaning — Shared Interactive Logic (Multi-page)
   Dynamic Seat-wise & BHK-wise Rate Estimator + Real Lead APIs
   ========================================================================== */

(() => {
  const DATA = window.PRISTINE_DATA;
  if (!DATA) return;

  const BUSINESS = DATA.business;
  const SERVICES = DATA.services;
  const ADDONS = DATA.addons;
  const basePath = document.body.dataset.basePath || '';

  const getServiceByName = (name) =>
    SERVICES.find((s) => s.name === name) || SERVICES[0];

  const getServiceBySlug = (slug) =>
    SERVICES.find((s) => s.slug === slug);

  const escapeHTML = (str = '') =>
    String(str).replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));

  const normalizeIndianPhone = (value = '') => {
    const digits = String(value).replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
    return digits;
  };

  const FAKE_PHONES = new Set([
    '6666666666', '7777777777', '8888888888', '9999999999',
    '9876543210', '6789012345', '9123456789',
  ]);

  const isValidIndianPhone = (value = '') => {
    const d = normalizeIndianPhone(value);
    if (!/^[6-9]\d{9}$/.test(d)) return false;
    if (/^(\d)\1{9}$/.test(d)) return false;
    if (FAKE_PHONES.has(d)) return false;
    return true;
  };

  const hasLetters = (value = '', minLetters = 2) => {
    const letters = String(value).replace(/[^a-zA-Z\u0900-\u097F\u0A80-\u0AFF]/g, '');
    return letters.length >= minLetters;
  };

  const markInvalid = (el) => {
    if (!el) return;
    el.classList.add('is-invalid');
    el.focus();
  };

  const clearInvalid = (form) => {
    form?.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
  };

  const formatINR = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;

  const buildWhatsAppLink = (message) =>
    `https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(message)}`;

  // Push clean conversion events to Google Tag Manager dataLayer
  const pushTrackEvent = (eventName, params = {}) => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: eventName, ...params });
  };

  // Automatically track all Call & WhatsApp button clicks
  document.addEventListener('click', (e) => {
    const waLink = e.target.closest('a[href*="wa.me"]');
    if (waLink) {
      pushTrackEvent('whatsapp_click', { link_url: waLink.href, page_path: window.location.pathname });
      return;
    }
    const telLink = e.target.closest('a[href^="tel:"]');
    if (telLink) {
      pushTrackEvent('phone_call_click', { phone: BUSINESS.phoneDisplay, page_path: window.location.pathname });
    }
  });

  const LEGAL_CONTENT = {
    privacy: {
      title: 'Privacy Policy',
      html: `
        <p>At <strong>${BUSINESS.name}</strong>, we respect your privacy and only collect details necessary to schedule and complete your cleaning request.</p>
        <h4>Information We Collect</h4>
        <p>When you submit a booking or callback form, we store your name, phone number, locality/area, selected service, size/seat option, and preferred slot.</p>
        <h4>How We Use It</h4>
        <p>Your information is used strictly to confirm appointments, provide price estimates, and coordinate service delivery. We never sell or share your personal data with third-party marketers.</p>
        <h4>Contact for Data Requests</h4>
        <p>Email <a href="mailto:${BUSINESS.email}" style="text-decoration: underline;">${BUSINESS.email}</a> or call <a href="tel:${BUSINESS.phoneRaw}" style="text-decoration: underline;">${BUSINESS.phoneDisplay}</a> to update or remove your details.</p>
      `,
    },
    terms: {
      title: 'Terms of Service',
      html: `
        <p>By booking a service with <strong>${BUSINESS.name}</strong> in Ahmedabad, you agree to the following service guidelines.</p>
        <h4>Estimates &amp; Payment</h4>
        <p>Displayed BHK-wise, seat-wise, count-wise, and area-wise prices are starting estimates for standard conditions. Any extra work is confirmed upfront before starting. Payment is due after inspection via UPI, bank transfer, or cash.</p>
        <h4>Access &amp; Utilities</h4>
        <p>Please ensure running water and electricity are available at the premises. We recommend storing valuables and fragile items safely before our team arrives.</p>
        <h4>Rescheduling</h4>
        <p>Reschedule or cancel free of charge by calling or messaging ${BUSINESS.phoneDisplay} at least 4 hours prior to your slot.</p>
      `,
    },
  };

  // Dynamic Copyright Year
  const yearEl = document.getElementById('copyrightYear');
  if (yearEl) {
    yearEl.textContent = String(Math.max(2026, new Date().getFullYear()));
  }

  // Sticky Header
  const header = document.getElementById('siteHeader');
  if (header) {
    window.addEventListener('scroll', () => {
      header.classList.toggle('scrolled', window.scrollY > 12);
    }, { passive: true });
  }

  // Clean URL & exact sticky-header-aware smooth scroll for ALL same-page links
  const scrollToCleanTarget = (el) => {
    const headerHeight = header ? Math.round(header.getBoundingClientRect().height) : 82;
    const top = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - headerHeight - 6));
    window.scrollTo({ top, behavior: 'smooth' });
  };

  if (document.body.dataset.page === 'home' && window.location.hash) {
    const initialId = window.location.hash.slice(1);
    if (initialId === 'home') {
      history.replaceState(null, '', window.location.pathname + window.location.search);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      const target = document.getElementById(initialId);
      if (target) {
        setTimeout(() => scrollToCleanTarget(target), 80);
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }
  }

  document.addEventListener('click', (e) => {
    const homeLink = e.target.closest('a[href="#home"], a[data-home-top]');
    if (homeLink && document.body.dataset.page === 'home') {
      e.preventDefault();
      toggleMobileMenu(false);
      closeNavDropdown();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (window.location.hash) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      return;
    }

    const hashLink = e.target.closest('a[href^="#"]');
    if (!hashLink) return;
    const href = hashLink.getAttribute('href');
    if (!href || href === '#') return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    e.preventDefault();
    toggleMobileMenu(false);
    closeNavDropdown();
    scrollToCleanTarget(target);
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  });

  // Active Nav Highlight — keep server-rendered active link on multi-page site
  // (No scroll-spy override needed because each top nav link now opens its own clean page URL!)

  // Mobile Drawer
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const menuIconOpen = document.getElementById('menuIconOpen');
  const menuIconClose = document.getElementById('menuIconClose');

  const syncDrawerOffset = () => {
    if (!header) return;
    const bottom = Math.max(0, Math.round(header.getBoundingClientRect().bottom));
    document.documentElement.style.setProperty('--drawer-top', `${bottom}px`);
  };

  window.addEventListener('resize', syncDrawerOffset, { passive: true });
  window.addEventListener('scroll', syncDrawerOffset, { passive: true });
  syncDrawerOffset();

  const toggleMobileMenu = (forceOpen) => {
    if (!mobileDrawer || !mobileMenuBtn) return;
    syncDrawerOffset();
    const open = typeof forceOpen === 'boolean' ? forceOpen : !mobileDrawer.classList.contains('open');
    mobileDrawer.classList.toggle('open', open);
    mobileDrawer.setAttribute('aria-hidden', String(!open));
    mobileMenuBtn.setAttribute('aria-expanded', String(open));
    if (menuIconOpen) menuIconOpen.toggleAttribute('hidden', open);
    if (menuIconClose) menuIconClose.toggleAttribute('hidden', !open);
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.style.overflow = open ? 'hidden' : '';
    }
  };

  mobileMenuBtn?.addEventListener('click', () => toggleMobileMenu());
  mobileDrawer?.addEventListener('click', (e) => {
    const svcToggle = e.target.closest('.drawer-services-toggle');
    if (svcToggle) {
      e.preventDefault();
      e.stopPropagation();
      const group = svcToggle.closest('.drawer-services-group');
      const isOpen = group.classList.toggle('is-open');
      svcToggle.setAttribute('aria-expanded', String(isOpen));
      return;
    }
    if (e.target === mobileDrawer || e.target.closest('a')) toggleMobileMenu(false);
  });

  // Toast Helper
  const toastEl = document.getElementById('toast');
  const toastText = document.getElementById('toastText');
  let toastTimer;

  const showToast = (msg) => {
    if (!toastEl || !toastText) return;
    toastText.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 4200);
  };

  // Inline Form Error Helper
  const setFormError = (el, msg) => {
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  };

  // Modal Helpers
  const allModals = document.querySelectorAll('.modal-backdrop');
  let lastFocusedEl = null;

  const openModal = (modalEl) => {
    if (!modalEl) return;
    lastFocusedEl = document.activeElement;
    modalEl.classList.add('open');
    modalEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    const focusTarget = modalEl.querySelector('select, input, button:not(.modal-close), .modal-close');
    if (focusTarget) setTimeout(() => focusTarget.focus(), 60);
  };

  const closeAllModals = (restoreFocus = true) => {
    const anyOpen = Boolean(document.querySelector('.modal-backdrop.open'));
    allModals.forEach((m) => {
      m.classList.remove('open');
      m.setAttribute('aria-hidden', 'true');
    });
    if (!mobileDrawer?.classList.contains('open')) {
      document.body.style.overflow = '';
    }
    if (restoreFocus && anyOpen && lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
      lastFocusedEl = null;
    }
  };

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeAllModals(true));
  });
  allModals.forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeAllModals(true);
    });
  });
  // Desktop Services Dropdown Toggle (click + outside close + Escape)
  const navDropdown = document.querySelector('.nav-dropdown');
  const navDropdownTrigger = document.querySelector('.nav-dropdown-trigger');

  const closeNavDropdown = () => {
    navDropdown?.classList.remove('open');
    navDropdownTrigger?.setAttribute('aria-expanded', 'false');
  };

  navDropdownTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = !navDropdown.classList.contains('open');
    navDropdown.classList.toggle('open', open);
    navDropdownTrigger.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('click', (e) => {
    if (navDropdown && !navDropdown.contains(e.target)) closeNavDropdown();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllModals(true);
      toggleMobileMenu(false);
      closeNavDropdown();
    }
  });

  // ========================================================================
  // Shared Booking Modal (Dynamic Seat-wise / BHK-wise / Count-wise Pricing)
  // ========================================================================
  const bookingModal = document.getElementById('bookingModal');
  const bookingModalBody = document.getElementById('bookingModalBody');

  const SERVICE_ADDONS = DATA.serviceAddons || {};

  const getAddonsForService = (service) =>
    (service && Array.isArray(SERVICE_ADDONS[service.slug])) ? SERVICE_ADDONS[service.slug] : [];

  const getBookingFormHTML = () => {
    const serviceOptions = SERVICES.map(
      (s) => `<option value="${escapeHTML(s.name)}">${escapeHTML(s.name)} (from ${escapeHTML(s.priceFrom)})</option>`
    ).join('');

    return `
      <form id="bookingForm" novalidate>
        <input type="checkbox" name="botcheck" class="honeypot-field" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <p class="form-required-hint">Fields marked with <span class="req-star">*</span> are mandatory so our team can confirm and reach your address accurately.</p>
        <div class="form-error" id="bookingError" role="alert" hidden></div>
        <div class="form-grid">
          <div class="form-group full">
            <label for="bService">Select Service <span class="req-star">*</span></label>
            <select id="bService" name="service" required>${serviceOptions}</select>
          </div>
          <div class="form-group">
            <label for="bVariant" id="bVariantLabel">Select Option <span class="req-star">*</span></label>
            <select id="bVariant" name="property" required></select>
          </div>
          <div class="form-group">
            <label for="bDate">Preferred Date <span class="req-star">*</span></label>
            <input id="bDate" name="date" type="date" required />
          </div>
          <div class="form-group">
            <label for="bSlot">Preferred Time Slot <span class="req-star">*</span></label>
            <select id="bSlot" name="slot" required>
              <option value="Morning (9:00 AM - 12:00 PM)">Morning (9:00 AM - 12:00 PM)</option>
              <option value="Afternoon (12:30 PM - 3:30 PM)">Afternoon (12:30 PM - 3:30 PM)</option>
              <option value="Evening (4:00 PM - 7:00 PM)">Evening (4:00 PM - 7:00 PM)</option>
            </select>
          </div>
          <div class="form-group">
            <label for="bPhone">Mobile Number (10-digit) <span class="req-star">*</span></label>
            <input id="bPhone" name="phone" type="tel" inputmode="numeric" maxlength="14" placeholder="e.g. 98765 XXXXX" required autocomplete="tel" />
          </div>
          <div class="form-group full" id="bookingAddonsGroup" hidden>
            <label>Optional Add-ons <span class="opt-tag">(Use + / &minus; to select quantity)</span></label>
            <div class="addon-qty-list" id="bookingAddons"></div>
          </div>
          <div class="form-group">
            <label for="bName">Full Name <span class="req-star">*</span></label>
            <input id="bName" name="name" type="text" placeholder="e.g. Rohan Patel" required autocomplete="name" />
          </div>
          <div class="form-group">
            <label for="bArea">Locality / Area (Ahmedabad) <span class="req-star">*</span></label>
            <input id="bArea" name="area" type="text" placeholder="e.g. Bodakdev / Bopal" required />
          </div>
          <div class="form-group full">
            <label for="bAddress">Complete Address &amp; Landmark <span class="req-star">*</span></label>
            <textarea id="bAddress" name="address" class="address-textarea" placeholder="House/Flat No., Society/Building Name, Street, Near Landmark" required autocomplete="street-address"></textarea>
          </div>
        </div>
        <div class="estimate-banner" aria-live="polite">
          <div>
            <div class="estimate-label">Estimated Total</div>
            <div class="estimate-duration" id="estimateAddonNote">Pay after inspection &amp; satisfaction</div>
          </div>
          <div class="estimate-price" id="estimatePrice">₹6,499</div>
        </div>
        <div class="form-submit-row">
          <span class="form-note">Pay only after inspection &amp; satisfaction.</span>
          <button type="submit" class="btn btn-primary" id="bookingSubmitBtn">Confirm Booking &rarr;</button>
        </div>
      </form>
    `;
  };

  const renderBookingAddons = (serviceName, variantLabel) => {
    const group = document.getElementById('bookingAddonsGroup');
    const container = document.getElementById('bookingAddons');
    if (!group || !container) return;

    const service = getServiceByName(serviceName);
    const items = getAddonsForService(service);
    if (!items.length) {
      group.hidden = true;
      container.innerHTML = '';
      return;
    }

    group.hidden = false;
    container.innerHTML = items.map((a) => {
      const isIncluded = Boolean(a.includedInPackage && variantLabel && variantLabel.includes(a.includedInPackage));
      if (a.type === 'counter') {
        return `
        <div class="addon-qty-row${isIncluded ? ' is-included' : ''}" data-addon-id="${escapeHTML(a.id)}" data-addon-type="counter" data-label="${escapeHTML(a.label)}" data-unit-price="${a.unitPrice}" data-unit="${escapeHTML(a.unit)}" data-unit-plural="${escapeHTML(a.unitPlural || `${a.unit}s`)}" data-min="${a.min ?? 0}" data-max="${a.max ?? 50}">
          <div class="addon-qty-info">
            <div class="addon-qty-title">${escapeHTML(a.label)}</div>
            <div class="addon-qty-meta">${isIncluded
              ? `<span class="addon-included-tag">&#10003; Included in ${escapeHTML(a.includedInPackage)}</span>`
              : `${formatINR(a.unitPrice)} / ${escapeHTML(a.unit)}${a.note ? ` &middot; ${escapeHTML(a.note)}` : ''}`}</div>
          </div>
          ${isIncluded
            ? `<span class="addon-included-pill">Included</span>`
            : `<div class="addon-qty-controls">
                <span class="addon-row-subtotal" data-row-subtotal hidden></span>
                <div class="qty-stepper" role="group" aria-label="${escapeHTML(a.label)} quantity">
                  <button type="button" class="qty-btn" data-qty-step="-1" aria-label="Decrease ${escapeHTML(a.label)}" disabled>&minus;</button>
                  <span class="qty-val" data-qty-val aria-live="polite" aria-label="${escapeHTML(a.label)} count">0</span>
                  <button type="button" class="qty-btn" data-qty-step="1" aria-label="Increase ${escapeHTML(a.label)}">+</button>
                </div>
              </div>`}
        </div>`;
      }
      return `
      <label class="addon-qty-row addon-toggle-row" data-addon-id="${escapeHTML(a.id)}" data-addon-type="toggle" data-label="${escapeHTML(a.label)}" data-price="${a.price}">
        <div class="addon-toggle-left">
          <input type="checkbox" class="addon-toggle-cb" />
          <div class="addon-qty-info">
            <div class="addon-qty-title">${escapeHTML(a.label)}</div>
            ${a.note ? `<div class="addon-qty-meta">${escapeHTML(a.note)}</div>` : ''}
          </div>
        </div>
        <span class="addon-toggle-price">+${formatINR(a.price)}</span>
      </label>`;
    }).join('');
  };

  const populateVariants = (serviceName, preferredVariantLabel) => {
    const service = getServiceByName(serviceName);
    const labelEl = document.getElementById('bVariantLabel');
    const selectEl = document.getElementById('bVariant');
    if (!service || !selectEl) return;

    if (labelEl) labelEl.textContent = service.unitLabel;
    selectEl.innerHTML = service.variants
      .map((v) => {
        const priceTag = v.price === null ? 'Custom' : formatINR(v.price);
        return `<option value="${escapeHTML(v.label)}">${escapeHTML(v.label)} — ${priceTag}</option>`;
      })
      .join('');

    if (preferredVariantLabel && service.variants.some((v) => v.label === preferredVariantLabel)) {
      selectEl.value = preferredVariantLabel;
    } else {
      const pop = service.variants.find((v) => v.popular);
      if (pop) selectEl.value = pop.label;
    }
  };

  const setMinBookingDate = () => {
    const dateInput = document.getElementById('bDate');
    if (dateInput) {
      const today = new Date();
      const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      dateInput.min = iso;
      if (!dateInput.value) dateInput.value = iso;
    }
  };

  const getCurrentEstimate = () => {
    const serviceName = document.getElementById('bService')?.value || SERVICES[0].name;
    const variantLabel = document.getElementById('bVariant')?.value || '';
    const service = getServiceByName(serviceName);
    const variant = service.variants.find((v) => v.label === variantLabel) || service.variants[0];

    const addons = [];
    document.querySelectorAll('#bookingAddons [data-addon-type="counter"]').forEach((row) => {
      if (row.classList.contains('is-included')) return;
      const qty = Number(row.querySelector('[data-qty-val]')?.textContent || 0);
      if (qty <= 0) return;
      const unitPrice = Number(row.dataset.unitPrice || 0);
      const unitWord = qty === 1 ? row.dataset.unit : row.dataset.unitPlural;
      const subtotal = qty * unitPrice;
      addons.push({
        label: row.dataset.label,
        qty,
        unitPrice,
        subtotal,
        summary: `${row.dataset.label}: ${qty} ${unitWord} × ${formatINR(unitPrice)} = ${formatINR(subtotal)}`,
      });
    });

    document.querySelectorAll('#bookingAddons [data-addon-type="toggle"]').forEach((row) => {
      const cb = row.querySelector('.addon-toggle-cb');
      if (!cb?.checked) return;
      const price = Number(row.dataset.price || 0);
      addons.push({
        label: row.dataset.label,
        qty: 1,
        unitPrice: price,
        subtotal: price,
        summary: `${row.dataset.label}: ${formatINR(price)}`,
      });
    });

    const addonTotal = addons.reduce((sum, a) => sum + a.subtotal, 0);
    const baseText = variant.price === null ? 'Contact for Quote' : formatINR(variant.price);

    if (variant.price === null) {
      return {
        basePrice: null,
        baseText,
        addonTotal,
        text: addonTotal > 0 ? `Custom Quote + ${formatINR(addonTotal)}` : 'Contact for Quote',
        addons: addons.map((a) => a.summary),
        addonItems: addons,
      };
    }
    return {
      basePrice: variant.price,
      baseText,
      addonTotal,
      text: formatINR(variant.price + addonTotal),
      addons: addons.map((a) => a.summary),
      addonItems: addons,
    };
  };

  const syncAddonRowSubtotals = () => {
    document.querySelectorAll('#bookingAddons [data-addon-type="counter"]').forEach((row) => {
      const qtyEl = row.querySelector('[data-qty-val]');
      const subEl = row.querySelector('[data-row-subtotal]');
      const decBtn = row.querySelector('[data-qty-step="-1"]');
      const incBtn = row.querySelector('[data-qty-step="1"]');
      if (!qtyEl) return;
      const qty = Number(qtyEl.textContent || 0);
      const min = Number(row.dataset.min || 0);
      const max = Number(row.dataset.max || 50);
      const unitPrice = Number(row.dataset.unitPrice || 0);
      row.classList.toggle('has-qty', qty > 0);
      if (decBtn) decBtn.disabled = qty <= min;
      if (incBtn) incBtn.disabled = qty >= max;
      if (subEl) {
        subEl.hidden = qty <= 0;
        subEl.textContent = qty > 0 ? formatINR(qty * unitPrice) : '';
      }
    });
  };

  const updateEstimateUI = () => {
    syncAddonRowSubtotals();
    const priceEl = document.getElementById('estimatePrice');
    const noteEl = document.getElementById('estimateAddonNote');
    if (!priceEl) return;
    const est = getCurrentEstimate();
    priceEl.textContent = est.text;
    if (noteEl) {
      noteEl.textContent = est.addons.length > 0
        ? `Includes ${est.addons.length} add-on${est.addons.length > 1 ? 's' : ''} (+${formatINR(est.addonTotal)})`
        : 'Pay after inspection & satisfaction';
    }
  };

  const wireBookingForm = (preselectedService, preselectedVariant) => {
    if (!bookingModalBody) return;
    bookingModalBody.innerHTML = getBookingFormHTML();

    const form = document.getElementById('bookingForm');
    const serviceEl = document.getElementById('bService');
    const variantEl = document.getElementById('bVariant');
    const addonsEl = document.getElementById('bookingAddons');
    const errorEl = document.getElementById('bookingError');
    const submitBtn = document.getElementById('bookingSubmitBtn');

    if (preselectedService) serviceEl.value = preselectedService;
    populateVariants(serviceEl.value, preselectedVariant);
    renderBookingAddons(serviceEl.value, variantEl.value);
    setMinBookingDate();
    updateEstimateUI();

    serviceEl.addEventListener('change', () => {
      populateVariants(serviceEl.value);
      renderBookingAddons(serviceEl.value, variantEl.value);
      updateEstimateUI();
    });
    variantEl.addEventListener('change', () => {
      // Preserve any entered carpet/fridge quantities when switching BHK/package, while handling Elite Sofa inclusion
      const prevState = {};
      addonsEl?.querySelectorAll('[data-addon-id]').forEach((row) => {
        if (row.dataset.addonType === 'counter') {
          prevState[row.dataset.addonId] = Number(row.querySelector('[data-qty-val]')?.textContent || 0);
        } else if (row.dataset.addonType === 'toggle') {
          prevState[row.dataset.addonId] = Boolean(row.querySelector('.addon-toggle-cb')?.checked);
        }
      });
      renderBookingAddons(serviceEl.value, variantEl.value);
      addonsEl?.querySelectorAll('[data-addon-id]').forEach((row) => {
        const saved = prevState[row.dataset.addonId];
        if (saved === undefined || row.classList.contains('is-included')) return;
        if (row.dataset.addonType === 'counter') {
          const valEl = row.querySelector('[data-qty-val]');
          if (valEl) valEl.textContent = String(saved);
        } else if (row.dataset.addonType === 'toggle') {
          const cb = row.querySelector('.addon-toggle-cb');
          if (cb) cb.checked = Boolean(saved);
        }
      });
      updateEstimateUI();
    });

    addonsEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-qty-step]');
      if (!btn) return;
      const row = btn.closest('[data-addon-type="counter"]');
      const valEl = row?.querySelector('[data-qty-val]');
      if (!row || !valEl) return;
      const step = Number(btn.dataset.qtyStep || 0);
      const min = Number(row.dataset.min || 0);
      const max = Number(row.dataset.max || 50);
      const next = Math.max(min, Math.min(max, Number(valEl.textContent || 0) + step));
      valEl.textContent = String(next);
      updateEstimateUI();
    });
    addonsEl?.addEventListener('change', (e) => {
      if (e.target.matches('.addon-toggle-cb')) updateEstimateUI();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      setFormError(errorEl, '');
      clearInvalid(form);

      if (form.botcheck?.checked) return;

      const name = form.name.value.trim();
      const area = form.area.value.trim();
      const address = form.address.value.trim();
      const phone = form.phone.value.trim();
      const service = serviceEl.value;
      const property = variantEl.value;
      const date = form.date.value;
      const slot = form.slot.value;
      const est = getCurrentEstimate();

      if (!service) {
        setFormError(errorEl, 'Please select a cleaning service.');
        markInvalid(serviceEl);
        return;
      }
      if (!property) {
        setFormError(errorEl, 'Please select your BHK / seat / size option.');
        markInvalid(variantEl);
        return;
      }
      if (!date || (form.date.min && date < form.date.min)) {
        setFormError(errorEl, 'Please select a valid upcoming preferred date.');
        markInvalid(form.date);
        return;
      }
      if (!slot) {
        setFormError(errorEl, 'Please choose a preferred time slot.');
        markInvalid(form.slot);
        return;
      }
      if (!isValidIndianPhone(phone)) {
        setFormError(errorEl, 'Please enter a valid, active 10-digit Indian mobile number.');
        markInvalid(form.phone);
        return;
      }
      if (name.length < 3 || !hasLetters(name, 2)) {
        setFormError(errorEl, 'Please enter your real full name (at least 3 characters).');
        markInvalid(form.name);
        return;
      }
      if (area.length < 3 || !hasLetters(area, 3)) {
        setFormError(errorEl, 'Please enter your locality / area in Ahmedabad (e.g. Bodakdev, Bopal).');
        markInvalid(form.area);
        return;
      }
      if (address.length < 12 || !hasLetters(address, 5)) {
        setFormError(errorEl, 'Please enter your complete address (Flat/House No., Society/Building, Street & Landmark).');
        markInvalid(form.address);
        return;
      }

      const originalLabel = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving Booking...';

      let refId = `PE-${Math.floor(10000 + Math.random() * 90000)}`;
      let savedToServer = false;

      const addonsEmailText = est.addons.length
        ? est.addons.map((line) => `• ${line}`).join('\n')
        : 'None';

      try {
        const useWeb3Forms = Boolean(BUSINESS.web3formsKey);
        const endpoint = useWeb3Forms
          ? 'https://api.web3forms.com/submit'
          : (BUSINESS.formEndpoint || '/api/bookings');
        const requestBody = useWeb3Forms
          ? {
              access_key: BUSINESS.web3formsKey,
              subject: `New Booking (${refId}) — ${service} | ${name}`,
              from_name: BUSINESS.name,
              'Reference ID': refId,
              Service: service,
              Option: property,
              'Base Price': est.baseText,
              'Add-ons Breakdown': addonsEmailText,
              'Add-ons Total': est.addonTotal > 0 ? formatINR(est.addonTotal) : '₹0',
              'Estimated Total': est.text,
              'Preferred Date': date,
              'Time Slot': slot,
              'Customer Name': name,
              Phone: `+91 ${normalizeIndianPhone(phone)}`,
              Area: area,
              'Complete Address': address,
            }
          : { name, area, address, phone, service, property, date, slot, basePrice: est.baseText, addons: est.addons, addonTotal: est.addonTotal, estimate: est.text };

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(requestBody),
        });
        const payload = await res.json().catch(() => ({}));
        if (res.status === 404 || res.status === 405) {
          savedToServer = false;
        } else if (!res.ok || (useWeb3Forms && payload.success === false)) {
          setFormError(errorEl, payload.message || payload.error || 'Could not save booking. Please try again or WhatsApp us.');
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalLabel;
          return;
        } else {
          refId = payload.refId || refId;
          savedToServer = true;
        }
      } catch {
        savedToServer = false;
      }

      const waText = [
        `Hi ${BUSINESS.name}, I would like to confirm my booking:`,
        `Ref ID: ${refId}`,
        `Service: ${service}`,
        `Option: ${property} (${est.baseText})`,
        est.addons.length ? `Add-ons:\n${est.addons.map((line) => `• ${line}`).join('\n')}` : '',
        est.addonTotal > 0 ? `Add-ons Total: ${formatINR(est.addonTotal)}` : '',
        `Estimated Total: ${est.text}`,
        `Date: ${date} (${slot})`,
        `Name: ${name}`,
        `Area: ${area}`,
        `Address: ${address}`,
        `Phone: +91 ${normalizeIndianPhone(phone)}`,
      ].filter(Boolean).join('\n');

      pushTrackEvent('booking_submit', {
        ref_id: refId,
        service,
        option: property,
        addon_count: est.addons.length,
        addon_total: est.addonTotal,
        estimate: est.text,
        area,
        page_path: window.location.pathname,
      });

      const statusLine = savedToServer
        ? `Thank you, <strong>${escapeHTML(name)}</strong>! Your booking request is saved. Tap WhatsApp below for instant confirmation.`
        : `Thank you, <strong>${escapeHTML(name)}</strong>! Tap WhatsApp below to send this booking directly to our team.`;

      const addonsSummaryHTML = est.addons.length
        ? `<div><strong>Add-ons (+${escapeHTML(formatINR(est.addonTotal))}):</strong><ul class="summary-addon-list">${est.addons.map((line) => `<li>${escapeHTML(line)}</li>`).join('')}</ul></div>`
        : '';

      bookingModalBody.innerHTML = `
        <div class="booking-success">
          <div class="success-icon" aria-hidden="true">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
          <h4>Booking Request Confirmed</h4>
          <p style="color: var(--text-muted); font-size: 0.94rem;">${statusLine}</p>
          <div class="booking-summary-box">
            <div><strong>Reference ID:</strong> ${escapeHTML(refId)}</div>
            <div><strong>Service:</strong> ${escapeHTML(service)}</div>
            <div><strong>Selected Option:</strong> ${escapeHTML(property)} (${escapeHTML(est.baseText)})</div>
            ${addonsSummaryHTML}
            <div><strong>Estimated Total:</strong> ${escapeHTML(est.text)}</div>
            <div><strong>Preferred Date:</strong> ${escapeHTML(date)}</div>
            <div><strong>Time Slot:</strong> ${escapeHTML(slot)}</div>
            <div><strong>Name:</strong> ${escapeHTML(name)}</div>
            <div><strong>Area:</strong> ${escapeHTML(area)}</div>
            <div><strong>Address:</strong> ${escapeHTML(address)}</div>
            <div><strong>Phone:</strong> +91 ${escapeHTML(normalizeIndianPhone(phone))}</div>
          </div>
          <div class="booking-success-actions">
            <a href="${buildWhatsAppLink(waText)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp btn-full">Send Instant Confirmation on WhatsApp</a>
            <button type="button" class="btn btn-primary btn-full" id="doneBookingBtn">Done</button>
          </div>
        </div>
      `;

      document.getElementById('doneBookingBtn').addEventListener('click', () => {
        closeAllModals(true);
        showToast(`Booking ${refId} saved! We will call you soon.`);
      });
    });
  };

  const launchBooking = (preselectedService, preselectedVariant) => {
    const defaultServiceSlug = document.body.dataset.serviceSlug;
    const resolvedService = preselectedService || (defaultServiceSlug ? getServiceBySlug(defaultServiceSlug)?.name : undefined);
    wireBookingForm(resolvedService, preselectedVariant);
    toggleMobileMenu(false);
    closeAllModals(false);
    openModal(bookingModal);
  };

  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-open-booking]');
    if (openBtn) {
      e.preventDefault();
      launchBooking();
      return;
    }
    const presetBtn = e.target.closest('[data-book-service]');
    if (presetBtn) {
      e.preventDefault();
      launchBooking(presetBtn.dataset.bookService, presetBtn.dataset.bookVariant);
    }
  });

  // ========================================================================
  // Homepage Interactive Tabbed Rate Table (Seat-wise / BHK-wise)
  // ========================================================================
  const pricingTabs = document.getElementById('pricingTabs');
  const rateTableWrap = document.getElementById('rateTableWrap');

  const renderRateTable = (service) => {
    if (!rateTableWrap || !service) return;

    // Special 3-Package Card Matrix + Comparison Table for Home Deep Cleaning
    if (Array.isArray(service.packages) && service.packages.length > 0) {
      const cardsHTML = service.packages
        .map((pkg) => `
          <div class="home-pkg-card${pkg.popular ? ' popular' : ''}">
            ${pkg.popular ? '<span class="home-pkg-badge">Most Popular</span>' : ''}
            <h4 class="home-pkg-title">${escapeHTML(pkg.name)}</h4>
            <p class="home-pkg-tagline">${escapeHTML(pkg.tagline)}</p>
            <div class="home-pkg-rates">
              ${pkg.rates.map((r) => `
                <div class="home-pkg-row">
                  <span class="home-pkg-size">${escapeHTML(r.size)}</span>
                  <span class="home-pkg-price">${formatINR(r.price)}</span>
                  <button type="button" class="btn btn-primary rate-book-btn" data-book-service="${escapeHTML(service.name)}" data-book-variant="${escapeHTML(`${r.size} — ${pkg.name}`)}">Book</button>
                </div>
              `).join('')}
            </div>
          </div>
        `)
        .join('');

      const compareHTML = Array.isArray(service.comparison) && service.comparison.length > 0
        ? `
        <div class="pkg-compare-inline">
          <div class="pkg-compare-wrap">
            <div class="pkg-compare-head">
              <h3>Compare Packages</h3>
              <span>Classic vs Premium vs Elite</span>
            </div>
            <table class="pkg-compare-table">
              <thead>
                <tr>
                  <th>Services</th>
                  <th>Classic</th>
                  <th class="col-popular">Premium</th>
                  <th>Elite</th>
                </tr>
              </thead>
              <tbody>
                ${service.comparison.map((row) => `
                  <tr>
                    <td>${escapeHTML(row.label)}</td>
                    <td>${row.classic ? '<span class="cmp-check" aria-label="Included">✓</span>' : '<span class="cmp-dash" aria-label="Not included">—</span>'}</td>
                    <td class="col-popular">${row.premium ? '<span class="cmp-check" aria-label="Included">✓</span>' : '<span class="cmp-dash" aria-label="Not included">—</span>'}</td>
                    <td>${row.elite ? '<span class="cmp-check" aria-label="Included">✓</span>' : '<span class="cmp-dash" aria-label="Not included">—</span>'}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`
        : '';

      rateTableWrap.innerHTML = `
        <div class="rate-table-head">
          <h3>${escapeHTML(service.name)} &mdash; Packages</h3>
          <a href="/services/${escapeHTML(service.slug)}">View Full Service Details &rarr;</a>
        </div>
        <div class="home-pkg-grid">${cardsHTML}</div>
        <div class="home-pkg-villa-bar">
          <div>
            <strong>4 BHK / 5 BHK / Villa / Bungalow?</strong>
            <span>Contact us for a tailored custom estimate based on your floor area.</span>
          </div>
          <div class="home-pkg-villa-actions">
            <a href="tel:${BUSINESS.phoneRaw}" class="btn btn-primary">Call ${BUSINESS.phoneDisplay}</a>
            <a href="${buildWhatsAppLink(`Hi ${BUSINESS.name}, please share a quote for 4 BHK / 5 BHK / Villa deep cleaning.`)}" target="_blank" rel="noopener noreferrer" class="btn btn-whatsapp">WhatsApp Quote</a>
          </div>
        </div>
        ${compareHTML}
      `;
      return;
    }

    // Standard 3-Column Rate Table (NO Duration, NO Crew!)
    const rows = service.variants
      .map((v) => {
        const isQuote = v.price === null;
        const actionBtn = isQuote
          ? `<a href="${buildWhatsAppLink(`Hi ${BUSINESS.name}, please share a quote for ${service.name} (${v.label}).`)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline rate-book-btn">Contact Us &rarr;</a>`
          : `<button type="button" class="btn btn-primary rate-book-btn" data-book-service="${escapeHTML(service.name)}" data-book-variant="${escapeHTML(v.label)}">Book &rarr;</button>`;

        return `
        <tr class="${v.popular ? 'popular-row' : ''}">
          <td>
            <div class="rate-variant-name">
              <span>${escapeHTML(v.label)}</span>
              ${v.popular ? '<span class="rate-popular-pill">Popular</span>' : ''}
            </div>
            <span class="rate-sub-note">${escapeHTML(v.note)}</span>
          </td>
          <td class="rate-price-cell">${isQuote ? 'Contact for Quote' : formatINR(v.price)}</td>
          <td>${actionBtn}</td>
        </tr>`;
      })
      .join('');

    rateTableWrap.innerHTML = `
      <div class="rate-table-head">
        <h3>${escapeHTML(service.name)} &mdash; Rate Card</h3>
        <a href="/services/${escapeHTML(service.slug)}">View Full Service Details &rarr;</a>
      </div>
      <div class="rate-table-scroll">
        <table class="rate-table">
          <thead>
            <tr>
              <th>${escapeHTML(service.unitHeader)}</th>
              <th>Rate</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  };

  if (pricingTabs && rateTableWrap) {
    pricingTabs.innerHTML = SERVICES.map(
      (s, i) => `
        <button type="button" class="pricing-tab${i === 0 ? ' active' : ''}" role="tab" aria-selected="${i === 0}" data-rate-slug="${escapeHTML(s.slug)}">
          ${escapeHTML(s.shortName)}
        </button>
      `
    ).join('');

    renderRateTable(SERVICES[0]);

    pricingTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.pricing-tab');
      if (!tab) return;
      const service = getServiceBySlug(tab.dataset.rateSlug);
      if (!service) return;
      pricingTabs.querySelectorAll('.pricing-tab').forEach((t) => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      tab.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      renderRateTable(service);
    });
  }

  // Home Deep Cleaning Package Scope Tabs (Classic / Premium / Elite Included & Not Included)
  const pkgScopeTabs = document.querySelector('[data-pkg-scope-tabs]');
  if (pkgScopeTabs) {
    const scopeTabs = Array.from(pkgScopeTabs.querySelectorAll('[data-pkg-tab]'));
    const scopePanels = Array.from(document.querySelectorAll('[data-pkg-panel]'));
    pkgScopeTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pkg-tab]');
      if (!btn) return;
      const tier = btn.dataset.pkgTab;
      scopeTabs.forEach((t) => {
        const active = t === btn;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      scopePanels.forEach((panel) => {
        panel.hidden = panel.dataset.pkgPanel !== tier;
      });
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
  }

  // Catalog Page Filter (services.html)
  const catalogFilters = document.getElementById('catalogFilters');
  if (catalogFilters) {
    const cards = document.querySelectorAll('[data-service-cat]');
    catalogFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-btn');
      if (!btn) return;
      const filter = btn.dataset.filter;
      catalogFilters.querySelectorAll('.filter-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      cards.forEach((card) => {
        card.style.display = filter === 'all' || card.dataset.serviceCat === filter ? '' : 'none';
      });
    });
  }

  // Gallery Filtering & Keyboard-Accessible Lightbox (homepage)
  const filterBtns = document.querySelectorAll('#gallery .filter-btn');
  const galleryCards = document.querySelectorAll('.gallery-card');
  const lightboxModal = document.getElementById('lightboxModal');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxLabel = document.getElementById('lightboxLabel');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      filterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      galleryCards.forEach((card) => {
        card.style.display = filter === 'all' || card.dataset.category === filter ? 'block' : 'none';
      });
    });
  });

  const openLightbox = (card) => {
    if (!lightboxModal) return;
    const img = card.querySelector('img');
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    lightboxTitle.textContent = card.dataset.title || '';
    lightboxLabel.textContent = card.dataset.label || '';
    openModal(lightboxModal);
  };

  galleryCards.forEach((card) => {
    card.addEventListener('click', () => openLightbox(card));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox(card);
      }
    });
  });

  // Legal Modal
  const legalModal = document.getElementById('legalModal');
  const legalTitle = document.getElementById('legalTitle');
  const legalBody = document.getElementById('legalBody');

  document.querySelectorAll('[data-open-legal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const content = LEGAL_CONTENT[btn.dataset.openLegal];
      if (!content || !legalModal) return;
      legalTitle.textContent = content.title;
      legalBody.innerHTML = content.html;
      openModal(legalModal);
    });
  });

  // Contact Form
  const contactForm = document.getElementById('contactForm');
  const contactError = document.getElementById('contactError');
  const contactSubmitBtn = document.getElementById('contactSubmitBtn');

  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      setFormError(contactError, '');
      clearInvalid(contactForm);

      if (contactForm.botcheck?.checked) return;

      const name = contactForm.name.value.trim();
      const phone = contactForm.phone.value.trim();
      const service = contactForm.service.value;
      const area = contactForm.area.value.trim();
      const address = contactForm.address ? contactForm.address.value.trim() : '';
      const message = contactForm.message.value.trim();

      if (name.length < 3 || !hasLetters(name, 2)) {
        setFormError(contactError, 'Please enter your real full name.');
        markInvalid(contactForm.name);
        return;
      }
      if (!isValidIndianPhone(phone)) {
        setFormError(contactError, 'Please enter a valid, active 10-digit Indian mobile number.');
        markInvalid(contactForm.phone);
        return;
      }
      if (!service) {
        setFormError(contactError, 'Please select a service.');
        markInvalid(contactForm.service);
        return;
      }
      if (area.length < 3 || !hasLetters(area, 3)) {
        setFormError(contactError, 'Please enter your locality / area in Ahmedabad (e.g. Bodakdev, Bopal).');
        markInvalid(contactForm.area);
        return;
      }
      if (contactForm.address && (address.length < 10 || !hasLetters(address, 5))) {
        setFormError(contactError, 'Please enter your complete address & landmark so our team can reach you.');
        markInvalid(contactForm.address);
        return;
      }

      const originalLabel = contactSubmitBtn.innerHTML;
      contactSubmitBtn.disabled = true;
      contactSubmitBtn.textContent = 'Sending...';

      try {
        const useWeb3Forms = Boolean(BUSINESS.web3formsKey);
        const endpoint = useWeb3Forms
          ? 'https://api.web3forms.com/submit'
          : (BUSINESS.formEndpoint || '/api/contact');
        const requestBody = useWeb3Forms
          ? {
              access_key: BUSINESS.web3formsKey,
              subject: `New Callback Inquiry — ${service} | ${name}`,
              from_name: BUSINESS.name,
              'Customer Name': name,
              Phone: `+91 ${normalizeIndianPhone(phone)}`,
              Service: service,
              Area: area,
              'Complete Address': address || '-',
              Notes: message || '-',
            }
          : { name, phone, service, area, address, message };

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(requestBody),
        });
        const payload = await res.json().catch(() => ({}));
        if (res.status === 404 || res.status === 405) {
          const waText = [
            `Hi ${BUSINESS.name}, I would like a callback:`,
            `Name: ${name}`,
            `Phone: +91 ${normalizeIndianPhone(phone)}`,
            `Service: ${service}`,
            `Area: ${area}`,
            address ? `Address: ${address}` : '',
            message ? `Notes: ${message}` : '',
          ].filter(Boolean).join('\n');
          window.open(buildWhatsAppLink(waText), '_blank', 'noopener');
          contactForm.reset();
          showToast(`Thanks ${name}! Opening WhatsApp to send your inquiry directly.`);
          return;
        }
        if (!res.ok || (useWeb3Forms && payload.success === false)) {
          setFormError(contactError, payload.message || payload.error || 'Could not send inquiry. Please call or WhatsApp us.');
          return;
        }
        contactForm.reset();
        pushTrackEvent('contact_submit', {
          service,
          area,
          page_path: window.location.pathname,
        });
        showToast(useWeb3Forms
          ? `Thanks ${name}! Your inquiry has been sent — we will call you shortly.`
          : `Thanks ${name}! Request ${payload.refId || ''} received — we will call you shortly.`);
      } catch {
        const waText = [
          `Hi ${BUSINESS.name}, I would like a callback:`,
          `Name: ${name}`,
          `Phone: +91 ${normalizeIndianPhone(phone)}`,
          `Service: ${service}`,
          `Area: ${area}`,
          address ? `Address: ${address}` : '',
          message ? `Notes: ${message}` : '',
        ].filter(Boolean).join('\n');
        setFormError(contactError, '');
        showToast(`Please tap WhatsApp or call ${BUSINESS.phoneDisplay} to confirm your inquiry.`);
        window.open(buildWhatsAppLink(waText), '_blank', 'noopener');
      } finally {
        contactSubmitBtn.disabled = false;
        contactSubmitBtn.innerHTML = originalLabel;
      }
    });
  }

  // Scroll Reveal
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );
  document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));
})();
