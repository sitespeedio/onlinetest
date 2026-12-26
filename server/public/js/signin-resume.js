// A user who adds a test without a login goes to the sign-in, and then
// back to the start page with ?resume=1. Keep the form in the session
// storage of the tab, and send it again after the sign-in.
(function () {
  var form = document.getElementById('analyze-form');
  if (!form) return;
  var KEY = 'onlinetest-pending-test';

  form.addEventListener('submit', function () {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(Array.from(new FormData(form))));
    } catch (e) {
      // Without session storage, the user adds the test again
    }
  });

  if (new URLSearchParams(window.location.search).get('resume') !== '1') return;
  history.replaceState(null, '', window.location.pathname);
  var saved;
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY));
    sessionStorage.removeItem(KEY);
  } catch (e) {
    return;
  }
  if (!Array.isArray(saved)) return;

  function setField(name, value) {
    var field = form.elements[name];
    if (!field) return;
    if (field.type === 'checkbox') {
      field.checked = true;
    } else {
      field.value = value;
    }
  }

  // The location sets the test types, the test type sets the browsers and
  // the device sets the browsers (settings.js), so set them in this order
  var first = ['location', 'testType', 'deviceId'];
  first.forEach(function (name) {
    var entry = saved.find(function (e) { return e[0] === name; });
    if (!entry) return;
    setField(name, entry[1]);
    form.elements[name].dispatchEvent(new Event('change'));
  });
  saved.forEach(function (entry) {
    if (first.indexOf(entry[0]) === -1) setField(entry[0], entry[1]);
  });
  form.requestSubmit();
})();
