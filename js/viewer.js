document.addEventListener('gallery:ready', () => {
  const overlay = document.querySelector('.image-overlay');
  const img = overlay ? overlay.querySelector('.image-overlay-img') : null;
  const video = overlay ? overlay.querySelector('.image-overlay-video') : null;
  const exifEl = overlay ? overlay.querySelector('.image-overlay-exif') : null;
  const backdrop = overlay ? overlay.querySelector('.image-overlay-backdrop') : null;
  const thumbs = Array.from(document.querySelectorAll('.gallery-thumb'));
  if (!overlay || !img || !video || !exifEl || thumbs.length === 0) return;

  let token = 0;

  // Simple image zoom/pan state (image mode only).
  let scale = 1;
  let tx = 0;
  let ty = 0;
  const MIN_SCALE = 1;
  const ABS_MAX_SCALE = 6;
  let maxScaleForImage = ABS_MAX_SCALE;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const applyTransform = () => {
    img.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    if (scale > 1) img.classList.add('is-zoomed');
    else img.classList.remove('is-zoomed');
  };

  const resetTransform = () => {
    scale = 1;
    tx = 0;
    ty = 0;
    maxScaleForImage = ABS_MAX_SCALE;
    applyTransform();
  };

  const updateMaxScaleForCurrentImage = () => {
    // Prevent zooming past the image's native pixel size (avoids "blocky" zoom).
    // We still keep a hard ceiling (ABS_MAX_SCALE) for huge images.
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      maxScaleForImage = ABS_MAX_SCALE;
      return;
    }
    const rect = img.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      maxScaleForImage = ABS_MAX_SCALE;
      return;
    }
    const maxX = img.naturalWidth / rect.width;
    const maxY = img.naturalHeight / rect.height;
    const nativeMax = Math.max(1, Math.min(maxX, maxY));
    maxScaleForImage = Math.max(1, Math.min(ABS_MAX_SCALE, nativeMax));
  };

  const zoomAt = (clientX, clientY, nextScale) => {
    const rect = img.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      scale = nextScale;
      applyTransform();
      return;
    }

    // Keep the point under the cursor stable while scaling.
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const dx = px - rect.width / 2;
    const dy = py - rect.height / 2;
    const ratio = nextScale / scale;
    tx = tx - dx * (ratio - 1);
    ty = ty - dy * (ratio - 1);
    scale = nextScale;
    applyTransform();
  };

  const extractYouTubeId = (raw) => {
    if (!raw) return null;
    const s = String(raw).trim();
    if (!s) return null;
    try {
      const url = new URL(s, window.location.origin);
      const host = (url.hostname || '').replace(/^www\./, '').toLowerCase();
      if (host === 'youtu.be') {
        const id = url.pathname.replace(/^\//, '').split('/')[0];
        return id || null;
      }
      if (host.endsWith('youtube.com')) {
        // https://www.youtube.com/watch?v=ID
        const v = url.searchParams.get('v');
        if (v) return v;
        // https://www.youtube.com/embed/ID
        const parts = url.pathname.split('/').filter(Boolean);
        const idxEmbed = parts.indexOf('embed');
        if (idxEmbed !== -1 && parts[idxEmbed + 1]) return parts[idxEmbed + 1];
        // https://www.youtube.com/shorts/ID
        const idxShorts = parts.indexOf('shorts');
        if (idxShorts !== -1 && parts[idxShorts + 1]) return parts[idxShorts + 1];
      }
    } catch (e) {
      // If it's not a URL, treat it as an ID.
      return s;
    }
    return null;
  };

  const formatExposure = (exposure) => {
    if (!exposure) return null;
    if (exposure >= 1) return `${exposure}s`;
    const denom = Math.round(1 / exposure);
    return `1/${denom}`;
  };

  const formatExif = (data) => {
    if (!data) return null;
    const parts = [];
    const model = [data.Make, data.Model].filter(Boolean).join(' ').trim();
    if (model) parts.push(model);
    const lens = [data.LensMake, data.LensModel].filter(Boolean).join(' ').trim()
      || (data.LensModel || data.Lens);
    if (lens) parts.push(lens);
    if (data.FocalLength) parts.push(`${Math.round(data.FocalLength)}mm`);
    if (data.FNumber) parts.push(`f/${Number(data.FNumber).toFixed(1)}`);
    const exposure = formatExposure(data.ExposureTime);
    if (exposure) parts.push(exposure);
    if (data.ISO) parts.push(`ISO ${data.ISO}`);
    return parts.length ? parts.join(' · ') : null;
  };

  const setExifText = (text) => {
    exifEl.textContent = text || 'No EXIF info';
  };

  const open = async (src, title) => {
    overlay.classList.remove('video-mode');
    video.src = '';
    video.style.display = 'none';
    img.style.display = '';
    resetTransform();

    img.src = src;
    img.alt = title || '';
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');

    const current = ++token;
    setExifText('Loading EXIF...');

    // When the image is loaded, compute max zoom based on native pixels.
    img.onload = () => {
      updateMaxScaleForCurrentImage();
      // If current scale is above the new max (e.g. very small image), clamp it.
      if (scale > maxScaleForImage) {
        scale = maxScaleForImage;
        applyTransform();
      }
    };

    try {
      const response = await fetch(src, { mode: 'cors' });
      if (!response.ok) throw new Error('fetch failed');
      const blob = await response.blob();
      const data = await exifr.parse(blob);
      if (current !== token) return;
      const formatted = formatExif(data);
      setExifText(formatted || 'No EXIF info');
    } catch (err) {
      if (current !== token) return;
      setExifText('No EXIF info');
    }
  };

  const openVideo = (raw, title) => {
    const id = extractYouTubeId(raw);
    if (!id) return;

    token += 1; // cancel any in-flight EXIF fetch

    overlay.classList.add('video-mode');
    img.src = '';
    img.alt = '';
    img.style.display = 'none';
    resetTransform();
    exifEl.textContent = '';

    // Click-to-play: no autoplay param.
    const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`;
    video.src = src;
    // CSS defaults this iframe to display:none; force it visible when in video mode.
    video.style.display = 'block';

    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
  };

  const close = () => {
    overlay.classList.remove('open');
    overlay.classList.remove('video-mode');
    overlay.setAttribute('aria-hidden', 'true');
    img.src = '';
    img.alt = '';
    img.style.display = '';
    video.src = '';
    video.style.display = 'none';
    resetTransform();
    exifEl.textContent = '';
    document.body.classList.remove('no-scroll');
  };

  thumbs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const title = btn.getAttribute('data-title');
      const videoSrc = btn.getAttribute('data-video');
      if (videoSrc) {
        // Some YouTube videos (private/limited) won't play in iframes; open in a new tab instead.
        window.open(videoSrc, '_blank', 'noopener,noreferrer');
        return;
      }
      const src = btn.getAttribute('data-full');
      if (!src) return;
      open(src, title);
    });
    btn.addEventListener('contextmenu', (event) => {
      event.preventDefault();
    });
  });

  overlay.addEventListener('click', (e) => {
    // Don't close when interacting with the image (needed for zoom/pan).
    if (e.target === backdrop || e.target === overlay) close();
  });

  overlay.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  img.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  // Wheel zoom (desktop / trackpad). Image mode only.
  overlay.addEventListener('wheel', (e) => {
    if (!overlay.classList.contains('open')) return;
    if (overlay.classList.contains('video-mode')) return;
    if (!img.src) return;
    e.preventDefault();

    const delta = e.deltaY;
    const step = delta > 0 ? 0.9 : 1.1;
    const next = clamp(scale * step, MIN_SCALE, maxScaleForImage);
    if (next === scale) return;
    zoomAt(e.clientX, e.clientY, next);
  }, { passive: false });

  // Double click/tap toggles zoom.
  img.addEventListener('dblclick', (e) => {
    if (overlay.classList.contains('video-mode')) return;
    e.preventDefault();
    const target = Math.min(2, maxScaleForImage);
    const next = scale === 1 ? target : 1;
    if (next === 1) resetTransform();
    else zoomAt(e.clientX, e.clientY, next);
  });

  // Pointer-based pan + pinch zoom (touch + mouse).
  const pointers = new Map();
  let panStart = null;
  let pinchStart = null;

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  img.addEventListener('pointerdown', (e) => {
    if (overlay.classList.contains('video-mode')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    img.setPointerCapture?.(e.pointerId);

    if (pointers.size === 1) {
      panStart = { x: e.clientX, y: e.clientY, tx, ty };
      pinchStart = null;
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const a = pts[0], b = pts[1];
      pinchStart = { d: dist(a, b), s: scale, m: mid(a, b), tx, ty };
      panStart = null;
    }
  });

  img.addEventListener('pointermove', (e) => {
    if (overlay.classList.contains('video-mode')) return;
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2 && pinchStart) {
      const pts = Array.from(pointers.values());
      const a = pts[0], b = pts[1];
      const d = dist(a, b);
      const m = mid(a, b);
      const next = clamp(pinchStart.s * (d / pinchStart.d), MIN_SCALE, maxScaleForImage);
      // Apply pan relative to pinch midpoint drift.
      tx = pinchStart.tx + (m.x - pinchStart.m.x);
      ty = pinchStart.ty + (m.y - pinchStart.m.y);
      zoomAt(m.x, m.y, next);
      return;
    }

    if (pointers.size === 1 && panStart && scale > 1) {
      tx = panStart.tx + (e.clientX - panStart.x);
      ty = panStart.ty + (e.clientY - panStart.y);
      applyTransform();
    }
  });

  const endPointer = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (pointers.size === 0) panStart = null;
  };

  img.addEventListener('pointerup', endPointer);
  img.addEventListener('pointercancel', endPointer);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
}, {once:true});
