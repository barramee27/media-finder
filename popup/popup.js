// Media Finder - Popup logic

let mediaList = [];
let currentFilter = 'all';

const scanBtn = document.getElementById('scan-btn');
const rescanBtn = document.getElementById('rescan-btn');
const statusEl = document.getElementById('status');
const resultsSection = document.getElementById('results-section');
const resultsList = document.getElementById('results-list');
const countEl = document.getElementById('count');
const selectAll = document.getElementById('select-all');
const emptyState = document.getElementById('empty-state');

const copyUrlsBtn = document.getElementById('copy-urls');
const exportTxtBtn = document.getElementById('export-txt');
const exportJsonBtn = document.getElementById('export-json');
const exportCsvBtn = document.getElementById('export-csv');
const exportZipBtn = document.getElementById('export-zip');

function setStatus(msg, type = '') {
  statusEl.textContent = msg;
  statusEl.className = 'status' + (type ? ' ' + type : '');
}

function showLoading(show) {
  scanBtn.classList.toggle('loading', show);
  scanBtn.disabled = show;
}

function filteredList() {
  if (currentFilter === 'all') return mediaList;
  return mediaList.filter(m => m.type === currentFilter);
}

function renderResults() {
  const list = filteredList();
  countEl.textContent = `${list.length} item${list.length !== 1 ? 's' : ''}`;

  resultsList.innerHTML = list.map((item, idx) => {
    const thumb = item.type === 'image' && (item.url.startsWith('data:') || (!item.url.startsWith('blob:') && item.url.match(/^https?:\/\//)))
      ? `<img class="media-thumb" src="${escapeHtml(item.url)}" alt="" loading="lazy">`
      : `<div class="media-thumb fail">${item.type === 'video' ? '▶' : item.type === 'audio' ? '♪' : '?'}</div>`;
    const meta = [item.tagName];
    if (item.width && item.height) meta.push(`${item.width}×${item.height}`);
    return `
      <div class="media-item" data-index="${idx}" data-type="${item.type}">
        <input type="checkbox" class="media-check" data-url="${escapeHtml(item.url)}" checked>
        ${thumb}
        <div class="media-info">
          <div class="media-url" title="${escapeHtml(item.url)}">${truncate(escapeHtml(item.url), 60)}</div>
          <div class="media-meta">${escapeHtml(meta.join(' · '))}</div>
        </div>
        <span class="badge badge-${item.type}">${item.type}</span>
      </div>
    `;
  }).join('');

  resultsList.querySelectorAll('.media-url').forEach(el => {
    el.addEventListener('click', () => {
      const item = list[parseInt(el.closest('.media-item').dataset.index)];
      if (item) navigator.clipboard.writeText(item.url).then(() => setStatus('URL copied', 'success'));
    });
  });
  resultsList.querySelectorAll('.media-thumb img').forEach(img => {
    img.addEventListener('error', () => {
      img.classList.add('fail');
      img.alt = '?';
    });
  });
}

function escapeHtml(s) {
  if (!s) return '';
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function truncate(s, len) {
  if (s.length <= len) return s;
  return s.slice(0, len - 3) + '...';
}

async function scan() {
  showLoading(true);
  setStatus('Scanning...');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      setStatus('No active tab', 'error');
      return;
    }
    const res = await chrome.tabs.sendMessage(tab.id, { action: 'scan' });
    if (res?.ok) {
      mediaList = res.media;
      resultsSection.classList.remove('hidden');
      emptyState.classList.add('hidden');
      rescanBtn.classList.remove('hidden');
      const capped = res.hitLimit ? ` (showing first ${mediaList.length})` : '';
      setStatus(`Found ${res.count} media item${res.count !== 1 ? 's' : ''}${capped}`, 'success');
      renderResults();
    } else {
      setStatus(res?.error || 'Scan failed', 'error');
    }
  } catch (err) {
    setStatus('Cannot scan this page. Try a normal webpage.', 'error');
  } finally {
    showLoading(false);
  }
}

function getSelected() {
  const list = filteredList();
  const checked = new Set(
    Array.from(resultsList.querySelectorAll('.media-check:checked')).map(c => c.dataset.url)
  );
  return list.filter(m => checked.has(m.url));
}

function copyUrls() {
  const sel = getSelected();
  if (!sel.length) {
    setStatus('Select at least one item', 'error');
    return;
  }
  const text = sel.map(m => m.url).join('\n');
  navigator.clipboard.writeText(text).then(() => setStatus(`Copied ${sel.length} URL(s)`, 'success'));
}

const MAX_EXPORT_ITEMS = 500;
const MAX_ZIP_ITEMS = 50;

async function exportViaBackground(content, filename, mimeType) {
  const res = await chrome.runtime.sendMessage({ action: 'export-file', content, filename, mimeType });
  if (!res?.ok) throw new Error(res?.error || 'Export failed');
}

function exportTxt() {
  const sel = getSelected();
  if (!sel.length) {
    setStatus('Select at least one item', 'error');
    return;
  }
  if (sel.length > MAX_EXPORT_ITEMS) {
    setStatus(`Too many items (max ${MAX_EXPORT_ITEMS}). Select fewer.`, 'error');
    return;
  }
  const text = sel.map(m => m.url).join('\n');
  exportViaBackground(text, 'media-finder-urls.txt', 'text/plain')
    .then(() => setStatus(`Exported ${sel.length} URL(s) as TXT`, 'success'))
    .catch(e => setStatus(e.message || 'Export failed', 'error'));
}

function exportJson() {
  const sel = getSelected();
  if (!sel.length) {
    setStatus('Select at least one item', 'error');
    return;
  }
  if (sel.length > MAX_EXPORT_ITEMS) {
    setStatus(`Too many items (max ${MAX_EXPORT_ITEMS}). Select fewer.`, 'error');
    return;
  }
  const json = JSON.stringify(sel, null, 2);
  exportViaBackground(json, 'media-finder-export.json', 'application/json')
    .then(() => setStatus(`Exported ${sel.length} item(s) as JSON`, 'success'))
    .catch(e => setStatus(e.message || 'Export failed', 'error'));
}

function exportCsv() {
  const sel = getSelected();
  if (!sel.length) {
    setStatus('Select at least one item', 'error');
    return;
  }
  if (sel.length > MAX_EXPORT_ITEMS) {
    setStatus(`Too many items (max ${MAX_EXPORT_ITEMS}). Select fewer.`, 'error');
    return;
  }
  const header = 'url,type,tagName,width,height,alt\n';
  const rows = sel.map(m => {
    const url = '"' + (m.url || '').replace(/"/g, '""') + '"';
    const type = '"' + (m.type || '') + '"';
    const tag = '"' + (m.tagName || '') + '"';
    const w = m.width || '';
    const h = m.height || '';
    const alt = '"' + (m.alt || '').replace(/"/g, '""') + '"';
    return [url, type, tag, w, h, alt].join(',');
  }).join('\n');
  exportViaBackground(header + rows, 'media-finder-export.csv', 'text/csv')
    .then(() => setStatus(`Exported ${sel.length} item(s) as CSV`, 'success'))
    .catch(e => setStatus(e.message || 'Export failed', 'error'));
}

async function exportZip() {
  const sel = getSelected();
  if (!sel.length) {
    setStatus('Select at least one item', 'error');
    return;
  }
  if (sel.length > MAX_ZIP_ITEMS) {
    setStatus(`ZIP limited to ${MAX_ZIP_ITEMS} items. Select fewer.`, 'error');
    return;
  }
  setStatus('Creating ZIP...');
  exportZipBtn.disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const res = await chrome.runtime.sendMessage({
      action: 'export-zip',
      items: sel.map(m => ({ url: m.url, type: m.type })),
      tabId: tab?.id
    });
    if (res?.ok) {
      setStatus(res.message || `ZIP downloaded (${res.downloaded} files)`, 'success');
    } else {
      setStatus(res?.error || 'ZIP export failed', 'error');
    }
  } catch (err) {
    setStatus('ZIP export failed: ' + (err.message || 'unknown'), 'error');
  } finally {
    exportZipBtn.disabled = false;
  }
}

scanBtn.addEventListener('click', scan);
rescanBtn.addEventListener('click', scan);

selectAll.addEventListener('change', () => {
  resultsList.querySelectorAll('.media-check').forEach(c => { c.checked = selectAll.checked; });
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => {
      b.classList.remove('active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    currentFilter = btn.dataset.filter;
    renderResults();
  });
});

copyUrlsBtn.addEventListener('click', copyUrls);
exportTxtBtn.addEventListener('click', exportTxt);
exportJsonBtn.addEventListener('click', exportJson);
exportCsvBtn.addEventListener('click', exportCsv);
exportZipBtn.addEventListener('click', exportZip);
