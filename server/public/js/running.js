const runningScript = document.currentScript;
const testId = runningScript.dataset.testId;
const showRandomAIImage = runningScript.dataset.showRandomAiImage === 'true';
const STEPS = ['queued', 'starting', 'recording', 'testing', 'report'];
const startTime = Date.now();
let pollTimer;
let resultUrl;

document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'visible') {
    if (resultUrl) {
      window.location.href = resultUrl;
    } else {
      worker();
    }
  }
});

// Read the progress from the sitespeed.io log lines, for example
// "Testing url https://www.sitespeed.io/ iteration 2".
function parseProgress(logs) {
  const progress = { iteration: 0, iterations: 0, completed: 0, results: [], report: false, recording: false, recorded: false };
  for (const line of logs.join('\n').split('\n')) {
    let match;
    // A test that runs again after its testrunner stopped keeps the log of
    // the first run, so start over when sitespeed.io starts.
    if (line.includes('INFO: Versions OS:')) {
      Object.assign(progress, { iteration: 0, iterations: 0, completed: 0, results: [], report: false });
    } else if (line.includes('Start WebPageReplay Record')) {
      progress.recording = true;
    } else if (line.includes('Stopped WebPageReplay record')) {
      Object.assign(progress, { iteration: 0, iterations: 0, completed: 0, results: [], recording: false, recorded: true });
    } else if (progress.recording) {
      continue;
    } else if ((match = line.match(/Running tests using \S+ - (\d+) iteration/))) {
      progress.iterations = Number(match[1]);
    } else if ((match = line.match(/Testing url (\S+) iteration (\d+)/))) {
      progress.iteration = Number(match[2]);
    } else if ((match = line.match(/INFO: (\S+) TTFB: ([\d.]+m?s)/))) {
      progress.completed = progress.iteration;
      progress.results.push({
        iteration: progress.iteration,
        url: match[1],
        ttfb: match[2],
        firstPaint: line.match(/firstPaint: ([\d.]+m?s)/)?.[1],
        lcp: line.match(/LCP: ([\d.]+m?s)/)?.[1]
      });
    } else if (/HTML stored in|Uploading .* to S3/.test(line)) {
      progress.report = true;
    }
  }
  return progress;
}

