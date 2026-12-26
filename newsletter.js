/* Newsletter sign-up: posts to the HubSpot form "Soliton Power Newsletter". Sets no cookies and loads no HubSpot script. */
(function () {
  'use strict';
  var URL = 'https://api-eu1.hsforms.com/submissions/v3/integration/submit/149907793/d6ee357d-c552-4a13-904a-5f4edc0c61bd';
  var SUBSCRIPTION = 4325700678; // HubSpot subscription type: Marketing Information
  var form = document.getElementById('nl-form'); if (!form) return;
  var note = document.getElementById('nl-note'), btn = form.querySelector('button[type="submit"]'), label = btn.textContent;
  var FAIL = 'Sorry, that didn’t go through. Please try again, or email hello@solitonpower.com and we’ll add you.';
  function say(msg, bad) { note.textContent = msg; note.classList.toggle('is-bad', !!bad); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (form.elements.website.value) return; // filled only by bots
    var email = form.elements.email, ok = form.elements.consent;
    email.value = email.value.trim();
    if (!email.checkValidity()) { say('Please enter a valid email address.', true); email.focus(); return; }
    if (!ok.checked) { say('Please tick the box so we can email you.', true); ok.focus(); return; }
    var text = document.getElementById('nl-consent-text').getAttribute('data-consent');
    var fields = [{ objectTypeId: '0-1', name: 'email', value: email.value }];
    var first = form.elements.firstname.value.trim();
    if (first) fields.push({ objectTypeId: '0-1', name: 'firstname', value: first });
    btn.disabled = true; btn.textContent = 'Signing up…'; say('');
    fetch(URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: fields,
        context: { pageUri: location.origin + location.pathname, pageName: 'Soliton Power newsletter' },
        legalConsentOptions: { consent: { consentToProcess: true, text: text,
          communications: [{ value: true, subscriptionTypeId: SUBSCRIPTION, text: text }] } }
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.ok) {
          form.hidden = true;
          var done = document.getElementById('nl-done'); done.hidden = false; done.focus();
          return;
        }
        var bad = (d.errors || []).some(function (x) { return /EMAIL/.test(x.errorType || ''); });
        throw bad ? 'email' : 'fail';
      });
    }).catch(function (err) {
      btn.disabled = false; btn.textContent = label;
      say(err === 'email' ? 'That email address wasn’t accepted. Please check it and try again.' : FAIL, true);
    });
  });
})();
