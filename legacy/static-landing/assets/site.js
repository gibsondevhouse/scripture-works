/* scripture.works — landing page behaviour. No third-party code; nothing here contacts another site. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------------------------
     Early-access sign-up — HELD.
     While this is empty the sign-up forms stay hidden and the page says there is no sign-up yet,
     because there is nowhere to store an address. When the site's own sign-up address exists
     (for example '/api/waitlist'), put it here and the forms appear. It must be a path on this
     same site: an address on another site is ignored, so visitors' emails cannot be sent elsewhere.
     Before switching it on, the privacy page must say what the address is used for.
     ------------------------------------------------------------------------------------------ */
  var WAITLIST_ENDPOINT = '';

  var REQUESTED_KEY = 'sw_notify_requested';

  /* ---------- Hebrew vowel points ---------- */
  // Strips vowel points and cantillation marks (U+0591–05BD, 05BF, 05C1–05C2, 05C4–05C5, 05C7),
  // keeping the maqaf (05BE) and the sof pasuq (05C3), which are punctuation.
  // The button ships hidden and is revealed here, so it never appears as a control that does nothing.
  var toggle = document.getElementById('niqqud');
  var hebrew = document.getElementById('hebrew');
  var cue = document.getElementById('cue');
  if (toggle && hebrew && hebrew.lastChild) {
    var node = hebrew.lastChild;
    var pointed = node.nodeValue;
    var bare = pointed.replace(/[֑-ׇֽֿׁׂׅׄ]/g, '');
    toggle.hidden = false;
    if (cue) cue.hidden = false;
    toggle.addEventListener('click', function () {
      var on = toggle.getAttribute('aria-pressed') !== 'true';
      toggle.setAttribute('aria-pressed', String(on));
      hebrew.classList.add('is-changing');
      node.nodeValue = on ? pointed : bare;
      // Two frames: the first commits the dimmed state, the second lets the text ease back in.
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { hebrew.classList.remove('is-changing'); });
      });
    });
  }

  /* ---------- Year ---------- */
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Early-access forms ---------- */
  // Only a same-site path is accepted: one leading slash, not two.
  var endpointOk = /^\/(?!\/)/.test(WAITLIST_ENDPOINT);
  if (!endpointOk) return;

  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function remembered() {
    try { return window.localStorage.getItem(REQUESTED_KEY) === '1'; } catch (e) { return false; }
  }
  function remember() {
    // Stores only the fact that a request was made, never the address itself.
    try { window.localStorage.setItem(REQUESTED_KEY, '1'); } catch (e) { /* private mode: nothing to do */ }
  }

  var held = document.querySelectorAll('[data-when="held"]');
  var open = document.querySelectorAll('[data-when="open"]');
  var forms = document.querySelectorAll('form[data-notify]');
  var i;
  for (i = 0; i < held.length; i++) held[i].hidden = true;
  for (i = 0; i < open.length; i++) open[i].hidden = false;

  function setDone(form) {
    form.setAttribute('data-state', 'done');
    var status = form.querySelector('.notify-status');
    status.removeAttribute('data-kind');
    status.textContent = 'You’re on the list. One email, when early access opens.';
  }

  function wire(form) {
    var input = form.querySelector('input[type="email"]');
    var button = form.querySelector('button');
    var status = form.querySelector('.notify-status');
    var label = button.textContent;

    function say(kind, text) {
      if (kind) status.setAttribute('data-kind', kind); else status.removeAttribute('data-kind');
      status.textContent = text;
    }

    form.hidden = false;
    if (remembered()) { setDone(form); return; }

    input.addEventListener('input', function () {
      if (input.getAttribute('aria-invalid') === 'true') {
        input.removeAttribute('aria-invalid');
        say('', '');
      }
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var email = input.value.trim();
      if (!email || email.length > 254 || !EMAIL.test(email)) {
        input.setAttribute('aria-invalid', 'true');
        say('error', 'Enter an email address, like name@example.com.');
        input.focus();
        return;
      }

      button.disabled = true;
      button.textContent = 'Sending…';
      say('', '');

      var controller = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 10000) : 0;

      fetch(WAITLIST_ENDPOINT, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email }),
        signal: controller ? controller.signal : undefined
      }).then(function (response) {
        if (response.ok) {
          // The confirmation appears only after the site has accepted the address.
          remember();
          for (var j = 0; j < forms.length; j++) setDone(forms[j]);
          return;
        }
        say('error', response.status === 429
          ? 'Too many tries just now. Wait a minute, then try again.'
          : 'That didn’t go through. Nothing was saved; please try again.');
      }).catch(function () {
        say('error', 'That didn’t go through. Check your connection and try again.');
      }).then(function () {
        if (timer) clearTimeout(timer);
        button.disabled = false;
        button.textContent = label;
      });
    });
  }

  for (i = 0; i < forms.length; i++) wire(forms[i]);
})();
