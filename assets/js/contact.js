/* ROBOT+ Automatisme — contact form of contact.html.

   Nothing is translated in this file: every message of the form (a field to correct, "sending", "message sent", "could not be
   sent", "complete the anti-spam check") is an element of contact.html with its own data-i18n key. This script only shows or
   hides them, so French is written in the page and the other languages are in assets/js/i18n.js, like every other text of the site.

   The message is sent with Web3Forms (https://web3forms.com, free plan). The e-mail address of ROBOTPLUS is attached to the
   ACCESS KEY on their side: it is written nowhere on this site. The key is not a secret (it can be read in this file, and all it
   allows is to send a message to ROBOTPLUS, like the form itself). See README.md, "Contact form".

   Anti-spam check (hCaptcha, free plan of Web3Forms): this script loads the loader of Web3Forms
   (https://web3forms.com/client/script.js), which finds <div data-captcha="true"> in contact.html and brings hCaptcha there. The
   answer of the visitor is a one-time token; it is sent with the message in the field "h-captcha-response". Web3Forms checks it
   on their server once hCaptcha is switched on for the form in their dashboard (README.md, "Contact form", "hCaptcha"); until
   then the form works the same, but nothing refuses a message sent without the check. Without the <div> in contact.html, this
   script does not ask for the check any more. */
