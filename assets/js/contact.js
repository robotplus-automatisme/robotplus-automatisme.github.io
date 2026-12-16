/* ROBOT+ Automatisme — contact form of contact.html.

   Nothing is translated in this file: every message of the form (a field to correct, "sending", "message sent", "could not be
   sent") is an element of contact.html with its own data-i18n key. This script only shows or hides them, so French is written in
   the page and the other languages are in assets/js/i18n.js, like every other text of the site.

   The message is sent with Web3Forms (https://web3forms.com, free plan). The e-mail address of ROBOTPLUS is attached to the
   ACCESS KEY on their side: it is written nowhere on this site. The key is not a secret (it can be read in this file, and all it
   allows is to send a message to ROBOTPLUS, like the form itself). See README.md, "Contact form". */
(function () {
  'use strict';

  var CONFIG = {
    endpoint: 'https://api.web3forms.com/submit',
    accessKey: '12956dba-b8af-4385-a6db-b9d5669fac4e',   // access key of the ROBOTPLUS mailbox, given by Web3Forms on 16 December 2026 (README.md, "Contact form")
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
    failureNote.hidden = false;                  // the text typed by the visitor stays in the form
  }

  function send() {
    if (!CONFIG.accessKey || CONFIG.accessKey === NOT_SET) {
      if (window.console) console.error('contact.js: the access key of the form is not set (README.md, "Contact form").');
      failureNote.hidden = false;
      return;
    }
    if (typeof window.fetch !== 'function') { failed('fetch is not available'); return; }
    busy(true);
    var topic = subject.value;                   // French text of the chosen option: it is what ROBOTPLUS reads
    var who = line(name);
    var payload = {
      access_key: CONFIG.accessKey,
      subject: ('Site ROBOTPLUS — ' + topic + ' — ' + who).slice(0, 150),
      from_name: 'Site ROBOTPLUS',
      name: who,
      email: line(email),
      phone: line(phone) || '-',
      company: line(company) || '-',
      topic: topic,
      message: text(),
      visitor_language: (document.documentElement.lang || 'fr').toUpperCase()
    };
    var controller = window.AbortController ? new AbortController() : null;
    var timer = window.setTimeout(function () { if (controller) controller.abort(); }, CONFIG.timeoutMs);
    window.fetch(CONFIG.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload),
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
    if (first) { first.focus(); return; }
    if (trap.value) { sent(); return; }          // the hidden field is filled in: a robot. Pretend it worked, send nothing.
    send();
  });
})();
