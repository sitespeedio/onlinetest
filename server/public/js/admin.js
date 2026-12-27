document.addEventListener('click', function (e) {
  var button = e.target.closest('[data-empty-queue]');
  if (button) {
    var queue = button.getAttribute('data-empty-queue');
    if (confirm(`Are you sure you want to empty the queue: ${queue}?`)) {
      post('/admin/', { queueName: queue });
    }
  }
  var action = e.target.closest('[data-admin-post]');
  if (action && confirm(action.getAttribute('data-confirm'))) {
    post(action.getAttribute('data-admin-post'), {
      id: action.getAttribute('data-id'),
      back: action.getAttribute('data-back')
    });
  }
});

// Show the test dates in the time zone of the browser, as on the search page
function localizeTestDates(root) {
  function pad(value) {
    return String(value).padStart(2, '0');
  }
  root.querySelectorAll('.test-date time[datetime]').forEach(function (el) {
    var date = new Date(el.getAttribute('datetime'));
    if (isNaN(date.getTime())) return;
    el.textContent =
      date.getFullYear() +
      '-' +
      pad(date.getMonth() + 1) +
      '-' +
      pad(date.getDate()) +
      ' ' +
      pad(date.getHours()) +
      ':' +
      pad(date.getMinutes());
  });
}

document.addEventListener('DOMContentLoaded', function () {
  localizeTestDates(document);
  initTestsAutoRefresh();
});

// Auto-refresh of the test list, as on the search page. Off by
// default, and the choice is kept in localStorage.
function initTestsAutoRefresh() {
  var toggle = document.getElementById('admin-autorefresh-toggle');
  var status = document.getElementById('admin-autorefresh-status');
  var region = document.getElementById('admin-tests-results');
  if (!toggle || !status || !region) return;
  var STORAGE_KEY = 'onlinetest.admin.tests.autorefresh';
  var lastUpdatedAt = Date.now();
  var refreshing = false;
  var intervalId;

  function renderStatus() {
    if (!toggle.checked) {
      status.textContent = '';
    } else if (refreshing) {
      status.textContent = 'Updating…';
    } else {
      var secs = Math.round((Date.now() - lastUpdatedAt) / 1000);
      status.textContent = 'updated ' + secs + 's ago';
    }
  }

  async function refresh() {
    if (!toggle.checked || refreshing || document.hidden) return;
    refreshing = true;
    renderStatus();
    try {
      var res = await fetch(window.location.href, {
        cache: 'no-store',
        headers: { Accept: 'text/html' }
      });
      if (res.ok) {
        var doc = new DOMParser().parseFromString(
          await res.text(),
          'text/html'
        );
        var fresh = doc.getElementById('admin-tests-results');
        if (fresh) {
          region.innerHTML = fresh.innerHTML;
          localizeTestDates(region);
          lastUpdatedAt = Date.now();
        }
      }
    } catch {
      // Keep the list and try again at the next tick
    } finally {
      refreshing = false;
      renderStatus();
    }
  }

  function applyToggleState() {
    if (toggle.checked && !intervalId) {
      intervalId = setInterval(refresh, 15_000);
    } else if (!toggle.checked && intervalId) {
      clearInterval(intervalId);
      intervalId = undefined;
    }
    renderStatus();
  }

  try {
    toggle.checked = localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    // localStorage can be blocked: start with auto-refresh off
  }
  toggle.addEventListener('change', function () {
    try {
      if (toggle.checked) localStorage.setItem(STORAGE_KEY, '1');
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // The choice is then only kept for this page
    }
    applyToggleState();
  });
  setInterval(renderStatus, 1000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) refresh();
  });
  applyToggleState();
}

