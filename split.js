/* /split — cut one photo into equal Instagram carousel slides, entirely in the browser (nothing is uploaded).
   The crop is the largest box of the carousel's shape (N slides side by side) inside the photo, divided by the zoom;
   the user moves it by dragging. Each slide is drawn from the photo itself at 1080 px wide, so neighbouring slides
   meet on the same source line and the seam is exact. */
(function () {
  'use strict';
  var tool = document.getElementById('splitter');
  if (!tool || !document.createElement('canvas').getContext) return;

  var RATIOS = { '4x5': [1080, 1350], '3x4': [1080, 1440], '1x1': [1080, 1080], '191x1': [1080, 566] };
  var SOFT = 1.5;           // warn when a slide is enlarged more than this
  var QUALITY = 0.92;

  var input = document.getElementById('split-file');
  var drop = document.getElementById('split-drop');
  var canvas = document.getElementById('split-preview');
  var ctx = canvas.getContext('2d');
  var nums = document.getElementById('split-nums');
  var zoom = document.getElementById('split-zoom');
  var srcTag = document.getElementById('split-src');
  var warn = document.getElementById('split-warn');
  var err = document.getElementById('split-error');
  var status = document.getElementById('split-status');
  var sizeNote = document.getElementById('split-size');
  var list = document.getElementById('split-slides');
  var saveBtn = document.getElementById('split-save');
  var zipBtn = document.getElementById('split-zip');

  // cx, cy: the centre of the crop as a fraction of the photo
  var s = { img: null, url: '', demo: true, name: 'colette-example', n: 3, ratio: '4x5', zoom: 1, cx: 0.5, cy: 0.5 };
  var out = { files: [], urls: [] };
  var gen = 0, timer = 0, raf = 0, drag = null;

  // "Save to Photos" = the share sheet with files; offered on touch devices that can share files (iPhone, Android)
  var canShareFiles = false;
  try {
    canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [new File([new Uint8Array(1)], 'x.jpg', { type: 'image/jpeg' })] }));
  } catch (e) { canShareFiles = false; }
  if (canShareFiles && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) saveBtn.hidden = false;

  function geom() {
    var W = s.img.naturalWidth, H = s.img.naturalHeight, r = RATIOS[s.ratio];
    var A = s.n * r[0] / r[1];
    var w, h;
    if (W / H > A) { h = H; w = H * A; } else { w = W; h = W / A; }
    w /= s.zoom; h /= s.zoom;
    var x = Math.min(Math.max(s.cx * W - w / 2, 0), W - w);
    var y = Math.min(Math.max(s.cy * H - h / 2, 0), H - h);
    s.cx = (x + w / 2) / W; s.cy = (y + h / 2) / H;
    return { x: x, y: y, w: w, h: h, A: A, W: W, H: H, r: r };
  }

  function draw() {
    if (!s.img) return;
    var g = geom();
    var cssW = canvas.parentNode.clientWidth;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cssH = cssW / g.A;
    canvas.style.height = cssH + 'px';
    var cw = Math.round(cssW * dpr), ch = Math.round(cssH * dpr);
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(s.img, g.x, g.y, g.w, g.h, 0, 0, cw, ch);
    // cut lines: a soft dark band under ivory dashes, readable on light and dark photos
    for (var i = 1; i < s.n; i++) {
      var x = Math.round(cw * i / s.n);
      ctx.fillStyle = 'rgba(11, 11, 12, .35)';
      ctx.fillRect(x - dpr, 0, 2 * dpr, ch);
      ctx.fillStyle = '#F4EADD';
      for (var y = 0; y < ch; y += 11 * dpr) ctx.fillRect(x - dpr / 2, y, dpr, 6 * dpr);
    }
    canvas.setAttribute('aria-label', 'Preview: the photo cut into ' + s.n + ' slides');
  }
  function redraw() { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }

  function setNums() {
    nums.textContent = '';
    for (var i = 1; i <= s.n; i++) {
      var li = document.createElement('li');
      li.textContent = String(i);
      nums.appendChild(li);
    }
  }

  function fileName(i) { return s.name + '-' + (i + 1) + '.jpg'; }
  function baseName(name) {
    var b = String(name || '').replace(/\.[^.]*$/, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return (b || 'carousel') + '-slide';
  }

  function showError(text) { err.textContent = text; err.hidden = false; }
  function hideError() { err.hidden = true; err.textContent = ''; }

  function slide(g, i, sw, r) {
    return new Promise(function (resolve) {
      var c = document.createElement('canvas');
      c.width = r[0]; c.height = r[1];
      var x = c.getContext('2d');
      x.imageSmoothingEnabled = true;
      x.imageSmoothingQuality = 'high';
      x.drawImage(s.img, g.x + i * sw, g.y, sw, g.h, 0, 0, r[0], r[1]);
      c.toBlob(resolve, 'image/jpeg', QUALITY);
    });
  }

  function schedule(delay) { clearTimeout(timer); timer = setTimeout(render, delay == null ? 150 : delay); }

  function render() {
    if (!s.img) return;
    var my = ++gen, g = geom(), sw = g.w / s.n, r = g.r;
    status.textContent = s.n + ' slides · ' + r[0] + ' × ' + r[1];
    sizeNote.textContent = 'Each slide: ' + r[0] + ' × ' + r[1] + ' px';
    if (!s.demo && r[0] / sw > SOFT) {
      warn.textContent = 'Each slide gets ' + Math.round(sw) + ' px of your photo’s width and is saved at ' + r[0] +
        ' px, so it may look soft. Fewer slides, less zoom or a larger photo will be sharper.';
      warn.hidden = false;
    } else {
      warn.hidden = true;
    }
    zipBtn.disabled = true; saveBtn.disabled = true;
    var jobs = [];
    for (var i = 0; i < s.n; i++) jobs.push(slide(g, i, sw, r));
    Promise.all(jobs).then(function (blobs) {
      if (my !== gen) return;
      if (blobs.some(function (b) { return !b; })) throw new Error('toBlob returned nothing');
      out.urls.forEach(function (u) { URL.revokeObjectURL(u); });
      out.files = blobs.map(function (b, k) { return new File([b], fileName(k), { type: 'image/jpeg' }); });
      out.urls = out.files.map(function (f) { return URL.createObjectURL(f); });
      list.textContent = '';
      list.style.setProperty('--cols', s.n > 4 ? 5 : 4);
      out.files.forEach(function (f, k) {
        var li = document.createElement('li');
        var img = new Image();
        img.width = r[0]; img.height = r[1];
        img.alt = 'Slide ' + (k + 1) + ' of ' + s.n;
        img.src = out.urls[k];
        var a = document.createElement('a');
        a.className = 'slides__dl'; a.href = out.urls[k]; a.download = f.name;
        a.textContent = 'Slide ' + (k + 1);
        li.appendChild(img); li.appendChild(a); list.appendChild(li);
      });
      zipBtn.disabled = false; saveBtn.disabled = false;
    }).catch(function () {
      if (my === gen) showError('Couldn’t make the slides: the photo may be too large for this browser. Try a smaller one.');
    });
  }

  function load(file) {
    hideError();
    if (!file) return;
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      if (!img.naturalWidth) { img.onerror(); return; }
      if (s.url) URL.revokeObjectURL(s.url);
      s.img = img; s.url = url; s.demo = false; s.name = baseName(file.name);
      s.zoom = 1; zoom.value = '1'; s.cx = 0.5; s.cy = 0.5;
      srcTag.textContent = 'Your photo · ' + img.naturalWidth + ' × ' + img.naturalHeight;
      draw(); render();
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      showError('This browser can’t open that file. Try a JPG or PNG; on iPhone, pick the photo from your library.');
    };
    img.src = url;
  }

  /* ---------- zip: "stored" entries (JPEGs don't compress further), no library ---------- */
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(entries) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0, d = new Date();
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    entries.forEach(function (e) {
      var name = enc.encode(e.name), crc = crc32(e.data), size = e.data.length;
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0, true); h.setUint16(8, 0, true);
      h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true);
      h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, e.data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0, true);
      c.setUint16(10, 0, true); c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true);
      c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true);
      c.setUint16(30, 0, true); c.setUint16(32, 0, true); c.setUint16(34, 0, true); c.setUint16(36, 0, true);
      c.setUint32(38, 0, true); c.setUint32(42, offset, true);
      central.push(c.buffer, name);
      offset += 30 + name.length + size;
    });
    var cdSize = central.reduce(function (sum, p) { return sum + p.byteLength; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
  }

  /* ---------- events ---------- */
  input.addEventListener('change', function () { load(input.files && input.files[0]); input.value = ''; });

  ['dragenter', 'dragover'].forEach(function (type) {
    tool.addEventListener(type, function (e) { e.preventDefault(); tool.classList.add('is-over'); });
  });
  ['dragleave', 'drop'].forEach(function (type) {
    tool.addEventListener(type, function (e) {
      if (type === 'dragleave' && tool.contains(e.relatedTarget)) return;
      tool.classList.remove('is-over');
    });
  });
  tool.addEventListener('drop', function (e) {
    e.preventDefault();
    load(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
  });

  tool.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'n') { s.n = +t.value; setNums(); draw(); schedule(0); }
    else if (t.name === 'ratio') { s.ratio = t.value; draw(); schedule(0); }
  });
  zoom.addEventListener('input', function () { s.zoom = +zoom.value || 1; redraw(); schedule(250); });

  canvas.addEventListener('pointerdown', function (e) {
    if (!s.img) return;
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-drag');
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var g = geom(), k = g.w / canvas.clientWidth;
    s.cx -= (e.clientX - drag.x) * k / g.W;
    s.cy -= (e.clientY - drag.y) * k / g.H;
    drag.x = e.clientX; drag.y = e.clientY;
    redraw();
  });
  function endDrag() {
    if (!drag) return;
    drag = null;
    canvas.classList.remove('is-drag');
    schedule();
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('keydown', function (e) {
    var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d || !s.img) return;
    e.preventDefault();
    var g = geom(), step = e.shiftKey ? 0.1 : 0.02;
    s.cx += d[0] * step * g.w / g.W;
    s.cy += d[1] * step * g.h / g.H;
    redraw(); schedule(250);
  });

  saveBtn.addEventListener('click', function () {
    if (!out.files.length) return;
    navigator.share({ files: out.files }).catch(function () {});
  });
  zipBtn.addEventListener('click', function () {
    if (!out.files.length) return;
    zipBtn.disabled = true;
    Promise.all(out.files.map(function (f) { return f.arrayBuffer(); })).then(function (bufs) {
      var blob = zip(bufs.map(function (b, i) { return { name: out.files[i].name, data: new Uint8Array(b) }; }));
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = s.name.replace(/-slide$/, '') + '-carousel.zip';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    }).catch(function () {
      showError('Couldn’t pack the zip. Save the slides one by one instead.');
    }).then(function () { zipBtn.disabled = false; });
  });

  window.addEventListener('resize', redraw);

  /* ---------- start with the example photo ---------- */
  setNums();
  var demo = new Image();
  demo.onload = function () {
    if (!s.demo || s.img) return;
    s.img = demo;
    draw(); render();
  };
  demo.src = canvas.getAttribute('data-demo');
})();
