/* ============================================================================
   SHARED: browser storage helpers and the logo pipeline, used by the
   converter and the spec builder. Each page defines showLogo() to redraw.
   ========================================================================= */

let logo = null;                                    // { jpeg, w, h, url }
/* ---------- small storage helpers (storage may be blocked) --------------- */
function store(k, v) { try { v === '' || v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } }
function recall(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

/* ---------- logo ----------------------------------------------------------- */
/* Any image -> JPEG on white (PDFs embed JPEG natively), white margin trimmed, max 1200 px wide. */
function loadLogo(src, remember) {
  const img = new Image();
  img.onload = () => {
    const full = document.createElement('canvas');
    full.width = img.naturalWidth; full.height = img.naturalHeight;
    const fg = full.getContext('2d');
    fg.fillStyle = '#fff'; fg.fillRect(0, 0, full.width, full.height);
    fg.drawImage(img, 0, 0);
    const px = fg.getImageData(0, 0, full.width, full.height).data;
    let x0 = full.width, y0 = full.height, x1 = -1, y1 = -1;
    for (let y = 0; y < full.height; y++) for (let x = 0; x < full.width; x++) {
      const i = (y * full.width + x) * 4;
      if (px[i] + px[i + 1] + px[i + 2] < 720) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = full.width - 1; y1 = full.height - 1; }
    const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
    x1 = Math.min(full.width - 1, x1 + pad); y1 = Math.min(full.height - 1, y1 + pad);
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1, s = Math.min(1, 1200 / cw);
    const w = Math.max(1, Math.round(cw * s)), h = Math.max(1, Math.round(ch * s));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.drawImage(full, x0, y0, cw, ch, 0, 0, w, h);
    const url = c.toDataURL('image/jpeg', 0.92);
    logo = { jpeg: atob(url.split(',')[1]), w, h, url };
    if (remember) store('cqc.logo', JSON.stringify({ url, w, h }));
    showLogo();
    if (typeof src !== 'string') URL.revokeObjectURL(img.src);
  };
  img.onerror = () => alert('That file could not be read as an image.');
  img.src = typeof src === 'string' ? src : URL.createObjectURL(src);
}

/** Logo from storage, the built-in default, or none ('none' = user chose none). */
function restoreLogo() {
  const saved = recall('cqc.logo');
  if (saved === 'none') return;
  try {
    const o = JSON.parse(saved || 'null');
    if (o && o.url) { logo = { jpeg: atob(o.url.split(',')[1]), w: o.w, h: o.h, url: o.url }; return; }
  } catch (e) { }
  if (typeof DEFAULT_LOGO !== 'undefined' && DEFAULT_LOGO) loadLogo(DEFAULT_LOGO, false);
}
