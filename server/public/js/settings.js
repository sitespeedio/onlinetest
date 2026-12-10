(function () {
  var raw = document.getElementById('locations-data');
  if (!raw) return;
  var data;
  try { data = JSON.parse(raw.textContent); } catch (e) { return; }
  var locations = data.locations || [];
  var queueSizes = data.queueSizes || {};
  var labels = data.labels || {};
  var byName = {};
  locations.forEach(function (loc) { byName[loc.name] = loc; });

  var locationEl = document.getElementById('location');
  var testTypeEl = document.getElementById('testType');
  var browserEl = document.getElementById('browser');
  var connectivityEl = document.getElementById('connectivity');
  var deviceEl = document.getElementById('deviceId');
  if (!locationEl) return;

  function setOptions(select, values, formatter) {
    var previous = select.value;
    while (select.firstChild) select.removeChild(select.firstChild);
    values.forEach(function (value) {
      var opt = document.createElement('option');
      opt.value = value;
      opt.textContent = formatter ? formatter(value) : value;
      select.appendChild(opt);
    });
    if (values.indexOf(previous) !== -1) {
      select.value = previous;
    }
  }

  function refreshTestTypes(loc) {
    var seen = {};
    var types = [];
    (loc.setup || []).forEach(function (s) {
      if (!seen[s.type]) { seen[s.type] = true; types.push(s.type); }
    });
    setOptions(testTypeEl, types, function (t) {
      return t === 'emulatedMobile' ? (labels.emulatedMobile || t) : t;
    });
  }

  function pickSetup(loc, testType) {
    var setups = (loc.setup || []).filter(function (s) { return s.type === testType; });
    // Each Android phone is its own setup, with its own browsers
    var device = deviceEl && deviceEl.value;
    return setups.find(function (s) { return s.deviceId === device; }) || setups[0];
  }

  function refreshBrowsers(setup) {
    setOptions(browserEl, (setup && setup.browsers) || []);
    setOptions(connectivityEl, (setup && setup.connectivity) || []);
  }

  function refreshForSetup(setup) {
    refreshBrowsers(setup);
    refreshDevices(setup);
    updateReplay(setup);
  }

  // A replay needs a testrunner that runs tests in Docker, or an Android
  // phone
  function updateReplay(setup) {
    var replayEl = document.getElementById('webpagereplay');
    if (!replayEl) return;
    var allowed = !!setup && (setup.useDocker === true || setup.type === 'android');
    replayEl.disabled = !allowed;
    if (!allowed) replayEl.checked = false;
    var note = document.getElementById('replay-not-possible');
    if (note) note.hidden = allowed;
    if (connectivityEl) connectivityEl.disabled = replayEl.checked;
  }

  function refreshDevices(setup) {
    if (!deviceEl) return;
    while (deviceEl.firstChild) deviceEl.removeChild(deviceEl.firstChild);
    if (!setup || setup.type !== 'android') return;
    // Android setups live as siblings within the same location, not
    // nested under one setup. Walk every setup in the location and
    // collect the ones that carry a deviceId.
    var loc = byName[locationEl.value];
    if (!loc) return;
    (loc.setup || []).forEach(function (s) {
      if (s.type === 'android' && s.deviceId) {
        var opt = document.createElement('option');
        opt.value = s.deviceId;
        opt.textContent = s.deviceId + ' (' + (queueSizes[s.queue] != null ? queueSizes[s.queue] : '?') + ')';
        deviceEl.appendChild(opt);
      }
    });
  }

  // Show the supporter of the chosen location, if it has one
  function showSupporter() {
    document.querySelectorAll('[data-supporter-location]').forEach(function (el) {
      el.hidden = el.dataset.supporterLocation !== locationEl.value;
    });
  }

  function applyLocation() {
    showSupporter();
    var loc = byName[locationEl.value];
    if (!loc) return;
    refreshTestTypes(loc);
    refreshForSetup(pickSetup(loc, testTypeEl.value));
  }

  function applyTestType() {
    var loc = byName[locationEl.value];
    if (!loc) return;
    refreshForSetup(pickSetup(loc, testTypeEl.value));
  }

  function applyDevice() {
    var loc = byName[locationEl.value];
    if (!loc) return;
    refreshBrowsers(pickSetup(loc, testTypeEl.value));
  }

  locationEl.addEventListener('change', applyLocation);
  // The browser can keep the chosen location when the user goes back
  showSupporter();

  // A replay has its own connectivity on the Replay tab
  var replayEl = document.getElementById('webpagereplay');
  if (replayEl && connectivityEl) {
    var applyReplay = function () {
      connectivityEl.disabled = replayEl.checked;
    };
    replayEl.addEventListener('change', applyReplay);
    applyReplay();
  }
  var startLocation = byName[locationEl.value];
  if (startLocation) updateReplay(pickSetup(startLocation, testTypeEl.value));
  testTypeEl.addEventListener('change', applyTestType);
  if (deviceEl) deviceEl.addEventListener('change', applyDevice);
})();