function formatElapsed(elapsed) {
  const seconds = Math.floor((elapsed ?? Date.now() - startTime) / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function renderSteps(step) {
  const current = STEPS.indexOf(step);
  document.querySelectorAll('.progress-steps li').forEach(function (item) {
    const index = STEPS.indexOf(item.dataset.step);
    item.classList.toggle('is-done', index < current);
    item.classList.toggle('is-current', index === current);
    if (index === current) {
      item.setAttribute('aria-current', 'step');
    } else {
      item.removeAttribute('aria-current');
    }
  });
}

// sitespeed.io logs "850ms" or "1.57s"
function toMs(value) {
  return value.endsWith('ms') ? Number.parseFloat(value) : Number.parseFloat(value) * 1000;
}

function renderResults(results) {
  const bars = document.getElementById('iteration-bars');
  if (bars.children.length === results.length) return;
  const withLcp = results.filter(result => result.lcp).toSorted((a, b) => toMs(a.lcp) - toMs(b.lcp));
  const maxLcp = withLcp.length > 0 ? toMs(withLcp.at(-1).lcp) : 1;
  bars.replaceChildren();
  results.forEach(function (result, index) {
    const bar = document.createElement('span');
    bar.title = result.url + '\n#' + result.iteration + ' TTFB ' + result.ttfb +
      (result.firstPaint ? ' · First paint ' + result.firstPaint : '') +
      (result.lcp ? ' · LCP ' + result.lcp : '');
    bar.classList.toggle('is-latest', index === results.length - 1);
    // The bar compares the LCP of this iteration with the slowest one.
    bar.style.height = result.lcp ? (toMs(result.lcp) / maxLcp) * 100 + '%' : '0';
    bars.appendChild(bar);
  });

  const latest = results.at(-1);
  const label = document.createElement('strong');
  label.textContent = '#' + latest.iteration;
  const median = withLcp[Math.floor((withLcp.length - 1) / 2)];
  document.getElementById('iteration-latest').replaceChildren(
    'Latest ',
    label,
    ' ' + [latest.ttfb, latest.firstPaint || '-', latest.lcp || '-'].join(' / ') +
      (median ? ' · median LCP ' + median.lcp : '')
  );
  document.getElementById('iteration-results').hidden = false;
}

// The host is shorter than the URL and tells two tabs apart.
function getTitle(testName) {
  try {
    return new URL(testName).host + ' – sitespeed.io';
  } catch {
    return testName + ' – sitespeed.io';
  }
}

function addRecordingStep() {
  if (document.querySelector('.progress-steps li[data-step="recording"]')) return;
  const item = document.createElement('li');
  item.dataset.step = 'recording';
  item.textContent = 'Recording';
  document.querySelector('.progress-steps li[data-step="testing"]').before(item);
}

// The server counts this test too: place 1 runs next
function queuePlace(placeInQueue) {
  const before = (placeInQueue || 1) - 1;
  if (before === 0) return 'Your test runs next';
  return before + (before === 1 ? ' test' : ' tests') + ' before yours';
}

function renderProgress(status, logs, testName, placeInQueue, elapsed, replay, rerun) {
  if (replay) addRecordingStep();
  const progress = parseProgress(logs);
  let step = 'starting';
  let stage = 'Starting the test';
  let titleStage = 'Starting';
  if (status === 'waiting') {
    step = 'queued';
    stage = 'Waiting in the queue';
    titleStage = placeInQueue > 1 ? 'Queued #' + placeInQueue : 'Next';
  } else if (progress.recording) {
    step = 'recording';
    stage = 'Recording the page';
    titleStage = 'Recording';
  } else if (progress.report) {
    step = 'report';
    stage = 'Building the report';
    titleStage = 'Report';
  } else if (progress.recorded && progress.iteration === 0) {
    step = 'testing';
    stage = 'Starting the replay';
    titleStage = 'Testing';
  } else if (progress.iteration > 0) {
    step = 'testing';
    stage = progress.iterations > 0
      ? 'Iteration ' + progress.iteration + ' of ' + progress.iterations
      : 'Iteration ' + progress.iteration;
    titleStage = progress.iterations > 0
      ? progress.iteration + '/' + progress.iterations
      : 'Testing';
  }
  renderSteps(step);
  const queueText = document.getElementById('queue-text');
  if (queueText) queueText.hidden = status !== 'waiting';
  if (status === 'waiting') {
    // Results from a run that stopped are not the results of this test
    document.getElementById('iteration-bars').replaceChildren();
    document.getElementById('iteration-results').hidden = true;
  } else {
    renderResults(progress.results);
  }

  const stageElement = document.getElementById('progress-stage');
  if (stageElement.textContent !== stage) stageElement.textContent = stage;
  document.getElementById('progress-detail').textContent = status === 'waiting'
    ? queuePlace(placeInQueue) + ' · ' +
      (rerun ? 'The testrunner stopped during the test, so the test runs again' : formatElapsed(elapsed) + ' in the queue')
    : formatElapsed(elapsed) + ' elapsed';

  const bar = document.getElementById('progress-bar');
  bar.hidden = step !== 'testing' && step !== 'report';
  bar.value = progress.report ? 1 : progress.completed / (progress.iterations || 1);

  document.title = titleStage + ' · ' + getTitle(testName);
}

// When the tab is hidden, stay on this page until the user comes back,
// so the finished state is visible in the tab title.
function finish(url, failed, testName) {
  if (document.visibilityState === 'visible') {
    window.location.href = url;
    return;
  }
  resultUrl = url;
  document.title = (failed ? '✗ Failed · ' : '✓ Done · ') + getTitle(testName);
}

// One tip at a time, and another one every 15 seconds, never the same twice
// in a row. The tips come from config/tips.yaml.
function startTips() {
  const data = document.getElementById('tips-data');
  if (!data) return;
  const tips = JSON.parse(data.textContent);
  const text = document.getElementById('running-tip-text');
  // The server shows the first tip
  let index = Math.max(tips.indexOf(text.textContent), 0);
  if (tips.length > 1) {
    setInterval(function () {
      index = (index + 1 + Math.floor(Math.random() * (tips.length - 1))) % tips.length;
      text.textContent = tips[index];
    }, 15_000);
  }
}

function worker() {
  clearTimeout(pollTimer);
  const images = ['/img/ai/performance-engineers-healthy-relationship-to-google.jpg'];
  const texts = ['Performance Engineers healthy relationship to Google'];
  let xhr = new XMLHttpRequest();
  xhr.open("GET", "/api/status/" + encodeURIComponent(testId), true);
  xhr.onload = function() {
    const serverResponse = JSON.parse(xhr.responseText);
    const testName = serverResponse.url === '' ? serverResponse.scriptingName : serverResponse.url;
    const urlElement = document.getElementById('running-url-text');
    if (urlElement.textContent !== testName) {
      urlElement.textContent = testName;
      document.getElementById('running-url').title = testName;
    }

    if (showRandomAIImage === true) {
      const index = Math.floor(Math.random() * images.length);
      const messageElement = document.getElementById('message');
      const image = document.createElement('img');
      image.src = images[index];
      image.alt = texts[index];

      const header = document.createElement('h2');
      header.textContent = 'AI generated content:' + texts[0];

      messageElement.innerHTML = '';

      messageElement.appendChild(header);
      messageElement.appendChild(image);
    } else {
      // The logs and the test name come from the user, so add them as text
      const messageElement = document.getElementById('message');
      const atBottom = messageElement.scrollHeight - messageElement.scrollTop - messageElement.clientHeight < 24;
      messageElement.replaceChildren();
      serverResponse.logs.forEach(function (line, index) {
        if (index > 0) messageElement.appendChild(document.createElement('br'));
        messageElement.appendChild(document.createTextNode(line));
      });
      if (atBottom) messageElement.scrollTop = messageElement.scrollHeight;
    }
    renderProgress(serverResponse.status, serverResponse.logs, testName, serverResponse.placeInQueue, serverResponse.elapsed, serverResponse.replay, serverResponse.rerun);
    if (serverResponse.status === 'waiting') {
      document.getElementById('title').textContent = "Waiting to run tests " + testName;
      document.getElementById('message').textContent = serverResponse.message;
      pollTimer = setTimeout(worker, 2000);
    } else if (serverResponse.status === 'active' || serverResponse.status === 'stuck') {
        document.getElementById('title').textContent = "Testing " + testName;
        pollTimer = setTimeout(worker, 1000);
    }
    else if (serverResponse.status === 'completed' || serverResponse.status === 'failed') {
      if (serverResponse.result) {
          finish(serverResponse.result, serverResponse.status === 'failed', testName);
      } else location.reload();
      return;
    }
  }
  xhr.onerror = function() {
  // oops couldn't fetch the response
  console.error('Could not fetch the response');
  pollTimer = setTimeout(worker, 5000);
};
xhr.send();
};

// Links in the queue text open in a new window, so the user keeps this page
function openQueueTextLinksInNewWindow() {
  document.querySelectorAll('#queue-text a').forEach(function (link) {
    link.target = '_blank';
    link.rel = 'noopener';
  });
}

worker();
// The script runs in the head, before the page has the tip elements
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startTips);
  document.addEventListener('DOMContentLoaded', openQueueTextLinksInNewWindow);
} else {
  startTips();
  openQueueTextLinksInNewWindow();
}