(function () {
  'use strict';

  var CONFIG = {
    endpoint: 'https://api.web3forms.com/submit',
    accessKey: '12956dba-b8af-4385-a6db-b9d5669fac4e',   // access key of the ROBOTPLUS mailbox, given by Web3Forms on 16 December 2026 (README.md, "Contact form")
    captchaLoader: 'https://web3forms.com/client/script.js',   // brings hCaptcha (shared site key of the free plan) into <div data-captcha="true">
    captchaWaitMs: 10000,                   // no check on the page after 10 seconds: the visitor is told (content blocker, network)
    timeoutMs: 20000                        // a message that is not accepted within 20 seconds is reported as not sent
  };
  var NOT_SET = 'YOUR_ACCESS_KEY' + '_HERE'; // written in two pieces, so that replacing the text above everywhere in this file keeps the check working

  var form = document.getElementById('contact-form');
  if (!form) return;
  var success = document.getElementById('cf-ok');
  var sendingNote = document.getElementById('cf-sending');
  var failureNote = document.getElementById('cf-fail');
  var button = form.querySelector('button[type="submit"]');
  var name = document.getElementById('cf-name');
  var company = document.getElementById('cf-company');
  var email = document.getElementById('cf-email');
  var phone = document.getElementById('cf-phone');
  var subject = document.getElementById('cf-subject');
  var message = document.getElementById('cf-message');
  var trap = document.getElementById('cf-confirm');
  var captchaBox = document.getElementById('cf-captcha-box');
  var captchaMount = captchaBox ? captchaBox.querySelector('[data-captcha="true"]') : null;
  var captchaAsk = document.getElementById('cf-captcha-err');          // "complete the anti-spam check above"
  var captchaMissing = document.getElementById('cf-captcha-missing');  // "the anti-spam check is not showing"
  var useCaptcha = !!(captchaBox && captchaMount && captchaAsk && captchaMissing);
  var sending = false;

  function line(input) { return input.value.replace(/\s+/g, ' ').trim(); }       // single-line field: one clean line
  function text() { return message.value.replace(/\r\n?/g, '\n').trim(); }       // message: keeps its line breaks

  /* ---------- the four required fields ---------- */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var checks = [
    [name, function () { return line(name).length >= 2; }],
    [email, function () { return EMAIL.test(line(email)); }],
    [subject, function () { return subject.value !== ''; }],
    [message, function () { return text().length >= 10; }]
  ];

  // show or hide the message of a field (an element of the page, already in the language of the visitor)
  function mark(field, bad) {
    var note = document.getElementById(field.getAttribute('data-error'));
    if (bad) {
      field.setAttribute('aria-invalid', 'true');
      if (note) { note.hidden = false; field.setAttribute('aria-describedby', note.id); }
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
      if (note) note.hidden = true;
    }
  }
  checks.forEach(function (c) {
    var recheck = function () { if (c[0].getAttribute('aria-invalid')) mark(c[0], !c[1]()); };   // the message goes away once fixed
    c[0].addEventListener('input', recheck);
    c[0].addEventListener('change', recheck);
  });

  /* ---------- "Nous contacter" from a solution page: ?solution=<page> chooses the subject ---------- */
  (function () {
    var wanted = '';
    try { wanted = new URLSearchParams(window.location.search).get('solution') || ''; } catch (e) { /* old browser: no choice */ }
    if (!wanted) return;
    Array.prototype.forEach.call(subject.options, function (option) {
      if (option.getAttribute('data-solution') === wanted) subject.value = option.value;
    });
  })();

  /* ---------- anti-spam check (hCaptcha, brought by the loader of Web3Forms) ---------- */
  var SITE_LANGUAGES = /^(fr|en|it|de|es|pt|ro)$/;     // the languages of the site, all of them known to hCaptcha

  function captchaShown() { return !!captchaMount.querySelector('iframe'); }

  // the answer of the visitor: hCaptcha puts it in a field named h-captcha-response, inside the form (empty until the check is passed,
  // and again once it has expired or has been used)
  function captchaToken() {
    var fields = form.querySelectorAll('[name="h-captcha-response"]');
    for (var i = 0; i < fields.length; i++) {
      if (fields[i].value && String(fields[i].value).trim()) return String(fields[i].value).trim();
    }
    if (window.hcaptcha && typeof window.hcaptcha.getResponse === 'function') {
      try { return String(window.hcaptcha.getResponse() || '').trim(); } catch (e) { /* the check is not ready */ }
    }
    return '';
  }

  // a token is used once: after a refused send the visitor passes the check again
  function captchaReset() {
    try { if (window.hcaptcha && typeof window.hcaptcha.reset === 'function') window.hcaptcha.reset(); } catch (e) { /* nothing to reset */ }
  }

  // kind: 'ask' = "complete the check above", 'missing' = "the check is not showing", '' = no message
  function captchaProblem(kind) {
    captchaAsk.hidden = kind !== 'ask';
    captchaMissing.hidden = kind !== 'missing';
    if (kind) {
      captchaBox.classList.add('is-invalid');
      captchaBox.setAttribute('aria-describedby', kind === 'ask' ? captchaAsk.id : captchaMissing.id);
    } else {
      captchaBox.classList.remove('is-invalid');
      captchaBox.removeAttribute('aria-describedby');
    }
  }

  function loadCaptcha() {
    var lang = (document.documentElement.lang || '').slice(0, 2);
    if (SITE_LANGUAGES.test(lang)) captchaMount.setAttribute('data-lang', lang);     // the check speaks the language of the page
    if (captchaBox.clientWidth && captchaBox.clientWidth < 310) {                    // the usual check is 303 px wide: a small phone gets the compact one
      captchaMount.setAttribute('data-size', 'compact');
      captchaBox.classList.add('is-compact');
    }
    window.rpCaptchaChanged = function () { if (captchaToken()) captchaProblem(''); };   // called by hCaptcha (data-callback of the <div>)
    if (window.MutationObserver) {                                                       // the check appeared (late): the notice goes away
      new MutationObserver(function () { if (captchaShown() && !captchaMissing.hidden) captchaProblem(''); })
        .observe(captchaMount, { childList: true, subtree: true });
    }
    var loader = document.createElement('script');
    loader.src = CONFIG.captchaLoader;
    loader.async = true;
    loader.defer = true;
    loader.onerror = function () { captchaProblem('missing'); };                         // blocked (content blocker) or unreachable
    document.body.appendChild(loader);
    window.setTimeout(function () { if (!captchaShown()) captchaProblem('missing'); }, CONFIG.captchaWaitMs);
  }
  if (useCaptcha) loadCaptcha();

  /* ---------- sending ---------- */
  function busy(on) {
    sending = on;
    sendingNote.hidden = !on;
    if (on) button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled');
  }
  function sent() {
    busy(false);
    form.hidden = true;
    success.hidden = false;
    success.focus();
  }
  function failed(reason) {
    busy(false);
    if (window.console) console.warn('contact.js: the message was not sent (' + reason + ')');
    if (useCaptcha) {
      captchaReset();
      if (/captcha/i.test(String(reason))) {     // the service did not accept the check (expired, already used...): the visitor passes it again
        captchaProblem('ask');
        captchaBox.focus();
        return;
      }
    }
    failureNote.hidden = false;                  // the text typed by the visitor stays in the form
  }

  function send(token) {
    if (!CONFIG.accessKey || CONFIG.accessKey === NOT_SET) {
      if (window.console) console.error('contact.js: the access key of the form is not set (README.md, "Contact form").');
      failureNote.hidden = false;
      return;
    }
    if (typeof window.fetch !== 'function' || typeof window.FormData !== 'function') { failed('fetch is not available'); return; }
    busy(true);
    var topic = subject.value;                   // French text of the chosen option: it is what ROBOTPLUS reads
    var who = line(name);
    var data = new FormData();                   // the format of a form of Web3Forms (and of its hCaptcha): no preliminary request, nothing to configure
    data.append('access_key', CONFIG.accessKey);
    data.append('subject', ('Site ROBOTPLUS — ' + topic + ' — ' + who).slice(0, 150));
    data.append('from_name', 'Site ROBOTPLUS');
    data.append('name', who);
    data.append('email', line(email));
    data.append('phone', line(phone) || '-');
    data.append('company', line(company) || '-');
    data.append('topic', topic);
    data.append('message', text());
    data.append('visitor_language', (document.documentElement.lang || 'fr').toUpperCase());
    if (useCaptcha) data.append('h-captcha-response', token);
    var controller = window.AbortController ? new AbortController() : null;
    var timer = window.setTimeout(function () { if (controller) controller.abort(); }, CONFIG.timeoutMs);
    window.fetch(CONFIG.endpoint, {
      method: 'POST',
      headers: { 'Accept': 'application/json' },   // the Content-Type (multipart + boundary) is set by the browser
      body: data,
      credentials: 'omit',
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      return response.json().then(
        function (json) { return { ok: response.ok && json.success !== false, why: json.message || response.status }; },
        function () { return { ok: response.ok, why: response.status }; }
      );
    }).then(function (result) {
      window.clearTimeout(timer);
      if (result.ok) sent(); else failed(result.why);
    }, function (error) {
      window.clearTimeout(timer);
      failed(error && error.name ? error.name : 'network');
    });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (sending) return;
    failureNote.hidden = true;
    var first = null;
    checks.forEach(function (c) {
      var bad = !c[1]();
      mark(c[0], bad);
      if (bad && !first) first = c[0];
    });
    var token = '', captcha = '';
    if (useCaptcha && !trap.value) {             // a robot that fills the hidden field is not asked for the check
      token = captchaToken();
      if (!token) captcha = captchaShown() ? 'ask' : 'missing';
      captchaProblem(captcha);
    }
    if (first) { first.focus(); return; }
    if (trap.value) { sent(); return; }          // the hidden field is filled in: a robot. Pretend it worked, send nothing.
    if (captcha) { captchaBox.focus(); return; }
    send(token);
  });
})();
