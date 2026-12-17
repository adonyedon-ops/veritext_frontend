const API_URL = 'https://veritext-backend-xqu3.onrender.com';
let reports = [];

const checkForm = document.getElementById('check-form');
const runBtn = document.getElementById('run-btn');
const outputBox = document.getElementById('output');
const logList = document.getElementById('log-list');
const riskFilter = document.getElementById('risk-filter');
const searchInput = document.getElementById('search-input');

async function fetchReports() {
  try {
    const res = await fetch(`${API_URL}/reports`);
    reports = await res.json();
    updateStats();
    if (logList) renderLogs();
  } catch (err) {
    if (logList) {
      logList.innerHTML = `<p class="status-msg">Backend offline. Start node server.js to load logs.</p>`;
    }
  }
}

function updateStats() {
  const totalEl = document.getElementById('stat-total');
  if (!totalEl) return;

  const total = reports.length;
  const high = reports.filter((r) => r.riskLevel === 'High').length;
  const avg = total
    ? Math.round(reports.reduce((sum, r) => sum + Number(r.score || 0), 0) / total)
    : 0;

  totalEl.textContent = total;
  document.getElementById('stat-high').textContent = high;
  document.getElementById('stat-avg').textContent = `${avg}%`;
}

function highlightTriggers(rawText) {
  const safe = escapeText(rawText);
  return safe.replace(
    /(https?:\/\/[^\s]+|24h|urgent|immediately|suspended|locked|telegram|verify|rs\s*\d[\d,]*)/gi,
    '<span class="hl">$1</span>'
  );
}

function renderLogs() {
  if (!logList) return;
  const selected = riskFilter ? riskFilter.value : 'ALL';
  const query = searchInput ? searchInput.value.toLowerCase().trim() : '';

  const visible = reports.filter((r) => {
    const matchesRisk = selected === 'ALL' ? true : r.riskLevel === selected;
    const matchesSearch =
      !query ||
      r.text.toLowerCase().includes(query) ||
      r.category.toLowerCase().includes(query);
    return matchesRisk && matchesSearch;
  });

  if (visible.length === 0) {
    logList.innerHTML = `<p class="status-msg">No matching inspection records found.</p>`;
    return;
  }

  logList.innerHTML = visible
    .map(
      (item, idx) => `
      <div class="entry ${item.riskLevel}">
        <div class="entry-head">
          <span class="cat">${escapeText(item.category)}</span>
          <span class="pill ${item.riskLevel}">${item.riskLevel} Risk • ${item.score}/100</span>
        </div>
        <div class="meter-wrap">
          <div class="meter-fill ${item.riskLevel}" style="width: ${item.score}%"></div>
        </div>
        <div class="quote">${highlightTriggers(item.text.slice(0, 220))}${item.text.length > 220 ? '...' : ''}</div>
        <ul class="indicators">
          ${item.indicators.map((pt) => `<li>${escapeText(pt)}</li>`).join('')}
        </ul>
        <p class="rec">Action: ${escapeText(item.recommendation)}</p>
        <div class="entry-foot">
          <span>Channel: ${escapeText(item.source)}</span>
          <button class="copy-btn" onclick="copySummary(${idx})">Copy Summary</button>
        </div>
      </div>`
    )
    .join('');
}

function copySummary(index) {
  const item = reports[index];
  if (!item) return;
  const summary = `VeriText Report [${item.riskLevel} Risk - ${item.score}/100]\nCategory: ${item.category}\nChannel: ${item.source}\nIndicators: ${item.indicators.join('; ')}\nAction: ${item.recommendation}`;
  navigator.clipboard.writeText(summary);
  alert('Incident summary copied to clipboard.');
}

if (checkForm) {
  checkForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    runBtn.disabled = true;
    runBtn.textContent = 'Analyzing...';

    const payload = {
      source: document.getElementById('source').value,
      text: document.getElementById('text').value,
    };

    try {
      const res = await fetch(`${API_URL}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await res.json();

      if (!res.ok) throw new Error(result.error || 'Analysis failed');

      outputBox.classList.remove('hidden');
      outputBox.innerHTML = `
        <div class="entry-head">
          <span class="cat">${escapeText(result.category)}</span>
          <span class="pill ${result.riskLevel}">${result.riskLevel} Risk • ${result.score}/100</span>
        </div>
        <div class="meter-wrap">
          <div class="meter-fill ${result.riskLevel}" style="width: ${result.score}%"></div>
        </div>
        <ul class="indicators">
          ${result.indicators.map((pt) => `<li>${escapeText(pt)}</li>`).join('')}
        </ul>
        <p class="rec">Action: ${escapeText(result.recommendation)}</p>
        <div style="margin-top: 14px;">
          <a href="reports.html" class="copy-btn" style="text-decoration:none;">View in Audit Archive →</a>
        </div>
      `;

      reports.unshift(result);
      checkForm.reset();
    } catch (err) {
      alert(err.message);
    } finally {
      runBtn.disabled = false;
      runBtn.textContent = 'Run Threat Analysis';
    }
  });

  document.getElementById('sample-sms').addEventListener('click', () => {
    document.getElementById('source').value = 'SMS';
    document.getElementById('text').value =
      'Mauritius Post: Your parcel delivery failed due to an incomplete address. Update your details within 24h to avoid return: http://mauritiuspost-track-parcel.info';
  });

  document.getElementById('sample-offer').addEventListener('click', () => {
    document.getElementById('source').value = 'WhatsApp / Direct Message';
    document.getElementById('text').value =
      'Good day, our recruitment team shortlisted your number for a remote order-processing role paying Rs 4,500 daily. Contact our coordinator on Telegram @recruiter_desk88 to start.';
  });

  document.getElementById('sample-clean').addEventListener('click', () => {
    document.getElementById('source').value = 'Email';
    document.getElementById('text').value =
      'Your monthly statement for account ending in 4019 is now available. Log in directly through the official mobile app to view your PDF statement.';
  });
}

function escapeText(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

if (riskFilter) riskFilter.addEventListener('change', renderLogs);
if (searchInput) searchInput.addEventListener('input', renderLogs);
fetchReports();