(function () {
  // ── THEME TOGGLE ──────────────────────────────────────────────────────────
  var html = document.documentElement;
  var savedTheme = localStorage.getItem('mas-bob-theme');
  html.setAttribute('data-theme', savedTheme || 'dark');

  var themeBtn = document.getElementById('theme-toggle-btn');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var current = html.getAttribute('data-theme');
      var next = current === 'light' ? 'dark' : 'light';
      html.setAttribute('data-theme', next);
      localStorage.setItem('mas-bob-theme', next);
    });
  }

  // ── STARFIELD ──────────────────────────────────────────────────────────────
  var c = document.getElementById('stars-canvas');
  if (c) {
    var ctx = c.getContext('2d');
    var W, H, stars = [];

    function resizeStars() {
      W = c.width  = window.innerWidth;
      H = c.height = Math.max(document.body.scrollHeight, window.innerHeight);
    }
    function initStars() {
      resizeStars();
      stars = [];
      for (var i = 0; i < 180; i++) {
        stars.push({
          x:  Math.random() * W,
          y:  Math.random() * H,
          r:  Math.random() * 1.4 + 0.3,
          a:  Math.random(),
          da: (Math.random() - 0.5) * 0.005
        });
      }
    }
    function drawStars() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        s.a += s.da;
        if (s.a < 0.05) { s.a = 0.05; s.da = -s.da; }
        if (s.a > 0.95) { s.a = 0.95; s.da = -s.da; }
        ctx.fillStyle = 'rgba(255,255,255,' + s.a + ')';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(drawStars);
    }

    initStars();
    drawStars();
    window.addEventListener('resize', resizeStars);
  }

  // ── SMOOTH SCROLL CTA ─────────────────────────────────────────────────────
  var heroCta = document.getElementById('hero-cta-btn');
  if (heroCta) {
    heroCta.addEventListener('click', function (e) {
      e.preventDefault();
      var target = document.getElementById('tracks-section');
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // ── CARD & ACCORDION BEHAVIOR ─────────────────────────────────────────────
  var cards = document.querySelectorAll('.bubble-card');
  cards.forEach(function (card) {
    var summary = card.querySelector('.card-summary');
    if (!summary) return;
    summary.addEventListener('click', function () {
      var isOpen = card.classList.contains('open');
      cards.forEach(function (c) { c.classList.remove('open'); });
      if (!isOpen) {
        card.classList.add('open');
        setTimeout(function () {
          card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 120);
      }
    });
  });

  // Sub-accordions (.use-case inside cards)
  document.addEventListener('click', function (e) {
    var header = e.target.closest('.use-case-header');
    if (!header) return;
    var uc = header.closest('.use-case');
    var isOpen = uc.classList.contains('uc-open');
    uc.closest('.use-cases').querySelectorAll('.use-case').forEach(function (s) {
      s.classList.remove('uc-open');
    });
    if (!isOpen) uc.classList.add('uc-open');
  });

  // ── COPY TO CLIPBOARD BUTTONS ─────────────────────────────────────────────
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.copy-btn');
    if (!btn) return;
    var box  = btn.closest('.step-prompt, .code-block');
    var pre  = box ? box.querySelector('pre') : null;
    var text = pre ? pre.textContent : '';
    if (!text) return;
    fallbackCopy(text, btn);
  });

  function fallbackCopy(text, btn) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        markCopied(btn);
      }).catch(function () {
        legacyCopy(text, btn);
      });
    } else {
      legacyCopy(text, btn);
    }
  }

  function legacyCopy(text, btn) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      markCopied(btn);
    } catch (e) {}
    document.body.removeChild(ta);
  }

  function markCopied(btn) {
    var original = btn.textContent;
    btn.textContent = '✓ Copied';
    btn.classList.add('copied');
    setTimeout(function () {
      btn.textContent = original;
      btn.classList.remove('copied');
    }, 2000);
  }
})();
