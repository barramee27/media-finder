// Media Finder - Content Script
// Scans the page for all media elements and returns URLs + metadata

const MEDIA_EXTENSIONS = /\.(jpg|jpeg|png|gif|webp|svg|bmp|ico|mp4|webm|ogg|mp3|wav|m4a|aac|flac)(\?.*)?$/i;

function getAbsoluteUrl(el, attr) {
  const url = el.getAttribute(attr);
  if (!url) return null;
  try {
    return new URL(url, document.baseURI || window.location.href).href;
  } catch {
    return null;
  }
}

function extractFromStyle(el) {
  const style = el.style?.backgroundImage || window.getComputedStyle(el).backgroundImage;
  if (!style || !style.includes('url(')) return [];
  const match = style.match(/url\(["']?([^"')]+)["']?\)/g);
  if (!match) return [];
  const urls = [];
  for (const m of match) {
    const u = m.replace(/url\(["']?|["']?\)/g, '').trim();
    try {
      urls.push(new URL(u, document.baseURI || window.location.href).href);
    } catch {}
  }
  return urls;
}

function collectMedia() {
  const seen = new Set();
  const items = [];

  function add(url, type, tagName, extra = {}) {
    if (!url || seen.has(url)) return;
    const u = url.split('?')[0];
    if (u.startsWith('data:')) {
      seen.add(url);
      items.push({ url, type, tagName, ...extra });
      return;
    }
    if (u.startsWith('blob:')) {
      seen.add(url);
      items.push({ url, type, tagName, ...extra });
      return;
    }
    seen.add(url);
    items.push({ url, type, tagName, ...extra });
  }

  // img
  document.querySelectorAll('img[src]').forEach(el => {
    const url = getAbsoluteUrl(el, 'src');
    if (url) add(url, 'image', 'img', { width: el.naturalWidth || el.width, height: el.naturalHeight || el.height, alt: el.alt || '' });
  });

  // video
  document.querySelectorAll('video').forEach(el => {
    const url = getAbsoluteUrl(el, 'src');
    if (url) add(url, 'video', 'video', { width: el.videoWidth || el.width, height: el.videoHeight || el.height });
    el.querySelectorAll('source[src]').forEach(s => {
      const u = getAbsoluteUrl(s, 'src');
      if (u) add(u, 'video', 'source');
    });
  });

  // audio
  document.querySelectorAll('audio').forEach(el => {
    const url = getAbsoluteUrl(el, 'src');
    if (url) add(url, 'audio', 'audio');
    el.querySelectorAll('source[src]').forEach(s => {
      const u = getAbsoluteUrl(s, 'src');
      if (u) add(u, 'audio', 'source');
    });
  });

  // background images
  document.querySelectorAll('[style*="background"], [style*="background-image"]').forEach(el => {
    extractFromStyle(el).forEach(url => add(url, 'image', 'background'));
  });
  document.querySelectorAll('*').forEach(el => {
    const bg = window.getComputedStyle(el).backgroundImage;
    if (bg && bg.includes('url(')) {
      const m = bg.match(/url\(["']?([^"')]+)["']?\)/g);
      if (m) m.forEach(match => {
        const u = match.replace(/url\(["']?|["']?\)/g, '').trim();
        try {
          const full = new URL(u, document.baseURI || window.location.href).href;
          add(full, 'image', 'background');
        } catch {}
      });
    }
  });

  // links to media
  document.querySelectorAll('a[href]').forEach(el => {
    const url = getAbsoluteUrl(el, 'href');
    if (url && MEDIA_EXTENSIONS.test(url)) add(url, 'link', 'a');
  });

  const unique = [];
  const seenUrls = new Set();
  const MAX_ITEMS = 300;
  let hitLimit = false;
  for (const item of items) {
    if (unique.length >= MAX_ITEMS) {
      hitLimit = true;
      break;
    }
    const key = item.url.split('#')[0];
    if (seenUrls.has(key)) continue;
    seenUrls.add(key);
    unique.push(item);
  }

  return { media: unique, hitLimit };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'scan') {
    try {
      const { media, hitLimit } = collectMedia();
      sendResponse({ ok: true, media, count: media.length, hitLimit });
    } catch (err) {
      sendResponse({ ok: false, error: err.message });
    }
    return true;
  }
  if (msg.action === 'fetch-blob') {
    fetch(msg.url)
      .then(r => r.blob())
      .then(blob => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result;
          const comma = dataUrl.indexOf(',');
          sendResponse({ ok: true, base64: comma >= 0 ? dataUrl.slice(comma + 1) : '', type: blob.type });
        };
        reader.readAsDataURL(blob);
      })
      .catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }
});
