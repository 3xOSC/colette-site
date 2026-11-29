(function () {
  'use strict';
  document.documentElement.classList.add('js');

  /* ---------- mobile menu: a modal dialog ---------- */
  var toggle = document.querySelector('.menu-toggle');
  var menu = document.getElementById('mobile-menu');
  var closeBtn = menu ? menu.querySelector('.mobile-menu__close') : null;
  var background = [document.querySelector('.skip'), document.querySelector('.site-header'),
    document.getElementById('main'), document.querySelector('.footer')];

  function setInert(on) {
    background.forEach(function (el) {
      if (!el) return;
      if (on) { el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true'); }
      else { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); }
    });
  }
  function focusables() {
    return [].slice.call(menu.querySelectorAll('a[href], button:not([disabled])'))
      .filter(function (el) { return el.getClientRects().length > 0; });
  }
  function openMenu() {
    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-open');
    setInert(true);
    closeBtn.focus();
  }
  function closeMenu(returnFocus) {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
    setInert(false);
    if (returnFocus) toggle.focus();
  }
  // after an in-page jump, put focus on the section heading (not on <body>)
  function focusSection(id) {
    var target = document.getElementById(id);
    if (!target) return;
    var h = target.querySelector('h1, h2') || target;
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: true });
  }

  if (toggle && menu && closeBtn) {
    toggle.addEventListener('click', function () { menu.hidden ? openMenu() : closeMenu(true); });
    closeBtn.addEventListener('click', function () { closeMenu(true); });
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        var href = a.getAttribute('href');
        closeMenu(false);
        if (href && href.charAt(0) === '#') {
          setTimeout(function () { focusSection(href.slice(1)); }, 0);
        }
      });
    });
    menu.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(true); return; }
      if (e.key !== 'Tab') return;
      var f = focusables();
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !menu.contains(document.activeElement))) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !menu.contains(document.activeElement))) {
        e.preventDefault(); first.focus();
      }
    });
    var wide = window.matchMedia('(min-width: 1024px)');
    var onWide = function (e) { if (e.matches && !menu.hidden) closeMenu(false); };
    if (wide.addEventListener) wide.addEventListener('change', onWide);
  }

  /* ---------- horizontal strips: keyboard stop only when they really scroll ---------- */
  var scrollers = [].slice.call(document.querySelectorAll('[data-scroller]'));
  function updateScrollers() {
    scrollers.forEach(function (el) {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.setAttribute('tabindex', '0'); el.setAttribute('role', 'region');
        el.setAttribute('aria-label', el.getAttribute('data-label') || 'Scrollable strip');
      } else {
        el.removeAttribute('tabindex'); el.removeAttribute('role'); el.removeAttribute('aria-label');
      }
    });
  }

  /* ---------- fit giant type: the INK box of each word = the content width ---------- */
  // Measured with canvas at 100px, so the result never depends on the current layout
  // (no feedback loop on resize). Tracking is in em on .fit, so ink width is linear in font-size.
  var ctx = document.createElement('canvas').getContext('2d');
  function ink100(el) {
    var cs = getComputedStyle(el);
    var txt = el.textContent.trim();
    if (cs.textTransform === 'uppercase') txt = txt.toUpperCase();
    ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' 100px ' + cs.fontFamily;
    var m = ctx.measureText(txt);
    var fs = parseFloat(cs.fontSize);
    var ls = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) / fs; // em
    var n = Array.from(txt).length;
    var lsb = -m.actualBoundingBoxLeft;                      // ink starts this far right of the origin
    var right = m.actualBoundingBoxRight + (n - 1) * ls * 100; // tracking moves every glyph after the first
    return { w: right - lsb, l: lsb };
  }
  function contentWidth(el) {
    var cs = getComputedStyle(el);
    return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  }
  var narrow = window.matchMedia('(max-width: 699px)');

  function fitAll() {
    var hero = document.querySelector('.hero');
    var l1 = document.querySelector('.fit--1');
    var l2 = document.querySelector('.fit--2');
    if (hero && l1 && l2) {
      var W = contentWidth(hero);
      var a = ink100(l1), b = ink100(l2);
      var s;
      if (!narrow.matches) {
        s = Math.floor(1000 * W / a.w) / 10;
        l1.style.fontSize = s + 'px';
        l2.style.fontSize = s + 'px';
        l1.style.marginLeft = (-a.l * s / 100) + 'px';
        var w2 = b.w * s / 100;
        l2.style.marginLeft = (Math.max(0, Math.min(W * 0.22, W - w2)) - b.l * s / 100) + 'px';
      } else {
        // one size for both lines, set by the longer word
        s = Math.floor(1000 * W / Math.max(a.w, b.w)) / 10;
        l1.style.fontSize = s + 'px';
        l2.style.fontSize = s + 'px';
        l1.style.marginLeft = (-a.l * s / 100) + 'px';
        l2.style.marginLeft = (-b.l * s / 100) + 'px';
      }
    }
    document.querySelectorAll('.fit--footer').forEach(function (el) {
      var box = el.closest('.footer') || el.parentElement;
      var W = contentWidth(box);
      var f = ink100(el);
      var t = Math.floor(1000 * W / f.w) / 10;
      el.style.fontSize = t + 'px';
      el.style.marginLeft = (-f.l * t / 100) + 'px';
    });
    updateScrollers();
  }

  fitAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  var raf = 0;
  window.addEventListener('resize', function () {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(fitAll);
  });
})();