function post(url, fields) {
  var form = document.createElement('form');
  form.method = 'POST';
  form.action = url;
  for (var name in fields) {
    var input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = fields[name];
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

// Auto-refresh: poll the admin page and swap <main> innerHTML.
// Pauses when the tab isn't visible (Page Visibility API) so we
// don't keep hammering the server in background tabs. The "Updated
// …s ago" indicator ticks every second between fetches.
//
// Visual feedback layered on top:
//   * data-rollup numbers are animated from their pre-swap value
//     to their post-swap value so the eye picks up "+1 pending"
//     instead of the number just teleporting.
//   * The refresh indicator pulses on each fetch start.
//   * body[data-stage="initial"] gates the bar-chart entrance so
//     it plays once on first paint, not on every refresh.
(function () {
  var REFRESH_INTERVAL_MS = 15000;
  var ROLLUP_MS = 420;
  var lastUpdatedAt = Date.now();
  var refreshing = false;

  function setIndicator(text) {
    var el = document.getElementById('refresh-indicator');
    if (el) el.textContent = text;
  }

  function tickIndicator() {
    var seconds = Math.max(0, Math.round((Date.now() - lastUpdatedAt) / 1000));
    // Pad single digits with a non-breaking space so the rendered
    // string is the same column-count every tick — otherwise the
    // 9→10 and 14→0 transitions visibly shift the text inside the
    // indicator. The "Updating…" mid-fetch state is gone for the
    // same reason; the color pulse on the indicator already
    // signals "fetch in flight", and switching the text to a
    // different-length string just made the wobble worse.
    var secStr = seconds < 10 ? '\u00A0' + seconds : String(seconds);
    setIndicator('Updated ' + secStr + 's ago');
  }

  function captureRollups() {
    var map = {};
    var nodes = document.querySelectorAll('[data-rollup]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-rollup');
      var n = parseInt(nodes[i].textContent, 10);
      map[key] = isNaN(n) ? 0 : n;
    }
    return map;
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function animateNumber(el, from, to) {
    if (prefersReducedMotion()) {
      el.textContent = to;
      return;
    }
    var start = performance.now();
    function frame(now) {
      var t = Math.min(1, (now - start) / ROLLUP_MS);
      // easeOutCubic — quick start, gentle landing.
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(from + (to - from) * eased);
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function applyRollups(prevMap) {
    var nodes = document.querySelectorAll('[data-rollup]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var key = el.getAttribute('data-rollup');
      var to = parseInt(el.textContent, 10);
      if (isNaN(to)) continue;
      var from = prevMap[key];
      if (from === undefined || from === to) continue;
      animateNumber(el, from, to);
    }
  }

  function pulseIndicator() {
    var el = document.getElementById('refresh-indicator');
    if (!el) return;
    el.classList.remove('is-refreshing');
    // Force a reflow so the animation restarts even if the class
    // was just toggled off and on within the same tick.
    void el.offsetWidth;
    el.classList.add('is-refreshing');
  }

  async function refresh() {
    if (document.hidden || refreshing) return;
    refreshing = true;
    pulseIndicator();
    tickIndicator();
    try {
      var res = await fetch('/admin/', {
        cache: 'no-store',
        headers: { Accept: 'text/html' }
      });
      if (!res.ok) return;
      var html = await res.text();
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var fresh = doc.querySelector('main#main');
      var current = document.querySelector('main#main');
      if (fresh && current) {
        // Preserve focus on the active element if it lives inside
        // <main> and has a stable identifier (id), so retry/empty
        // buttons don't "jump out" mid-tab.
        var active = document.activeElement;
        var activeId = active && active.id ? active.id : null;
        var prevRollups = captureRollups();
        current.innerHTML = fresh.innerHTML;
        applyRollups(prevRollups);
        if (activeId) {
          var restored = document.getElementById(activeId);
          if (restored && typeof restored.focus === 'function') {
            restored.focus();
          }
        }
      }
      lastUpdatedAt = Date.now();
    } catch (_e) {
      // Network blip — leave the page as-is and try again next tick.
    } finally {
      refreshing = false;
      tickIndicator();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    // Only the overview refreshes: it replaces <main> with the overview
    if (!document.getElementById('refresh-indicator')) return;
    tickIndicator();
    setInterval(tickIndicator, 1000);
    setInterval(refresh, REFRESH_INTERVAL_MS);
    // Let the staggered bar-chart entrance finish, then drop the
    // gate so subsequent refreshes don't replay it.
    setTimeout(function () {
      document.body.removeAttribute('data-stage');
    }, 1200);
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && document.getElementById('refresh-indicator')) {
      refresh();
    }
  });
})();
