/**
 * Site password gate (client-side only — not secret from someone inspecting the page).
 * After the correct wedding date, access is stored in localStorage and a cookie so return
 * visits skip the gate; the page reloads on first unlock so the hero runs from the start.
 */
const SITE_ACCESS_STORAGE_KEY = 'erinjoey_wedding_site_access_v1';
const SITE_ACCESS_COOKIE = `${SITE_ACCESS_STORAGE_KEY}=1`;
const SITE_ACCESS_PASSWORD = '01/09/2027';

(function forceScrollTopOnLoad() {
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  const jumpTop = () => window.scrollTo(0, 0);
  jumpTop();
  window.addEventListener('load', jumpTop);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) jumpTop();
  });
})();

function siteGateHasCookieAccess() {
  return document.cookie.split(';').some((c) => c.trim() === SITE_ACCESS_COOKIE);
}

function siteGateSetAccessCookie() {
  const maxAge = 60 * 60 * 24 * 400; /* ~13 months */
  document.cookie = `${SITE_ACCESS_COOKIE}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function siteGateDigitsToDateString(digitInputs) {
  const d = digitInputs.map((el) => el.value.replace(/\D/g, '')).join('');
  if (d.length !== 8) return '';
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

(function initSiteGate() {
  const gate = document.getElementById('site-gate');
  const form = document.getElementById('site-gate-form');
  const digitInputs = form ? Array.from(form.querySelectorAll('.site-gate-digit')) : [];
  const errEl = document.getElementById('site-gate-error');
  const body = document.body;

  function grantAccess() {
    try {
      localStorage.setItem(SITE_ACCESS_STORAGE_KEY, '1');
    } catch (e) {
      /* private mode / blocked storage — cookie may still work */
    }
    siteGateSetAccessCookie();
    document.documentElement.classList.add('site-access-granted');
    body.classList.remove('is-site-gated');
    gate?.classList.add('site-gate--dismissed');
    gate?.setAttribute('aria-hidden', 'true');
  }

  function clearDigits() {
    digitInputs.forEach((el) => {
      el.value = '';
    });
  }

  function deny(message) {
    if (errEl) {
      errEl.textContent = message;
      errEl.hidden = false;
    }
    clearDigits();
    digitInputs[0]?.focus();
  }

  let alreadyUnlocked = false;
  try {
    alreadyUnlocked = localStorage.getItem(SITE_ACCESS_STORAGE_KEY) === '1';
  } catch (e) {
    /* ignore */
  }
  if (!alreadyUnlocked && siteGateHasCookieAccess()) {
    alreadyUnlocked = true;
  }
  if (alreadyUnlocked) {
    grantAccess();
    return;
  }

  if (!form || digitInputs.length !== 8) return;

  digitInputs.forEach((inp, i) => {
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !inp.value) {
        e.preventDefault();
        if (i > 0) {
          digitInputs[i - 1].focus();
          digitInputs[i - 1].value = '';
        }
      }
      if (e.key === 'ArrowLeft' && i > 0) {
        e.preventDefault();
        digitInputs[i - 1].focus();
      }
      if (e.key === 'ArrowRight' && i < 7) {
        e.preventDefault();
        digitInputs[i + 1].focus();
      }
    });

    inp.addEventListener('input', () => {
      const digit = inp.value.replace(/\D/g, '').slice(-1);
      inp.value = digit;
      if (digit && i < 7) digitInputs[i + 1].focus();
    });

    inp.addEventListener('paste', (e) => {
      e.preventDefault();
      const raw = (e.clipboardData && e.clipboardData.getData('text')) || '';
      const paste = raw.replace(/\D/g, '').slice(0, 8);
      if (!paste) return;
      for (let j = 0; j < paste.length && i + j < 8; j += 1) {
        digitInputs[i + j].value = paste[j];
      }
      const next = Math.min(7, i + paste.length);
      digitInputs[next].focus();
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = siteGateDigitsToDateString(digitInputs);
    if (value === SITE_ACCESS_PASSWORD) {
      try {
        localStorage.setItem(SITE_ACCESS_STORAGE_KEY, '1');
      } catch (err) {
        /* if storage fails, cookie still set below after reload path — actually we reload */
      }
      siteGateSetAccessCookie();
      window.location.reload();
      return;
    }
    deny('That date doesn’t match. Please use month, day, and year (eight digits).');
  });

  digitInputs[0]?.focus();
})();

// Mobile nav toggle
const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');

if (navToggle && navLinks) {
  navToggle.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', isOpen);
  });

  navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

// Paste your Google Apps Script Web App URL here after deploying (see rsvp-apps-script.gs / HOSTING.md)
const RSVP_GOOGLE_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzCYXCxlnYfj4IckyNvhQ9Yi0hxICWPtmSd2autjNDw1HGoj50NRfMXtFbnoIt98ZunmQ/exec';
const RSVP_SUBMITTED_STORAGE_KEY = 'erinjoey_rsvp_submitted_v1';

// RSVP envelope (toggle open / close)
const envelope = document.getElementById('envelope');
const rsvpForm = document.getElementById('rsvp-form');

if (envelope) {
  envelope.addEventListener('click', () => {
    if (document.querySelector('.section-rsvp')?.classList.contains('is-submitted')) return;
    envelope.classList.toggle('open');
    const open = envelope.classList.contains('open');
    envelope.setAttribute('aria-expanded', open);
  });

  envelope.addEventListener('keydown', (e) => {
    // Ignore keys typed in form fields nested inside the envelope
    if (e.target !== envelope) return;
    if (document.querySelector('.section-rsvp')?.classList.contains('is-submitted')) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      envelope.click();
    }
  });
}

if (envelope && rsvpForm) {
  rsvpForm.addEventListener('click', (e) => e.stopPropagation());
  document.getElementById('rsvpCard')?.addEventListener('click', (e) => e.stopPropagation());
}

if (rsvpForm) {
  const guest1Input = document.getElementById('rsvp-guest-1');
  const guest2Input = document.getElementById('rsvp-guest-2');
  const attendGuest1 = document.getElementById('rsvp-attend-guest-1');
  const attendGuest2 = document.getElementById('rsvp-attend-guest-2');
  const dinnerGuest1 = document.getElementById('rsvp-dinner-guest-1');
  const dinnerGuest2 = document.getElementById('rsvp-dinner-guest-2');
  const allergiesGuest1 = document.getElementById('rsvp-allergies-guest-1');
  const allergiesGuest2 = document.getElementById('rsvp-allergies-guest-2');
  const allergiesNotes1 = document.getElementById('rsvp-allergies-1');
  const allergiesNotes2 = document.getElementById('rsvp-allergies-2');
  const travelSection = document.getElementById('rsvp-travel');
  const contactSection = document.getElementById('rsvp-contact');
  const contactGuest1 = document.getElementById('rsvp-contact-guest-1');
  const contactGuest2 = document.getElementById('rsvp-contact-guest-2');
  const emailInput = document.getElementById('rsvp-email');
  const phoneInput = document.getElementById('rsvp-phone');
  const emailInput2 = document.getElementById('rsvp-email-2');
  const phoneInput2 = document.getElementById('rsvp-phone-2');
  const submitButton = rsvpForm.querySelector('button[type="submit"]');
  const statusEl = document.getElementById('rsvp-status');
  const submittedPanel = document.getElementById('rsvp-submitted-panel');
  const submittedHeading = document.getElementById('rsvp-submitted-heading');
  const submittedMessage = document.getElementById('rsvp-submitted-message');

  const RSVP_ACCEPT_MESSAGE =
    'We can’t wait to celebrate with you in Cabo!';
  const RSVP_DECLINE_MESSAGE =
    'Thank you for letting us know! Although we’re sad you won’t be able to celebrate with us, we’re grateful for your love and well wishes.';

  // Guest 2 is always optional
  if (guest2Input) guest2Input.required = false;

  function readSubmissionRecord() {
    try {
      const raw = localStorage.getItem(RSVP_SUBMITTED_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function hasPriorSubmission() {
    return Boolean(readSubmissionRecord());
  }

  function partyAcceptedFromPayload(payload) {
    return payload?.attend1 === 'accept' || payload?.attend2 === 'accept';
  }

  function markSubmissionComplete(email, accepted) {
    try {
      localStorage.setItem(
        RSVP_SUBMITTED_STORAGE_KEY,
        JSON.stringify({
          at: Date.now(),
          email: (email || '').toLowerCase().trim(),
          accepted: Boolean(accepted)
        })
      );
    } catch (err) {
      /* private mode / blocked storage */
    }
  }

  function showAlreadySubmittedState(accepted) {
    const record = readSubmissionRecord();
    const isAccepted = typeof accepted === 'boolean' ? accepted : Boolean(record?.accepted);
    const rsvpSection = document.querySelector('.section-rsvp');

    if (submittedHeading) submittedHeading.textContent = 'Rsvp Received';
    if (submittedMessage) {
      submittedMessage.textContent = isAccepted ? RSVP_ACCEPT_MESSAGE : RSVP_DECLINE_MESSAGE;
    }

    if (envelope) {
      envelope.classList.remove('open');
      envelope.setAttribute('aria-expanded', 'false');
      envelope.setAttribute('aria-disabled', 'true');
      envelope.removeAttribute('tabindex');
    }

    document.getElementById('rsvpCard')?.classList.remove('rsvp-card--expanded');
    rsvpSection?.classList.add('is-submitted');

    if (rsvpForm) rsvpForm.hidden = false;
    if (submittedPanel) submittedPanel.hidden = false;

    const hint = document.getElementById('rsvp-envelope-hint');
    if (hint) hint.hidden = true;
  }

  function setRadioGroupActive(section, active) {
    if (!section) return;
    section.hidden = !active;
    section.querySelectorAll('input[type="radio"]').forEach((radio) => {
      radio.disabled = !active;
      radio.required = active;
      if (!active) radio.checked = false;
    });
  }

  function setTextControlActive(control, active) {
    if (!control) return;
    control.disabled = !active;
    control.required = active;
    if (!active) control.value = '';
  }

  function setAllergiesSectionActive(section, notes, active) {
    if (!section) return;
    section.hidden = !active;
    if (!notes) return;
    notes.disabled = !active;
    notes.required = false;
    if (!active) notes.value = '';
  }

  function hasCheckedRadio(name) {
    return Boolean(rsvpForm.querySelector(`input[type="radio"][name="${name}"]:checked:not(:disabled)`));
  }

  function radioValue(name) {
    return rsvpForm.querySelector(`input[type="radio"][name="${name}"]:checked:not(:disabled)`)?.value || '';
  }

  function isFilled(control) {
    return Boolean(control && !control.disabled && control.value.trim().length > 0);
  }

  function isValidUsPhone(value) {
    const digits = String(value || '').replace(/\D/g, '');
    if (digits.length === 10) return true;
    if (digits.length === 11 && digits.startsWith('1')) return true;
    return false;
  }

  function usPhoneDigits(value) {
    let digits = String(value || '').replace(/\D/g, '');
    if (digits.length >= 11 && digits.startsWith('1')) digits = digits.slice(1);
    return digits.slice(0, 10);
  }

  function formatUsPhoneDisplay(value) {
    const digits = usPhoneDigits(value);
    if (!digits.length) return '';
    if (digits.length < 4) return `(${digits}`;
    if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }

  function formatPhoneInputField(input) {
    if (!input || input.disabled) return;
    const previous = input.value;
    const selectionStart = input.selectionStart ?? previous.length;
    const digitsBeforeCursor = previous.slice(0, selectionStart).replace(/\D/g, '').length;
    const leadingCountryDigit =
      previous.replace(/\D/g, '').length >= 11 && previous.replace(/\D/g, '').startsWith('1')
        ? 1
        : 0;
    const targetDigits = Math.max(digitsBeforeCursor - leadingCountryDigit, 0);

    const formatted = formatUsPhoneDisplay(previous);
    input.value = formatted;

    let pos = formatted.length;
    let seen = 0;
    for (let i = 0; i < formatted.length; i += 1) {
      if (/\d/.test(formatted[i])) {
        seen += 1;
        if (seen >= targetDigits) {
          pos = i + 1;
          break;
        }
      }
    }
    input.setSelectionRange(pos, pos);
  }

  function syncPhoneValidity(input) {
    if (!input) return true;
    if (input.disabled) {
      input.setCustomValidity('');
      return true;
    }
    if (!isValidUsPhone(input.value)) {
      input.setCustomValidity('Please enter a valid US phone number.');
      return false;
    }
    input.setCustomValidity('');
    return true;
  }

  function updateAttendLegends() {
    const guest1Name = guest1Input?.value.trim() || 'Guest 1';
    const guest2Name = guest2Input?.value.trim() || 'Guest 2';
    const legend1 = attendGuest1?.querySelector('.rsvp-attend-legend');
    const legend2 = attendGuest2?.querySelector('.rsvp-attend-legend');
    if (legend1) legend1.textContent = `Will ${guest1Name} attend?`;
    if (legend2) legend2.textContent = `Will ${guest2Name} attend?`;
  }

  function isFormComplete() {
    if (!isFilled(guest1Input) || !hasCheckedRadio('attend1')) return false;

    const guest2Name = guest2Input?.value.trim() || '';
    const hasGuest2 = guest2Name.length > 0;
    if (hasGuest2 && !hasCheckedRadio('attend2')) return false;

    const guest1Accepts = radioValue('attend1') === 'accept';
    const guest2Accepts = hasGuest2 && radioValue('attend2') === 'accept';
    const anyoneAccepts = guest1Accepts || guest2Accepts;

    if (guest1Accepts && !hasCheckedRadio('dinner1')) return false;
    if (guest2Accepts && !hasCheckedRadio('dinner2')) return false;

    if (anyoneAccepts) {
      if (!hasCheckedRadio('esperanzaStay')) return false;
      if (!isFilled(emailInput) || !emailInput.checkValidity()) return false;
      if (!syncPhoneValidity(phoneInput)) return false;
      if (hasGuest2) {
        if (!isFilled(emailInput2) || !emailInput2.checkValidity()) return false;
        if (!syncPhoneValidity(phoneInput2)) return false;
      }
    } else {
      if (phoneInput) phoneInput.setCustomValidity('');
      if (phoneInput2) phoneInput2.setCustomValidity('');
    }

    return true;
  }

  function updateSubmitState() {
    if (!submitButton) return;
    submitButton.disabled = !isFormComplete() || submitButton.dataset.submitting === '1';
  }

  function setStatus(message, type) {
    if (!statusEl) return;
    if (!message) {
      statusEl.hidden = true;
      statusEl.textContent = '';
      statusEl.classList.remove('is-error', 'is-success');
      return;
    }
    statusEl.hidden = false;
    statusEl.textContent = message;
    statusEl.classList.toggle('is-error', type === 'error');
    statusEl.classList.toggle('is-success', type === 'success');
  }

  function collectRsvpPayload() {
    const guest2Name = guest2Input?.value.trim() || '';
    const hasGuest2 = guest2Name.length > 0;
    const guest1Accepts = radioValue('attend1') === 'accept';
    const guest2Accepts = hasGuest2 && radioValue('attend2') === 'accept';
    const anyoneAccepts = guest1Accepts || guest2Accepts;

    return {
      guest1: guest1Input?.value.trim() || '',
      attend1: radioValue('attend1'),
      guest2: guest2Name,
      attend2: hasGuest2 ? radioValue('attend2') : '',
      dinner1: guest1Accepts ? radioValue('dinner1') : '',
      dinner2: guest2Accepts ? radioValue('dinner2') : '',
      allergies1: guest1Accepts ? allergiesNotes1?.value.trim() || 'None' : '',
      allergies2: guest2Accepts ? allergiesNotes2?.value.trim() || 'None' : '',
      esperanzaStay: anyoneAccepts ? radioValue('esperanzaStay') : '',
      email: anyoneAccepts ? emailInput?.value.trim() || '' : '',
      phone: anyoneAccepts ? phoneInput?.value.trim() || '' : '',
      email2: anyoneAccepts && hasGuest2 ? emailInput2?.value.trim() || '' : '',
      phone2: anyoneAccepts && hasGuest2 ? phoneInput2?.value.trim() || '' : ''
    };
  }

  function updateGuestLabels(section, attr, show, name) {
    const label = section?.querySelector(`[${attr}]`);
    if (!label) return;
    if (show) {
      label.hidden = false;
      label.textContent = `For ${name}`;
    } else {
      label.hidden = true;
      label.textContent = '';
    }
  }

  function updateRsvpFollowups() {
    const guest1Name = guest1Input?.value.trim() || 'Guest 1';
    const guest2Name = guest2Input?.value.trim() || '';
    const hasGuest2 = guest2Name.length > 0;
    const guest1Accepts = radioValue('attend1') === 'accept';
    const guest2Accepts = hasGuest2 && radioValue('attend2') === 'accept';
    const anyoneAccepts = guest1Accepts || guest2Accepts;
    const labelBoth = guest1Accepts && guest2Accepts;

    updateAttendLegends();
    setRadioGroupActive(attendGuest2, hasGuest2);
    setRadioGroupActive(dinnerGuest1, guest1Accepts);
    setRadioGroupActive(dinnerGuest2, guest2Accepts);
    setAllergiesSectionActive(allergiesGuest1, allergiesNotes1, guest1Accepts);
    setAllergiesSectionActive(allergiesGuest2, allergiesNotes2, guest2Accepts);
    setRadioGroupActive(travelSection, anyoneAccepts);

    const showContact = anyoneAccepts;
    const showGuest2Contact = showContact && hasGuest2;

    if (contactSection) contactSection.hidden = !showContact;
    if (contactGuest1) contactGuest1.hidden = !showContact;
    if (contactGuest2) contactGuest2.hidden = !showGuest2Contact;

    setTextControlActive(emailInput, showContact);
    setTextControlActive(phoneInput, showContact);
    setTextControlActive(emailInput2, showGuest2Contact);
    setTextControlActive(phoneInput2, showGuest2Contact);
    syncPhoneValidity(phoneInput);
    syncPhoneValidity(phoneInput2);

    updateGuestLabels(dinnerGuest1, 'data-dinner-guest-label="1"', guest1Accepts && (labelBoth || hasGuest2), guest1Name);
    updateGuestLabels(allergiesGuest1, 'data-allergies-guest-label="1"', guest1Accepts && (labelBoth || hasGuest2), guest1Name);
    updateGuestLabels(contactGuest1, 'data-contact-guest-label="1"', showContact && showGuest2Contact, guest1Name);
    if (guest2Accepts) {
      updateGuestLabels(dinnerGuest2, 'data-dinner-guest-label="2"', true, guest2Name || 'Guest 2');
      updateGuestLabels(allergiesGuest2, 'data-allergies-guest-label="2"', true, guest2Name || 'Guest 2');
    }
    if (showGuest2Contact) {
      updateGuestLabels(contactGuest2, 'data-contact-guest-label="2"', true, guest2Name || 'Guest 2');
    }

    document.getElementById('rsvpCard')?.classList.toggle(
      'rsvp-card--expanded',
      anyoneAccepts || hasGuest2 || isFilled(emailInput)
    );
    updateSubmitState();
  }

  if (hasPriorSubmission()) {
    showAlreadySubmittedState();
  } else {
    guest1Input?.addEventListener('input', updateRsvpFollowups);
    guest2Input?.addEventListener('input', updateRsvpFollowups);
    phoneInput?.addEventListener('input', () => {
      formatPhoneInputField(phoneInput);
      syncPhoneValidity(phoneInput);
      updateSubmitState();
    });
    phoneInput2?.addEventListener('input', () => {
      formatPhoneInputField(phoneInput2);
      syncPhoneValidity(phoneInput2);
      updateSubmitState();
    });
    rsvpForm.addEventListener('input', updateSubmitState);
    rsvpForm.addEventListener('change', updateRsvpFollowups);
    updateRsvpFollowups();

    rsvpForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (hasPriorSubmission()) {
        showAlreadySubmittedState();
        return;
      }

      updateRsvpFollowups();
      if (!isFormComplete() || !rsvpForm.reportValidity()) return;

      if (!RSVP_GOOGLE_SCRIPT_URL) {
        setStatus(
          'RSVP saving is not configured yet. Add your Google Apps Script URL in script.js (see HOSTING.md).',
          'error'
        );
        return;
      }

      if (submitButton) {
        submitButton.dataset.submitting = '1';
        submitButton.disabled = true;
        submitButton.textContent = 'Sending…';
      }
      setStatus('Sending your RSVP…');

      const payload = collectRsvpPayload();

      try {
        const response = await fetch(RSVP_GOOGLE_SCRIPT_URL, {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });

        const text = await response.text();
        let result = null;
        try {
          result = JSON.parse(text);
        } catch (err) {
          result = null;
        }

        if (!result || result.result !== 'success') {
          const err = new Error(
            result?.message ||
              'Could not confirm your RSVP was saved. Please try again.'
          );
          err.code = result?.code || '';
          throw err;
        }

        markSubmissionComplete(payload.email, partyAcceptedFromPayload(payload));
        showAlreadySubmittedState(partyAcceptedFromPayload(payload));
      } catch (err) {
        if (err && err.code === 'duplicate') {
          markSubmissionComplete(payload.email, partyAcceptedFromPayload(payload));
          showAlreadySubmittedState(partyAcceptedFromPayload(payload));
          return;
        }
        setStatus(
          (err?.message || '').toLowerCase().includes('already')
            ? err.message
            : 'Could not save your RSVP. Open the Apps Script Web App URL in a browser — if you see “Access Denied”, redeploy with Who has access: Anyone. See HOSTING.md.',
          'error'
        );
        if (submitButton) submitButton.dataset.submitting = '0';
        updateSubmitState();
      } finally {
        if (submitButton) {
          submitButton.dataset.submitting = '0';
          submitButton.textContent = 'Send Response';
        }
        updateSubmitState();
      }
    });
  }
}

// Countdown to wedding day
(function initWeddingCountdown() {
  const countdownEl = document.getElementById('wedding-countdown');
  if (!countdownEl) return;

  const dayEl = countdownEl.querySelector('[data-countdown-days]');
  const hourEl = countdownEl.querySelector('[data-countdown-hours]');
  const minuteEl = countdownEl.querySelector('[data-countdown-minutes]');
  const secondEl = countdownEl.querySelector('[data-countdown-seconds]');
  if (!dayEl || !hourEl || !minuteEl || !secondEl) return;

  const weddingDate = new Date('2027-01-09T16:30:00-07:00');
  const secondMs = 1000;
  const minuteMs = 60 * secondMs;
  const hourMs = 60 * minuteMs;
  const dayMs = 24 * hourMs;

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function render() {
    const diffMs = weddingDate.getTime() - Date.now();
    const clampedMs = Math.max(diffMs, 0);

    const days = Math.floor(clampedMs / dayMs);
    const hours = Math.floor((clampedMs % dayMs) / hourMs);
    const minutes = Math.floor((clampedMs % hourMs) / minuteMs);
    const seconds = Math.floor((clampedMs % minuteMs) / secondMs);

    dayEl.textContent = String(days);
    hourEl.textContent = pad(hours);
    minuteEl.textContent = pad(minutes);
    secondEl.textContent = pad(seconds);

    if (diffMs <= 0) {
      countdownEl.setAttribute('aria-label', 'It is wedding day.');
    }
  }

  render();
  window.setInterval(render, secondMs);
})();

// Section blocks reveal left → right when scrolled into view
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (!prefersReducedMotion.matches) {
  const welcomeSection = document.getElementById('welcome');
  const storySection = document.getElementById('story');
  const travelSection = document.getElementById('travel');
  const dressSection = document.getElementById('dress-code');
  const faqSection = document.getElementById('faq');

  const scrollRevealTargets = [
    ...(welcomeSection
      ? [
          welcomeSection.querySelector('.intro-heading'),
          welcomeSection.querySelector('.intro-body'),
          welcomeSection.querySelector('.intro-signoff'),
        ]
      : []),
    ...(storySection
      ? [
          storySection.querySelector('.story-section-title'),
          ...storySection.querySelectorAll('.story-body p'),
        ]
      : []),
    ...(travelSection ? [...travelSection.querySelectorAll('.travel-reveal')] : []),
    ...(dressSection ? [...dressSection.querySelectorAll('.dress-reveal')] : []),
    ...(faqSection ? [...faqSection.querySelectorAll('.faq-reveal')] : []),
  ].filter(Boolean);

  if (scrollRevealTargets.length > 0) {
    const scrollRevealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('story-in-view');
            scrollRevealObserver.unobserve(entry.target);
          }
        });
      },
      { root: null, threshold: 0.18, rootMargin: '0px 0px -6% 0px' }
    );

    scrollRevealTargets.forEach((el) => {
      el.classList.add('story-anim-ready');
      scrollRevealObserver.observe(el);
    });
  }
}

// Hero: start title/logo fades only after background video has a frame (avoids text before video)
(function initHeroAwaitVideo() {
  const hero = document.querySelector('.hero');
  const video = document.querySelector('.hero-bg-media');
  if (!hero) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    hero.classList.add('hero--media-ready');
    return;
  }

  if (!(video instanceof HTMLVideoElement)) {
    hero.classList.add('hero--media-ready');
    return;
  }

  const reveal = () => hero.classList.add('hero--media-ready');
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    reveal();
    return;
  }

  const fallbackMs = 4500;
  const timer = window.setTimeout(reveal, fallbackMs);
  let settled = false;

  function settle() {
    if (settled) return;
    settled = true;
    window.clearTimeout(timer);
    video.removeEventListener('loadeddata', settle);
    video.removeEventListener('canplay', settle);
    video.removeEventListener('error', onVideoError);
    reveal();
  }

  function onVideoError() {
    settle();
  }

  video.addEventListener('loadeddata', settle);
  video.addEventListener('canplay', settle);
  video.addEventListener('error', onVideoError, { once: true });
})();

(function initStoryPhotoSlideshow() {
  const root = document.querySelector('.story-slideshow');
  if (!root) return;
  const slides = [...root.querySelectorAll('.story-photo-slide')];
  if (slides.length < 2) return;

  function setActive(index) {
    slides.forEach((el, i) => {
      const on = i === index;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-hidden', on ? 'false' : 'true');
    });
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setActive(0);
    return;
  }

  let index = 0;
  const intervalMs = 7000;
  let timerId = 0;

  function tick() {
    index = (index + 1) % slides.length;
    setActive(index);
  }

  function start() {
    if (timerId) return;
    timerId = window.setInterval(tick, intervalMs);
  }

  function stop() {
    if (!timerId) return;
    window.clearInterval(timerId);
    timerId = 0;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stop();
    else start();
  });

  start();
})();

(function initStoryScrollAffordance() {
  const scrollEl = document.querySelector('.section-story .story-text-scroll');
  const affordance = document.querySelector('.story-scroll-affordance');
  if (!scrollEl || !affordance) return;

  const endSlackPx = 12;

  function updateStoryScrollUI() {
    const sh = scrollEl.scrollHeight;
    const ch = scrollEl.clientHeight;
    const canScroll = sh > ch + 2;
    const atEnd = !canScroll || scrollEl.scrollTop + ch >= sh - endSlackPx;

    affordance.classList.toggle('story-scroll-affordance--no-overflow', !canScroll);
    affordance.classList.toggle('story-scroll-affordance--at-end', canScroll && atEnd);
    scrollEl.classList.toggle('story-text-scroll--at-end', atEnd);
  }

  scrollEl.addEventListener('scroll', updateStoryScrollUI, { passive: true });
  window.addEventListener('resize', updateStoryScrollUI);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(updateStoryScrollUI);
    ro.observe(scrollEl);
  }
  updateStoryScrollUI();
})();
