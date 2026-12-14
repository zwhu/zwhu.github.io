/* SQLite FTS5 visual interactive tutorials (SVG + requestAnimationFrame) & retrieval quiz. */
(function () {
  'use strict';

  function isReducedMotion() {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  var raf =
    (typeof window !== 'undefined' && window.requestAnimationFrame) ||
    function (cb) { return setTimeout(function () { cb(Date.now()); }, 16); };

  var caf =
    (typeof window !== 'undefined' && window.cancelAnimationFrame) ||
    function (id) { clearTimeout(id); };

  function nowMs() {
    return typeof performance !== 'undefined' && performance.now
      ? performance.now()
      : Date.now();
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function easeOutCubic(t) {
    var u = 1 - clamp(t, 0, 1);
    return 1 - u * u * u;
  }

  function easeInOutCubic(t) {
    var x = clamp(t, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function bezierPoint(p0, p1, p2, p3, t) {
    var u = 1 - t;
    var tt = t * t;
    var uu = u * u;
    var uuu = uu * u;
    var ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
    };
  }

  function observeFirstView(el, onEnter) {
    if (
      typeof window === 'undefined' ||
      !('IntersectionObserver' in window) ||
      isReducedMotion()
    ) {
      return;
    }
    var fired = false;
    var io = new window.IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !fired) {
            fired = true;
            onEnter();
            io.disconnect();
          }
        });
      },
      { threshold: 0.28 }
    );
    io.observe(el);
  }

  /* ==========================================================================
   * Authentic Tokenizers (unicode61, Martin Porter 1980, trigram)
   * ========================================================================== */

  var TOKEN_CHAR_RE = /[\p{L}\p{N}\p{Co}]/u;

  function porterStem(word) {
    if (!/^[a-z]+$/.test(word) || word.length < 3) return word;

    function isCons(s, i) {
      var c = s[i];
      if (c === 'a' || c === 'e' || c === 'i' || c === 'o' || c === 'u') return false;
      if (c === 'y') return i === 0 ? true : !isCons(s, i - 1);
      return true;
    }
    function measure(s) {
      var m = 0;
      var i = 0;
      var n = s.length;
      while (i < n && isCons(s, i)) i++;
      while (i < n) {
        while (i < n && !isCons(s, i)) i++;
        if (i >= n) break;
        m++;
        while (i < n && isCons(s, i)) i++;
      }
      return m;
    }
    function hasVowel(s) {
      for (var i = 0; i < s.length; i++) if (!isCons(s, i)) return true;
      return false;
    }
    function doubleCons(s) {
      var n = s.length;
      return n >= 2 && s[n - 1] === s[n - 2] && isCons(s, n - 1);
    }
    function cvc(s) {
      var n = s.length;
      if (n < 3) return false;
      if (!isCons(s, n - 1) || isCons(s, n - 2) || !isCons(s, n - 3)) return false;
      var c = s[n - 1];
      return c !== 'w' && c !== 'x' && c !== 'y';
    }

    var w = word;
    var stem;
    if (w.endsWith('sses')) w = w.slice(0, -2);
    else if (w.endsWith('ies')) w = w.slice(0, -2);
    else if (!w.endsWith('ss') && w.endsWith('s')) w = w.slice(0, -1);

    var extra = false;
    if (w.endsWith('eed')) {
      stem = w.slice(0, -3);
      if (measure(stem) > 0) w = stem + 'ee';
    } else if (w.endsWith('ed')) {
      stem = w.slice(0, -2);
      if (hasVowel(stem)) { w = stem; extra = true; }
    } else if (w.endsWith('ing')) {
      stem = w.slice(0, -3);
      if (hasVowel(stem)) { w = stem; extra = true; }
    }
    if (extra) {
      if (w.endsWith('at') || w.endsWith('bl') || w.endsWith('iz')) w += 'e';
      else if (doubleCons(w) && !/[lsz]$/.test(w)) w = w.slice(0, -1);
      else if (measure(w) === 1 && cvc(w)) w += 'e';
    }
    if (w.endsWith('y')) {
      stem = w.slice(0, -1);
      if (hasVowel(stem)) w = stem + 'i';
    }
    var s2 = [
      ['ational', 'ate'], ['tional', 'tion'], ['enci', 'ence'], ['anci', 'ance'],
      ['izer', 'ize'], ['bli', 'ble'], ['alli', 'al'], ['entli', 'ent'],
      ['eli', 'e'], ['ousli', 'ous'], ['ization', 'ize'], ['ation', 'ate'],
      ['ator', 'ate'], ['alism', 'al'], ['iveness', 'ive'], ['fulness', 'ful'],
      ['ousness', 'ous'], ['aliti', 'al'], ['iviti', 'ive'], ['biliti', 'ble'],
      ['logi', 'log']
    ];
    for (var i2 = 0; i2 < s2.length; i2++) {
      if (w.endsWith(s2[i2][0])) {
        stem = w.slice(0, -s2[i2][0].length);
        if (measure(stem) > 0) w = stem + s2[i2][1];
        break;
      }
    }
    var s3 = [
      ['icate', 'ic'], ['ative', ''], ['alize', 'al'], ['iciti', 'ic'],
      ['ical', 'ic'], ['ful', ''], ['ness', '']
    ];
    for (var i3 = 0; i3 < s3.length; i3++) {
      if (w.endsWith(s3[i3][0])) {
        stem = w.slice(0, -s3[i3][0].length);
        if (measure(stem) > 0) w = stem + s3[i3][1];
        break;
      }
    }
    var s4 = [
      'al', 'ance', 'ence', 'er', 'ic', 'able', 'ible', 'ant',
      'ement', 'ment', 'ent', 'ion', 'ou', 'ism', 'ate', 'iti',
      'ous', 'ive', 'ize'
    ];
    for (var i4 = 0; i4 < s4.length; i4++) {
      if (w.endsWith(s4[i4])) {
        stem = w.slice(0, -s4[i4].length);
        if (s4[i4] === 'ion') {
          if (measure(stem) > 1 && /[st]$/.test(stem)) w = stem;
        } else if (measure(stem) > 1) {
          w = stem;
        }
        break;
      }
    }
    if (w.endsWith('e')) {
      stem = w.slice(0, -1);
      var m5 = measure(stem);
      if (m5 > 1 || (m5 === 1 && !cvc(stem))) w = stem;
    }
    if (w.endsWith('ll') && measure(w) > 1) w = w.slice(0, -1);
    return w;
  }

  function analyzeSpaceTrack(chars) {
    var spans = [];
    var cuts = [];
    var i = 0;
    while (i < chars.length) {
      if (TOKEN_CHAR_RE.test(chars[i])) {
        var s = i;
        var raw = '';
        while (i < chars.length && TOKEN_CHAR_RE.test(chars[i])) {
          raw += chars[i];
          i++;
        }
        var low = raw.toLowerCase();
        var stemmed = porterStem(low);
        var cjkMatches = low.match(/[\u3400-\u9fff]/g);
        var cjkLen = cjkMatches ? cjkMatches.length : 0;
        spans.push({
          startIdx: s,
          endIdx: i - 1,
          raw: raw,
          low: low,
          term: stemmed,
          wasStemmed: stemmed !== low,
          isCjkStuck: cjkLen >= 3
        });
      } else {
        cuts.push(i);
        i++;
      }
    }
    return { spans: spans, cuts: cuts };
  }

  /* ==========================================================================
   * Module 0: initFloatingToc() — Scroll-Spy for [data-fts5-toc]
   * ========================================================================== */

  function initFloatingToc() {
    if (typeof document === 'undefined' || !document.querySelectorAll) return;
    var tocRoots = document.querySelectorAll('[data-fts5-toc]');
    if (!tocRoots || tocRoots.length === 0) return;

    var linkMap = [];
    var sectionIds = [];
    var seenIds = Object.create(null);

    for (var r = 0; r < tocRoots.length; r++) {
      var links = tocRoots[r].querySelectorAll('a[href^="#"]');
      for (var i = 0; i < links.length; i++) {
        var href = links[i].getAttribute('href') || '';
        var id = href.slice(1);
        if (!id) continue;
        var target = document.getElementById(id);
        if (!target) continue;
        linkMap.push({ link: links[i], root: tocRoots[r], id: id, target: target });
        if (!seenIds[id]) {
          seenIds[id] = true;
          sectionIds.push({ id: id, el: target });
        }
      }
    }

    if (sectionIds.length === 0) return;

    var progressTextEls = document.querySelectorAll(
      '[data-fts5-toc-progress], [data-fts5-progress], .fts5-toc-progress'
    );
    var progressBarEls = document.querySelectorAll(
      '[data-fts5-toc-bar], [data-fts5-progress-bar], .fts5-toc-bar-fill'
    );
    var lessonRoot = document.querySelector('.lesson-fts5') || document.body;

    var ticking = false;
    var lastActiveId = '';

    function updateSpy() {
      ticking = false;
      var vh = window.innerHeight || 800;
      var triggerY = vh * 0.28;
      var activeId = sectionIds[0].id;

      for (var i = 0; i < sectionIds.length; i++) {
        var rect = sectionIds[i].el.getBoundingClientRect();
        if (rect.top <= triggerY) {
          activeId = sectionIds[i].id;
        }
      }

      var docEl = document.documentElement;
      if (window.scrollY + vh >= docEl.scrollHeight - 24) {
        activeId = sectionIds[sectionIds.length - 1].id;
      }

      // Compute reading progress percentage across .lesson-fts5
      if (lessonRoot && (progressTextEls.length > 0 || progressBarEls.length > 0)) {
        var rootRect = lessonRoot.getBoundingClientRect();
        var rootTop = rootRect.top + window.scrollY;
        var total = Math.max(1, lessonRoot.offsetHeight - vh * 0.6);
        var pct = Math.round(clamp(((window.scrollY - rootTop + vh * 0.25) / total) * 100, 0, 100));
        for (var p = 0; p < progressTextEls.length; p++) {
          progressTextEls[p].textContent = pct + '%';
        }
        for (var b = 0; b < progressBarEls.length; b++) {
          progressBarEls[b].style.width = pct + '%';
        }
      }

      if (activeId === lastActiveId) return;
      lastActiveId = activeId;

      for (var k = 0; k < linkMap.length; k++) {
        var item = linkMap[k];
        var on = item.id === activeId;
        item.link.classList.toggle('is-active', on);
        item.link.classList.toggle('active', on);
        if (item.link.parentElement && item.link.parentElement.tagName === 'LI') {
          item.link.parentElement.classList.toggle('is-active', on);
        }
        if (on) {
          item.link.setAttribute('aria-current', 'location');
          // Keep active item centered inside sticky horizontal bar on mobile/tablet
          var scroller = item.root.querySelector('.fts5-toc-list');
          if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 4) {
            var cand = item.link.parentElement;
            while (cand && cand !== document.body) {
              if (cand.scrollWidth > cand.clientWidth + 4) {
                scroller = cand;
                break;
              }
              if (cand === item.root) break;
              cand = cand.parentElement;
            }
          }
          if (scroller && scroller.scrollWidth > scroller.clientWidth + 4) {
            var lr = scroller.getBoundingClientRect();
            var ar = item.link.getBoundingClientRect();
            scroller.scrollLeft += (ar.left + ar.width / 2) - (lr.left + lr.width / 2);
          }
        } else {
          item.link.removeAttribute('aria-current');
        }
      }
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        raf(updateSpy);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateSpy();
  }

  /* ==========================================================================
   * Module 1: #fts5-anim-scan — Search Race SVG Canvas (viewBox="0 0 820 392")
   * Scale 1: 6 Docs Micro View (0.85s vs 0.45s — readable bars & flying balls)
   * Scale 2: 400 Docs Macro 20×20 Matrix (4.50s cell-by-cell sweep vs 0.45s laser pinpoint)
   * ========================================================================== */

  function initAnimScan(container) {
    if (!container) return;

    var docs6 = [
      { id: 1, title: 'Doc 1', text: 'sqlite inverted index', terms: ['sqlite', 'index'] },
      { id: 2, title: 'Doc 2', text: 'mysql primary btree', terms: [] },
      { id: 3, title: 'Doc 3', text: 'sqlite local archive', terms: ['sqlite'] },
      { id: 4, title: 'Doc 4', text: 'book catalog index', terms: ['index'] },
      { id: 5, title: 'Doc 5', text: 'daily database backup', terms: ['backup'] },
      { id: 6, title: 'Doc 6', text: 'sqlite fulltext index', terms: ['sqlite', 'index'] }
    ];

    var dictRows6 = [
      { word: 'backup', list: '[5]', y: 146 },
      { word: 'index', list: '[1, 4, 6]', y: 204 },
      { word: 'sqlite', list: '[1, 3, 6]', y: 262 }
    ];

    var dictRows400 = [
      { word: 'backup', list: '→ [#215]', boxY: 132, midY: 153 },
      { word: 'index', list: '→ [#27,#88,#194…]', boxY: 184, midY: 205 },
      { word: 'sqlite', list: '→ [#27,#142,#194…]', boxY: 236, midY: 257 }
    ];

    var queries = {
      dual: {
        label: 'Search: "sqlite" + "index"',
        sqlLike: "WHERE body LIKE '%sqlite%' AND body LIKE '%index%'",
        sqlFts: "WHERE docs MATCH 'sqlite index'",
        activeTerms: ['sqlite', 'index'],
        hits6: [1, 6],
        particles6: [
          { docId: 1, num: '1', fromY: 262 },
          { docId: 1, num: '1', fromY: 204 },
          { docId: 6, num: '6', fromY: 262 },
          { docId: 6, num: '6', fromY: 204 }
        ],
        hits400: [27, 194, 356],
        fromY400: 328
      },
      single: {
        label: 'Search: "backup" (1 hit)',
        sqlLike: "WHERE body LIKE '%backup%'",
        sqlFts: "WHERE docs MATCH 'backup'",
        activeTerms: ['backup'],
        hits6: [5],
        particles6: [{ docId: 5, num: '5', fromY: 146 }],
        hits400: [215],
        fromY400: 153
      },
      zero: {
        label: 'Search: "rust" (0 hits)',
        sqlLike: "WHERE body LIKE '%rust%'",
        sqlFts: "WHERE docs MATCH 'rust'",
        activeTerms: [],
        missingWord: 'rust',
        hits6: [],
        particles6: [],
        hits400: [],
        fromY400: 328
      }
    };

    // Precompute 20x20 grid geometry & static untouched right-side 400-cell matrix SVG string
    var GRID_COLS = 20;
    var GRID_ROWS = 20;
    var GRID_TOTAL = 400;
    var L_GX = 22;
    var L_GY = 96;
    var L_CW = 15;
    var L_CH = 11;
    var L_GAPX = 3;
    var L_GAPY = 3;

    var R_GX = 564;
    var R_GY = 96;
    var R_CW = 9.6;
    var R_CH = 11;
    var R_GAPX = 2.2;
    var R_GAPY = 3;

    function leftCellPos(docNum1Based) {
      var idx = docNum1Based - 1;
      var col = idx % GRID_COLS;
      var row = Math.floor(idx / GRID_COLS);
      return {
        x: L_GX + col * (L_CW + L_GAPX),
        y: L_GY + row * (L_CH + L_GAPY)
      };
    }

    function rightCellPos(docNum1Based) {
      var idx = docNum1Based - 1;
      var col = idx % GRID_COLS;
      var row = Math.floor(idx / GRID_COLS);
      var x = R_GX + col * (R_CW + R_GAPX);
      var y = R_GY + row * (R_CH + R_GAPY);
      return {
        x: x,
        y: y,
        cx: x + R_CW / 2,
        cy: y + R_CH / 2
      };
    }

    var rightUntouchedGridSvg = (function () {
      var parts = ['<g stroke="var(--line)" stroke-width="0.8" fill="var(--bg)" opacity="0.72">'];
      for (var n = 1; n <= GRID_TOTAL; n++) {
        var p = rightCellPos(n);
        parts.push(
          '<rect x="' + p.x.toFixed(1) + '" y="' + p.y + '" width="' + R_CW + '" height="' + R_CH + '" rx="1.5"/>'
        );
      }
      parts.push('</g>');
      return parts.join('');
    })();

    var qKey = 'dual';
    var scale = '6'; // '6' | '400'
    var animId = null;
    var startTs = 0;
    var finishedOnce = false;

    function getDurations() {
      var likeDur = scale === '6' ? 850 : 4500;
      var ftsDur = qKey === 'zero' ? 180 : 450;
      return { likeDur: likeDur, ftsDur: ftsDur };
    }

    container.innerHTML =
      '<div class="fts5-widget fts5-canvas-widget fts5-scan-widget">' +
        '<div class="viz-controls fts5-controls">' +
          '<button type="button" class="fts5-btn fts5-chip active" data-sr-q="dual" aria-pressed="true">Search: "sqlite" + "index"</button>' +
          '<button type="button" class="fts5-btn fts5-chip" data-sr-q="single" aria-pressed="false">Search: "backup" (1 hit)</button>' +
          '<button type="button" class="fts5-btn fts5-chip" data-sr-q="zero" aria-pressed="false">Search: "rust" (0 hits)</button>' +
          '<span class="fts5-ctrl-sep"></span>' +
          '<button type="button" class="fts5-btn fts5-chip active" data-sr-scale="6" aria-pressed="true">6 Docs · 看清原理</button>' +
          '<button type="button" class="fts5-btn fts5-chip" data-sr-scale="400" aria-pressed="false">400 Docs · 海量矩阵</button>' +
          '<button type="button" class="fts5-btn fts5-play-btn active" data-sr-play>▶ Play Race</button>' +
        '</div>' +
        '<div class="fts5-svg-scroll" tabindex="0" role="region" aria-label="LIKE 全表扫描与 FTS5 倒排词典竞速画布（支持 6 篇微观视图与 400 篇矩阵视图）">' +
          '<div data-sr-stage></div>' +
        '</div>' +
        '<div class="fts5-caption fts5-canvas-caption" data-sr-caption aria-live="polite"></div>' +
      '</div>';

    var stageEl = container.querySelector('[data-sr-stage]');
    var captionEl = container.querySelector('[data-sr-caption]');
    var qBtns = container.querySelectorAll('[data-sr-q]');
    var sBtns = container.querySelectorAll('[data-sr-scale]');

    function stopAnim() {
      if (animId !== null) {
        caf(animId);
        animId = null;
      }
    }

    function syncBtns() {
      for (var i = 0; i < qBtns.length; i++) {
        var on = qBtns[i].getAttribute('data-sr-q') === qKey;
        qBtns[i].classList.toggle('active', on);
        qBtns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      for (var j = 0; j < sBtns.length; j++) {
        var onS = sBtns[j].getAttribute('data-sr-scale') === scale;
        sBtns[j].classList.toggle('active', onS);
        sBtns[j].setAttribute('aria-pressed', onS ? 'true' : 'false');
      }
    }

    function docRowY(docId) {
      return 102 + (docId - 1) * 44;
    }

    function drawFrame6(elapsedMs, durs) {
      var q = queries[qKey];
      var likeProg = clamp(elapsedMs / durs.likeDur, 0, 1);
      var ftsProg = clamp(elapsedMs / durs.ftsDur, 0, 1);
      var ftsDone = ftsProg >= 1;
      var likeDone = likeProg >= 1;

      var scannedCount = likeDone ? 6 : Math.min(6, Math.floor(likeProg * 6) + 1);
      var pctLike = Math.round(likeProg * 100);

      var svg = [];
      svg.push(
        '<svg class="fts5-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 392" role="img" aria-label="6 Docs Micro View: LIKE vs FTS5" style="width:100%;min-width:600px;height:auto;display:block">'
      );
      svg.push('<rect x="1" y="1" width="818" height="390" rx="6" fill="var(--bg)" stroke="var(--line)"/>');
      svg.push('<line x1="398" y1="16" x2="398" y2="376" stroke="var(--line)" stroke-dasharray="4 4"/>');

      // LEFT: 6 readable bars
      svg.push('<text x="22" y="30" font-size="13" font-weight="600" fill="var(--text)">LIKE · 6 篇逐行扫描</text>');
      svg.push('<text x="380" y="30" font-size="11" font-family="ui-monospace, Menlo, monospace" fill="var(--muted)" text-anchor="end">Scanned: ' + scannedCount + '/6 (' + pctLike + '%)</text>');
      svg.push('<rect x="22" y="42" width="358" height="8" rx="4" fill="var(--code)" stroke="var(--line)"/>');
      svg.push('<rect x="22" y="42" width="' + (358 * likeProg).toFixed(1) + '" height="8" rx="4" fill="var(--muted)"/>');

      var likeBanner6 = likeDone
        ? '0.85s 扫完 6 篇 · 数据少也很快 → 点「400 Docs」看暴增后！'
        : 'Scanning row by row...';
      svg.push('<text x="22" y="72" font-size="11" fill="' + (likeDone ? 'var(--text)' : 'var(--muted)') + '">' + esc(likeBanner6) + '</text>');

      var barX = 22;
      var barW = 358;
      var exactFloat = likeProg * 6;
      var activeRowIdx = Math.min(5, Math.floor(exactFloat));
      var rowLocalProg = likeDone ? 1 : (exactFloat - activeRowIdx);

      for (var i = 0; i < docs6.length; i++) {
        var d = docs6[i];
        var ry = docRowY(d.id);
        var rowDone = likeDone || i < activeRowIdx;
        var rowActive = !likeDone && i === activeRowIdx && elapsedMs > 0;
        var isHit = q.hits6.indexOf(d.id) !== -1;

        var rowStroke = rowActive ? 'var(--accent)' : (rowDone && isHit ? 'var(--accent)' : 'var(--line)');
        var rowFill = rowDone && isHit ? 'var(--code)' : 'var(--bg)';
        var rowOp = rowDone && !isHit ? '0.52' : '1';

        svg.push('<g opacity="' + rowOp + '">');
        svg.push('<rect x="' + barX + '" y="' + ry + '" width="' + barW + '" height="34" rx="5" fill="' + rowFill + '" stroke="' + rowStroke + '" stroke-width="' + (rowActive || (rowDone && isHit) ? '1.6' : '1') + '"/>');
        if (rowActive) {
          var sweepW = Math.max(4, barW * rowLocalProg);
          svg.push('<rect x="' + (barX + 1) + '" y="' + (ry + 1) + '" width="' + (sweepW - 1).toFixed(1) + '" height="32" rx="4" fill="var(--code)" fill-opacity="0.85"/>');
        }
        svg.push('<text x="' + (barX + 10) + '" y="' + (ry + 21) + '" font-size="11.5" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="var(--muted)">' + d.title + '</text>');
        svg.push('<text x="' + (barX + 64) + '" y="' + (ry + 21) + '" font-size="12" font-family="ui-monospace, Menlo, monospace" fill="var(--text)">' + esc(d.text) + '</text>');

        var rStatus = rowDone ? (isHit ? '✓ HIT' : '✗ miss') : (rowActive ? 'SCAN' : 'wait');
        var rColor = rowDone ? (isHit ? 'var(--accent)' : 'var(--muted)') : (rowActive ? 'var(--accent)' : 'var(--muted)');
        svg.push('<text x="' + (barX + barW - 10) + '" y="' + (ry + 21) + '" font-size="11" font-weight="' + (rowDone && isHit ? '600' : '400') + '" font-family="ui-monospace, Menlo, monospace" fill="' + rColor + '" text-anchor="end">' + rStatus + '</text>');

        if (rowActive) {
          var beamX = barX + barW * rowLocalProg;
          svg.push('<rect x="' + clamp(beamX - 4, barX, barX + barW - 6).toFixed(1) + '" y="' + (ry - 2) + '" width="6" height="38" rx="2" fill="var(--accent)"/>');
        }
        svg.push('</g>');
      }

      // RIGHT: Index + 6 Docs + Bezier balls
      svg.push('<text x="416" y="30" font-size="13" font-weight="600" fill="var(--text)">FTS5 MATCH · 倒排词典飞线直达</text>');
      svg.push('<text x="798" y="30" font-size="11" font-family="ui-monospace, Menlo, monospace" fill="var(--accent)" text-anchor="end">' + (ftsDone ? ('Opened: ' + q.hits6.length + '/6 docs') : 'Lookup index...') + '</text>');
      svg.push('<rect x="416" y="42" width="382" height="8" rx="4" fill="var(--code)" stroke="var(--line)"/>');
      svg.push('<rect x="416" y="42" width="' + (382 * ftsProg).toFixed(1) + '" height="8" rx="4" fill="var(--accent)"/>');

      if (ftsDone) {
        var winMsg6 = q.hits6.length === 0
          ? '⚡ Done in 0.18s! (词典无此词，0 篇打开)'
          : '⚡ Done in 0.45s! (只开 ' + q.hits6.length + ' 篇，跳过 ' + (6 - q.hits6.length) + ' 篇)';
        svg.push(
          '<rect x="416" y="56" width="382" height="24" rx="4" fill="var(--code)" stroke="var(--accent)"/>' +
          '<text x="607" y="72" font-size="11.5" font-weight="600" fill="var(--accent)" text-anchor="middle">' + esc(winMsg6) + '</text>'
        );
      } else {
        svg.push('<text x="416" y="72" font-size="11.5" fill="var(--accent)">Jumping from Index directly to matching docs...</text>');
      }

      svg.push('<rect x="416" y="102" width="158" height="254" rx="5" fill="var(--bg)" stroke="var(--line)"/>');
      svg.push('<rect x="417" y="103" width="156" height="26" rx="4" fill="var(--code)"/>');
      svg.push('<text x="495" y="120" font-size="11.5" font-weight="600" fill="var(--text)" text-anchor="middle">Index (Term → Docs)</text>');

      dictRows6.forEach(function (dr) {
        var isUsed = q.activeTerms.indexOf(dr.word) !== -1 && elapsedMs > 0;
        svg.push(
          '<rect x="424" y="' + (dr.y - 16) + '" width="142" height="32" rx="4" fill="' + (isUsed ? 'var(--code)' : 'var(--bg)') + '" stroke="' + (isUsed ? 'var(--accent)' : 'var(--line)') + '"/>' +
          '<text x="432" y="' + (dr.y + 4) + '" font-size="11.5" font-weight="' + (isUsed ? '600' : '400') + '" font-family="ui-monospace, Menlo, monospace" fill="' + (isUsed ? 'var(--accent)' : 'var(--muted)') + '">' + dr.word + '</text>' +
          '<text x="558" y="' + (dr.y + 4) + '" font-size="11" font-family="ui-monospace, Menlo, monospace" fill="' + (isUsed ? 'var(--text)' : 'var(--muted)') + '" text-anchor="end">' + dr.list + '</text>'
        );
      });

      if (qKey === 'zero' && elapsedMs > 0) {
        svg.push(
          '<rect x="424" y="302" width="142" height="42" rx="4" fill="var(--code)" stroke="var(--accent)" stroke-dasharray="3 2"/>' +
          '<text x="495" y="320" font-size="11.5" font-weight="600" fill="var(--accent)" text-anchor="middle">"rust" → 0 hits</text>' +
          '<text x="495" y="336" font-size="10.5" fill="var(--muted)" text-anchor="middle">不在目录，直接结束</text>'
        );
      } else if (qKey === 'dual' && elapsedMs > 60) {
        svg.push(
          '<rect x="424" y="302" width="142" height="42" rx="4" fill="var(--code)" stroke="var(--accent)"/>' +
          '<text x="495" y="320" font-size="11" font-weight="600" fill="var(--accent)" text-anchor="middle">Common: Doc 1, 6</text>' +
          '<text x="495" y="336" font-size="10.5" fill="var(--muted)" text-anchor="middle">共同篇号 → 飞线直取</text>'
        );
      } else {
        svg.push('<text x="495" y="326" font-size="10.5" fill="var(--muted)" text-anchor="middle">Sorted dictionary</text>');
      }

      for (var k = 0; k < docs6.length; k++) {
        var rd = docs6[k];
        var rdy = docRowY(rd.id);
        var rHit = q.hits6.indexOf(rd.id) !== -1;
        var lit = ftsDone && rHit;
        var skipped = ftsDone && !rHit;
        svg.push(
          '<rect x="636" y="' + rdy + '" width="162" height="34" rx="5" fill="' + (lit ? 'var(--code)' : 'var(--bg)') + '" stroke="' + (lit ? 'var(--accent)' : 'var(--line)') + '" stroke-width="' + (lit ? '1.8' : '1') + '"' + (skipped ? ' stroke-dasharray="3 3" opacity="0.48"' : '') + '/>' +
          '<text x="648" y="' + (rdy + 21) + '" font-size="11.5" font-weight="' + (lit ? '600' : '400') + '" font-family="ui-monospace, Menlo, monospace" fill="' + (lit ? 'var(--accent)' : 'var(--muted)') + '">' + rd.title + '</text>' +
          '<text x="788" y="' + (rdy + 21) + '" font-size="11" fill="' + (lit ? 'var(--accent)' : 'var(--muted)') + '" font-weight="' + (lit ? '600' : '400') + '" text-anchor="end">' + (lit ? '⚡ Direct!' : (skipped ? 'Skipped' : '')) + '</text>'
        );
      }

      var flyT = easeOutCubic(clamp((elapsedMs - 60) / Math.max(1, durs.ftsDur - 80), 0, 1));
      q.particles6.forEach(function (pt) {
        var p0 = { x: 574, y: pt.fromY };
        var p3 = { x: 636, y: docRowY(pt.docId) + 17 };
        var p1 = { x: 605, y: p0.y };
        var p2 = { x: 605, y: p3.y };
        var pathD = 'M ' + p0.x + ' ' + p0.y + ' C ' + p1.x + ' ' + p1.y + ', ' + p2.x + ' ' + p2.y + ', ' + p3.x + ' ' + p3.y;
        if (elapsedMs > 50) {
          svg.push('<path d="' + pathD + '" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-opacity="' + (ftsDone ? '0.65' : '0.9') + '"' + (ftsDone ? '' : ' stroke-dasharray="3 2"') + '/>');
        }
        if (elapsedMs > 50 && !ftsDone) {
          var pos = bezierPoint(p0, p1, p2, p3, flyT);
          svg.push(
            '<circle cx="' + pos.x.toFixed(1) + '" cy="' + pos.y.toFixed(1) + '" r="10" fill="var(--accent)"/>' +
            '<text x="' + pos.x.toFixed(1) + '" y="' + (pos.y + 4).toFixed(1) + '" font-size="11" font-weight="600" fill="var(--bg)" text-anchor="middle">' + pt.num + '</text>'
          );
        }
      });

      svg.push('</svg>');
      stageEl.innerHTML = svg.join('');
    }

    function drawFrame400(elapsedMs, durs) {
      var q = queries[qKey];
      var likeProg = clamp(elapsedMs / durs.likeDur, 0, 1);
      var ftsProg = clamp(elapsedMs / durs.ftsDur, 0, 1);
      var ftsDone = ftsProg >= 1;
      var likeDone = likeProg >= 1;

      var cursorDoc = likeDone ? GRID_TOTAL : Math.max(1, Math.min(GRID_TOTAL, Math.floor(likeProg * GRID_TOTAL) + 1));
      var wastedTotal = GRID_TOTAL - q.hits400.length;
      var hitLookup = Object.create(null);
      q.hits400.forEach(function (h) { hitLookup[h] = true; });

      var svg = [];
      svg.push(
        '<svg class="fts5-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 392" role="img" aria-label="400 Docs 20x20 Matrix View: LIKE 4.5s cell-by-cell scan vs FTS5 0.45s direct pinpoint" style="width:100%;min-width:600px;height:auto;display:block">'
      );
      svg.push('<rect x="1" y="1" width="818" height="390" rx="6" fill="var(--bg)" stroke="var(--line)"/>');
      svg.push('<line x1="398" y1="16" x2="398" y2="376" stroke="var(--line)" stroke-dasharray="4 4"/>');

      // ================= LEFT HALF: 20×20 = 400 DOCS MATRIX FULL SCAN =================
      svg.push('<text x="22" y="30" font-size="13" font-weight="600" fill="var(--text)">LIKE · 400 篇逐格全表硬扫</text>');
      var leftCounter = likeDone
        ? 'Scanned: 400/400 (' + wastedTotal + ' wasted)'
        : 'Scanned: ' + cursorDoc + ' / 400';
      svg.push('<text x="380" y="30" font-size="11" font-family="ui-monospace, Menlo, monospace" fill="var(--muted)" text-anchor="end">' + leftCounter + '</text>');

      svg.push('<rect x="22" y="42" width="358" height="8" rx="4" fill="var(--code)" stroke="var(--line)"/>');
      svg.push('<rect x="22" y="42" width="' + (358 * likeProg).toFixed(1) + '" height="8" rx="4" fill="var(--muted)"/>');

      var leftMsg400 = likeDone
        ? (q.hits400.length === 0
            ? '4.50s 硬扫完 400 格，才发现 0 条命中！'
            : '4.50s 才扫完 400 格！(白读 ' + wastedTotal + ' 篇 · 慢了 10 倍)')
        : 'Scanning Doc #' + cursorDoc + ' / 400 ... 没目录只能一格格硬扫';
      svg.push('<text x="22" y="72" font-size="11" fill="' + (likeDone ? 'var(--text)' : 'var(--muted)') + '">' + esc(leftMsg400) + '</text>');

      // Render 400 cells grouped by visual state for crisp contrast
      var unscannedRects = [];
      var wastedRects = [];
      var trailRects = [];
      var hitRects = [];
      var probeHeadSvg = '';

      for (var n = 1; n <= GRID_TOTAL; n++) {
        var pos = leftCellPos(n);
        if (!likeDone && n === cursorDoc && elapsedMs > 0) {
          probeHeadSvg =
            '<rect x="' + (pos.x - 1.5).toFixed(1) + '" y="' + (pos.y - 1.5).toFixed(1) + '" width="' + (L_CW + 3) + '" height="' + (L_CH + 3) + '" rx="2.5" fill="var(--accent)"/>';
        } else if (likeDone || n < cursorDoc) {
          if (hitLookup[n]) {
            hitRects.push(
              '<rect x="' + pos.x + '" y="' + pos.y + '" width="' + L_CW + '" height="' + L_CH + '" rx="2" fill="var(--accent)"/>' +
              '<rect x="' + (pos.x - 2) + '" y="' + (pos.y - 2) + '" width="' + (L_CW + 4) + '" height="' + (L_CH + 4) + '" rx="3" fill="none" stroke="var(--accent)" stroke-width="1.2"/>'
            );
          } else if (!likeDone && cursorDoc - n <= 5) {
            trailRects.push(
              '<rect x="' + pos.x + '" y="' + pos.y + '" width="' + L_CW + '" height="' + L_CH + '" rx="1.5"/>'
            );
          } else {
            wastedRects.push(
              '<rect x="' + pos.x + '" y="' + pos.y + '" width="' + L_CW + '" height="' + L_CH + '" rx="1.5"/>'
            );
          }
        } else {
          unscannedRects.push(
            '<rect x="' + pos.x + '" y="' + pos.y + '" width="' + L_CW + '" height="' + L_CH + '" rx="1.5"/>'
          );
        }
      }

      if (unscannedRects.length) {
        svg.push('<g fill="var(--bg)" stroke="var(--line)" stroke-width="0.9">' + unscannedRects.join('') + '</g>');
      }
      if (wastedRects.length) {
        svg.push('<g fill="var(--code)" stroke="var(--line)" stroke-width="0.8" opacity="0.68">' + wastedRects.join('') + '</g>');
      }
      if (trailRects.length) {
        svg.push('<g fill="var(--code)" stroke="var(--accent)" stroke-width="1" opacity="0.85">' + trailRects.join('') + '</g>');
      }
      if (hitRects.length) {
        svg.push('<g>' + hitRects.join('') + '</g>');
      }
      if (probeHeadSvg) {
        svg.push(probeHeadSvg);
      }

      // ================= RIGHT HALF: COMPACT INDEX + 20×20 MATRIX LASER PINPOINT =================
      svg.push('<text x="414" y="30" font-size="13" font-weight="600" fill="var(--text)">FTS5 · 词典飞线精准点亮</text>');
      var rightCounter = ftsDone
        ? 'Opened: ' + q.hits400.length + '/400 (' + wastedTotal + ' untouched)'
        : 'Lookup index...';
      svg.push('<text x="798" y="30" font-size="11" font-family="ui-monospace, Menlo, monospace" fill="var(--accent)" text-anchor="end">' + rightCounter + '</text>');

      svg.push('<rect x="414" y="42" width="384" height="8" rx="4" fill="var(--code)" stroke="var(--line)"/>');
      svg.push('<rect x="414" y="42" width="' + (384 * ftsProg).toFixed(1) + '" height="8" rx="4" fill="var(--accent)"/>');

      if (ftsDone) {
        var winMsg400 = q.hits400.length === 0
          ? '⚡ 0.18s 查完词典 0 命中！(400 格全部免读)'
          : '⚡ 0.45s 瞬间定位 ' + q.hits400.length + ' 格！(跳过 ' + wastedTotal + ' 篇白读)';
        svg.push(
          '<rect x="414" y="56" width="384" height="24" rx="4" fill="var(--code)" stroke="var(--accent)"/>' +
          '<text x="606" y="72" font-size="11.5" font-weight="600" fill="var(--accent)" text-anchor="middle">' + esc(winMsg400) + '</text>'
        );
      } else {
        svg.push('<text x="414" y="72" font-size="11.5" fill="var(--accent)">Pinpointing target cells from Index...</text>');
      }

      // Compact Index Card (x: 414..548, y: 96..373)
      svg.push('<rect x="414" y="96" width="134" height="277" rx="5" fill="var(--bg)" stroke="var(--line)"/>');
      svg.push('<rect x="415" y="97" width="132" height="25" rx="4" fill="var(--code)"/>');
      svg.push('<text x="481" y="114" font-size="11" font-weight="600" fill="var(--text)" text-anchor="middle">Index 词典</text>');

      dictRows400.forEach(function (dr) {
        var used = q.activeTerms.indexOf(dr.word) !== -1 && elapsedMs > 0;
        svg.push(
          '<rect x="420" y="' + dr.boxY + '" width="122" height="42" rx="4" fill="' + (used ? 'var(--code)' : 'var(--bg)') + '" stroke="' + (used ? 'var(--accent)' : 'var(--line)') + '"/>' +
          '<text x="427" y="' + (dr.boxY + 16) + '" font-size="11" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="' + (used ? 'var(--accent)' : 'var(--muted)') + '">' + dr.word + '</text>' +
          '<text x="427" y="' + (dr.boxY + 33) + '" font-size="10" font-family="ui-monospace, Menlo, monospace" fill="' + (used ? 'var(--text)' : 'var(--muted)') + '">' + esc(dr.list) + '</text>'
        );
      });

      if (qKey === 'zero' && elapsedMs > 0) {
        svg.push(
          '<rect x="420" y="296" width="122" height="64" rx="4" fill="var(--code)" stroke="var(--accent)" stroke-dasharray="3 2"/>' +
          '<text x="481" y="321" font-size="11" font-weight="600" fill="var(--accent)" text-anchor="middle">"rust" → 0 hits</text>' +
          '<text x="481" y="342" font-size="10" fill="var(--muted)" text-anchor="middle">0 格打开，直接收工</text>'
        );
      } else if (qKey === 'dual' && elapsedMs > 50) {
        svg.push(
          '<rect x="420" y="296" width="122" height="64" rx="4" fill="var(--code)" stroke="var(--accent)"/>' +
          '<text x="481" y="319" font-size="10.5" font-weight="600" fill="var(--accent)" text-anchor="middle">Common 共同篇号</text>' +
          '<text x="481" y="341" font-size="10.5" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="var(--text)" text-anchor="middle">#27, #194, #356</text>'
        );
      } else if (qKey === 'single' && elapsedMs > 50) {
        svg.push(
          '<rect x="420" y="296" width="122" height="64" rx="4" fill="var(--code)" stroke="var(--accent)"/>' +
          '<text x="481" y="319" font-size="10.5" font-weight="600" fill="var(--accent)" text-anchor="middle">Direct 直达坐标</text>' +
          '<text x="481" y="341" font-size="11" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="var(--text)" text-anchor="middle">Doc #215</text>'
        );
      }

      // 400 untouched right-side cells
      svg.push(rightUntouchedGridSvg);

      // Lit target cells + sharp Bezier lasers & flying particles
      var flyT400 = easeOutCubic(clamp((elapsedMs - 50) / Math.max(1, durs.ftsDur - 70), 0, 1));
      q.hits400.forEach(function (docNum) {
        var target = rightCellPos(docNum);
        var p0 = { x: 548, y: q.fromY400 };
        var p3 = { x: target.cx, y: target.cy };
        var p1 = { x: 576, y: p0.y };
        var p2 = { x: Math.max(558, target.cx - 26), y: p3.y };
        var dPath =
          'M ' + p0.x + ' ' + p0.y +
          ' C ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ', ' +
          p2.x.toFixed(1) + ' ' + p2.y.toFixed(1) + ', ' +
          p3.x.toFixed(1) + ' ' + p3.y.toFixed(1);

        if (ftsDone) {
          svg.push(
            '<rect x="' + (target.x - 1).toFixed(1) + '" y="' + (target.y - 1) + '" width="' + (R_CW + 2).toFixed(1) + '" height="' + (R_CH + 2) + '" rx="2" fill="var(--accent)"/>' +
            '<circle cx="' + target.cx.toFixed(1) + '" cy="' + target.cy.toFixed(1) + '" r="8.5" fill="none" stroke="var(--accent)" stroke-width="1.3"/>'
          );
        }
        if (elapsedMs > 40) {
          svg.push(
            '<path d="' + dPath + '" fill="none" stroke="var(--accent)" stroke-width="' + (ftsDone ? '1.3' : '1.7') + '" stroke-opacity="' + (ftsDone ? '0.62' : '0.92') + '"' + (ftsDone ? '' : ' stroke-dasharray="3 2"') + '/>'
          );
        }
        if (elapsedMs > 40 && !ftsDone) {
          var cur = bezierPoint(p0, p1, p2, p3, flyT400);
          svg.push('<circle cx="' + cur.x.toFixed(1) + '" cy="' + cur.y.toFixed(1) + '" r="4.8" fill="var(--accent)"/>');
        }
      });

      svg.push('</svg>');
      stageEl.innerHTML = svg.join('');
    }

    function drawFrame(elapsedMs) {
      var durs = getDurations();
      if (scale === '6') {
        drawFrame6(elapsedMs, durs);
      } else {
        drawFrame400(elapsedMs, durs);
      }
    }

    function updateCaption() {
      var q = queries[qKey];
      if (scale === '6') {
        captionEl.innerHTML =
          '<strong>6 篇微观视图：</strong>数据很少时，<code>' + esc(q.sqlLike) + '</code> 全扫一遍也只需 0.85s。点上方 <strong>400 Docs · 海量矩阵</strong>，看文档规模扩大后画面与耗时的真实分化！';
      } else {
        var ftsDetail = qKey === 'zero'
          ? '<strong>0.18s</strong> 查完词典确认无此词，400 格全部免读'
          : '<strong>0.45s</strong> 精准点亮 ' + q.hits400.length + ' 格，其余 ' + (400 - q.hits400.length) + ' 格未触碰';
        captionEl.innerHTML =
          '<strong>400 篇矩阵视图（20×20）：</strong>右边 <code>' + esc(q.sqlFts) + '</code> 查词典耗时恒定（' +
          ftsDetail + '）；左边 <code>LIKE</code> 耗时随文档量线性暴涨（<strong>4.50s</strong> 逐格扫完 400 格' +
          (qKey === 'zero' ? '才发现 0 条命中' : '') + '）。';
      }
    }

    function playRace() {
      stopAnim();
      syncBtns();
      updateCaption();
      var durs = getDurations();

      if (isReducedMotion()) {
        finishedOnce = true;
        drawFrame(durs.likeDur + 100);
        return;
      }

      finishedOnce = false;
      startTs = nowMs();
      function tick() {
        var elapsed = nowMs() - startTs;
        drawFrame(elapsed);
        if (elapsed < durs.likeDur + 60) {
          animId = raf(tick);
        } else {
          animId = null;
          finishedOnce = true;
        }
      }
      animId = raf(tick);
    }

    container.addEventListener('click', function (e) {
      var qb = e.target.closest('[data-sr-q]');
      if (qb) {
        qKey = qb.getAttribute('data-sr-q');
        playRace();
        return;
      }
      var sb = e.target.closest('[data-sr-scale]');
      if (sb) {
        scale = sb.getAttribute('data-sr-scale');
        playRace();
        return;
      }
      if (e.target.closest('[data-sr-play]')) {
        playRace();
      }
    });

    playRace();
    observeFirstView(container, function () {
      if (finishedOnce) playRace();
    });
  }

  /* ==========================================================================
   * Module 2: #fts5-tokenizer-lab — Sliding Window SVG Pipeline (viewBox="0 0 820 364")
   * Track A: Space Cutter (unicode61/porter) vs Track B: 3-Char Red Sliding Window (trigram)
   * ========================================================================== */

  function initTokenizerLab(container) {
    if (!container) return;

    var presets = [
      { label: '"SQLite全文检索"', text: 'SQLite全文检索' },
      { label: '"Running faster"', text: 'Running faster' },
      { label: '"AI" (2 chars)', text: 'AI' }
    ];

    var animId = null;
    var startTs = 0;
    var finishedOnce = false;

    container.innerHTML =
      '<div class="fts5-widget fts5-canvas-widget fts5-tokenizer-widget">' +
        '<div class="viz-controls fts5-controls">' +
          presets.map(function (p, i) {
            return (
              '<button type="button" class="fts5-btn fts5-chip' + (i === 0 ? ' active' : '') + '" ' +
              'aria-pressed="' + (i === 0 ? 'true' : 'false') + '" data-tk-preset="' + esc(p.text) + '">' +
              esc(p.label) +
              '</button>'
            );
          }).join('') +
          '<input id="fts5-tok-input" class="fts5-input fts5-inline-input" type="text" maxlength="14" value="' + esc(presets[0].text) + '" aria-label="输入待切分文本（最多 14 个字符）" autocomplete="off" spellcheck="false">' +
          '<button type="button" class="fts5-btn fts5-play-btn active" data-tk-play>▶ Animate Cut</button>' +
        '</div>' +
        '<div class="fts5-svg-scroll" tabindex="0" role="region" aria-label="空格分词切刀与 Trigram 三格红色滑动取景框动态对比画布">' +
          '<div data-tk-stage></div>' +
        '</div>' +
        '<div class="fts5-caption fts5-canvas-caption" data-tk-caption aria-live="polite"></div>' +
      '</div>';

    var inputEl = container.querySelector('#fts5-tok-input');
    var stageEl = container.querySelector('[data-tk-stage]');
    var captionEl = container.querySelector('[data-tk-caption]');
    var presetBtns = container.querySelectorAll('[data-tk-preset]');

    function stopAnim() {
      if (animId !== null) {
        caf(animId);
        animId = null;
      }
    }

    function getChars() {
      var raw = String(inputEl.value || '');
      return Array.from(raw).slice(0, 14);
    }

    function drawPipeline(chars, prog) {
      var n = chars.length;
      var tileW = 42;
      var gap = 5;
      var stepX = tileW + gap;
      var startX = 28;

      var spaceInfo = analyzeSpaceTrack(chars);
      var trigramCount = Math.max(0, n - 2);

      var svg = [];
      svg.push(
        '<svg class="fts5-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 364" role="img" aria-label="Sliding window tokenizer pipeline" style="width:100%;min-width:600px;height:auto;display:block">'
      );
      svg.push('<rect x="1" y="1" width="818" height="362" rx="6" fill="var(--bg)" stroke="var(--line)"/>');

      if (n === 0) {
        svg.push('<text x="410" y="182" font-size="13" fill="var(--muted)" text-anchor="middle">Type characters above to watch tokenization...</text></svg>');
        stageEl.innerHTML = svg.join('');
        return;
      }

      // 1. TOP INPUT BRICKS
      svg.push('<text x="28" y="25" font-size="12" font-weight="600" fill="var(--muted)">Input Bricks · 原始字符砖块 (' + n + ' chars)</text>');
      for (var i = 0; i < n; i++) {
        var tx = startX + i * stepX;
        var disp = chars[i] === ' ' ? '␣' : chars[i];
        svg.push(
          '<rect x="' + tx + '" y="34" width="' + tileW + '" height="36" rx="4" fill="var(--code)" stroke="var(--text)" stroke-width="1.2"/>' +
          '<text x="' + (tx + tileW / 2) + '" y="57" font-size="14" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="var(--text)" text-anchor="middle">' + esc(disp) + '</text>'
        );
      }

      // Divider
      svg.push('<line x1="24" y1="84" x2="796" y2="84" stroke="var(--line)"/>');

      // 2. TRACK A: unicode61 / porter (Space Cutter)
      var trackAProg = clamp(prog / 0.35, 0, 1);
      svg.push('<text x="28" y="106" font-size="13" font-weight="600" fill="var(--text)">Track A · unicode61 / porter (Space Cutter 空格切刀)</text>');

      // Draw space cutter blades
      spaceInfo.cuts.forEach(function (cIdx) {
        var cx = startX + cIdx * stepX + tileW / 2;
        var dropY = 114 + 22 * easeOutCubic(trackAProg);
        svg.push(
          '<line x1="' + cx + '" y1="112" x2="' + cx + '" y2="' + (dropY + 34).toFixed(1) + '" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="3 2"/>' +
          '<text x="' + cx + '" y="' + dropY.toFixed(1) + '" font-size="11" fill="var(--accent)" text-anchor="middle">✂</text>'
        );
      });

      var hasStuckCjk = false;
      spaceInfo.spans.forEach(function (sp) {
        var sx = startX + sp.startIdx * stepX;
        var sw = (sp.endIdx - sp.startIdx + 1) * stepX - gap;
        if (sp.isCjkStuck) hasStuckCjk = true;

        var boxStroke = sp.isCjkStuck ? 'var(--accent)' : 'var(--text)';
        var boxFill = sp.isCjkStuck ? 'var(--code)' : 'var(--bg)';
        svg.push(
          '<rect x="' + sx + '" y="120" width="' + sw + '" height="34" rx="5" fill="' + boxFill + '" stroke="' + boxStroke + '" stroke-width="' + (sp.isCjkStuck ? '1.8' : '1.2') + '"/>'
        );

        if (sp.wasStemmed) {
          var cutSuffix = sp.low.slice(sp.term.length);
          svg.push(
            '<text x="' + (sx + sw / 2) + '" y="142" font-size="13" font-family="ui-monospace, Menlo, monospace" text-anchor="middle">' +
              '<tspan font-weight="600" fill="var(--accent)">' + esc(sp.term) + '</tspan>' +
              '<tspan fill="var(--muted)" text-decoration="line-through">-' + esc(cutSuffix || 's') + '</tspan>' +
            '</text>' +
            '<text x="' + (sx + sw / 2) + '" y="170" font-size="11" fill="var(--muted)" text-anchor="middle">porter stem: "' + esc(sp.term) + '"</text>'
          );
        } else {
          svg.push(
            '<text x="' + (sx + sw / 2) + '" y="142" font-size="12.5" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="' + (sp.isCjkStuck ? 'var(--accent)' : 'var(--text)') + '" text-anchor="middle">' + esc(sp.term) + '</text>'
          );
          if (sp.isCjkStuck) {
            // Red caliper warning underneath stuck Chinese chunk
            var labelX = clamp(sx + sw / 2, 136, 684);
            svg.push(
              '<text x="' + labelX + '" y="172" font-size="11" font-weight="600" fill="var(--accent)" text-anchor="middle">No spaces → Stuck as 1 giant token!</text>'
            );
          }
        }
      });

      if (!hasStuckCjk && spaceInfo.cuts.length > 0 && spaceInfo.spans.every(function (s) { return !s.wasStemmed; })) {
        svg.push('<text x="28" y="172" font-size="11" fill="var(--muted)">Cut cleanly at spaces into ' + spaceInfo.spans.length + ' tokens.</text>');
      }

      // Divider
      svg.push('<line x1="24" y1="188" x2="796" y2="188" stroke="var(--line)"/>');

      // 3. TRACK B: trigram (3-Char Red Sliding Window)
      svg.push('<text x="28" y="210" font-size="13" font-weight="600" fill="var(--text)">Track B · trigram (3-Char Sliding Window 三格红色取景框)</text>');

      // Mini brick row for sliding viewfinder
      var miniY = 222;
      var miniH = 30;
      for (var m = 0; m < n; m++) {
        var mx = startX + m * stepX;
        var mCh = chars[m] === ' ' ? '␣' : chars[m].toLowerCase();
        svg.push(
          '<rect x="' + mx + '" y="' + miniY + '" width="' + tileW + '" height="' + miniH + '" rx="4" fill="var(--bg)" stroke="var(--line)"/>' +
          '<text x="' + (mx + tileW / 2) + '" y="' + (miniY + 20) + '" font-size="13" font-family="ui-monospace, Menlo, monospace" fill="var(--text)" text-anchor="middle">' + esc(mCh) + '</text>'
        );
      }

      var winW = 3 * tileW + 2 * gap;

      if (n < 3) {
        // Draw missing ghost slots up to 3 chars so learner visually sees why < 3 chars emits 0 tokens!
        for (var g = n; g < 3; g++) {
          var gx = startX + g * stepX;
          svg.push(
            '<rect x="' + gx + '" y="' + miniY + '" width="' + tileW + '" height="' + miniH + '" rx="4" fill="var(--code)" stroke="var(--accent)" stroke-dasharray="4 3"/>' +
            '<text x="' + (gx + tileW / 2) + '" y="' + (miniY + 20) + '" font-size="13" font-weight="600" fill="var(--accent)" text-anchor="middle">?</text>'
          );
        }
        // Red 3-slot viewfinder exposing the empty slot
        svg.push(
          '<rect x="' + (startX - 3) + '" y="' + (miniY - 4) + '" width="' + (winW + 6) + '" height="' + (miniH + 8) + '" rx="6" fill="var(--accent)" fill-opacity="0.10" stroke="var(--accent)" stroke-width="2.4"/>' +
          '<rect x="28" y="276" width="520" height="44" rx="5" fill="var(--code)" stroke="var(--accent)" stroke-dasharray="4 3"/>' +
          '<text x="288" y="303" font-size="13" font-weight="600" fill="var(--accent)" text-anchor="middle">Too short (&lt; 3 chars) → 0 tokens! (不满 3 格，需改用 LIKE 兜底)</text>'
        );
      } else {
        var maxIdx = trigramCount - 1;
        var floatPos = prog * maxIdx;
        var winX = startX + floatPos * stepX;
        var emittedCount = prog >= 0.99 ? trigramCount : Math.floor(prog * trigramCount) + 1;
        emittedCount = clamp(emittedCount, 1, trigramCount);

        // Red 3-char sliding viewfinder window
        svg.push(
          '<rect x="' + (winX - 3).toFixed(1) + '" y="' + (miniY - 4) + '" width="' + (winW + 6) + '" height="' + (miniH + 8) + '" rx="6" fill="var(--accent)" fill-opacity="0.12" stroke="var(--accent)" stroke-width="2.4"/>'
        );

        // Dropped 3-char token blocks on Dictionary Tray (up to 2 rows of 7)
        svg.push('<text x="28" y="274" font-size="11" fill="var(--muted)">Emitted Trigrams (' + emittedCount + ' / ' + trigramCount + '):</text>');
        var chipW = 86;
        var chipGapX = 10;
        for (var k = 0; k < emittedCount; k++) {
          var col = k % 7;
          var row = Math.floor(k / 7);
          var cx2 = 28 + col * (chipW + chipGapX);
          var cy2 = 286 + row * 34;
          var tri = (chars[k] + chars[k + 1] + chars[k + 2]).toLowerCase().replace(/ /g, '␣');
          var isNewest = k === emittedCount - 1 && prog < 0.99;
          svg.push(
            '<rect x="' + cx2 + '" y="' + cy2 + '" width="' + chipW + '" height="26" rx="4" fill="var(--code)" stroke="' + (isNewest ? 'var(--accent)' : 'var(--line)') + '" stroke-width="' + (isNewest ? '1.8' : '1') + '"/>' +
            '<text x="' + (cx2 + chipW / 2) + '" y="' + (cy2 + 17) + '" font-size="12" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="' + (isNewest ? 'var(--accent)' : 'var(--text)') + '" text-anchor="middle">' + esc(tri) + '</text>'
          );
        }
      }

      svg.push('</svg>');
      stageEl.innerHTML = svg.join('');
    }

    function updateCaption(chars) {
      var n = chars.length;
      if (n < 3) {
        captionEl.innerHTML =
          '输入不足 3 个字符时，<code>trigram</code> 取景框凑不齐 3 格，产出 <strong>0 个词项</strong>（<code>MATCH</code> 查不到，需用 <code>LIKE \'%' + esc(chars.join('')) + '%\'</code> 自动回退全表扫描）。';
      } else {
        captionEl.innerHTML =
          '默认 <code>unicode61</code> 只在空格标点处落刀，无空格中文会整串粘死；<code>trigram</code> 用 3 格滑窗切出 <strong>' +
          (n - 2) + ' 个重叠三元组</strong>，中文任意 ≥3 字子串都能直接命中。';
      }
    }

    function syncPresetBtns() {
      var val = inputEl.value;
      for (var i = 0; i < presetBtns.length; i++) {
        var on = presetBtns[i].getAttribute('data-tk-preset') === val;
        presetBtns[i].classList.toggle('active', on);
        presetBtns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }

    function playCut() {
      stopAnim();
      syncPresetBtns();
      var chars = getChars();
      updateCaption(chars);

      if (isReducedMotion() || chars.length < 3) {
        finishedOnce = true;
        drawPipeline(chars, 1);
        return;
      }

      finishedOnce = false;
      var dur = clamp(chars.length * 145, 700, 1750);
      startTs = nowMs();
      function tick() {
        var p = clamp((nowMs() - startTs) / dur, 0, 1);
        drawPipeline(chars, easeInOutCubic(p));
        if (p < 1) {
          animId = raf(tick);
        } else {
          animId = null;
          finishedOnce = true;
        }
      }
      animId = raf(tick);
    }

    inputEl.addEventListener('input', playCut);
    container.addEventListener('click', function (e) {
      var pb = e.target.closest('[data-tk-preset]');
      if (pb) {
        inputEl.value = pb.getAttribute('data-tk-preset');
        playCut();
        return;
      }
      if (e.target.closest('[data-tk-play]')) {
        playCut();
      }
    });

    playCut();
    observeFirstView(container, function () {
      if (finishedOnce) playCut();
    });
  }

  /* ==========================================================================
   * Module 3: #fts5-query-lab — Visual Query Gate & Word Distance Ruler
   * SVG Canvas (viewBox="0 0 820 380") + single-line real SQLite SQL bar
   * ========================================================================== */

  function initQueryLab(container) {
    if (!container) return;

    var gateDocs = [
      { id: 1, label: 'Doc 1: "sqlite fulltext index"' },
      { id: 2, label: 'Doc 2: "daily backup script"' },
      { id: 3, label: 'Doc 3: "sqlite local log"' },
      { id: 4, label: 'Doc 4: "book catalog index"' },
      { id: 5, label: 'Doc 5: "sqlite fast index"' }
    ];

    var modes = {
      and: {
        kind: 'gate',
        btn: 'AND ("sqlite index")',
        gateTitle: 'AND Gate',
        gateSub: '成对同时到达才放行',
        pipeA: { term: '"sqlite"', docs: [1, 3, 5] },
        pipeB: { term: '"index"', docs: [1, 4, 5] },
        passed: [1, 5],
        blockedA: [3],
        blockedB: [4],
        bounced: [],
        sql: "SELECT rowid, body FROM docs WHERE docs MATCH 'sqlite index';"
      },
      or: {
        kind: 'gate',
        btn: 'OR ("sqlite OR backup")',
        gateTitle: 'OR Gate',
        gateSub: '任意管道到达均放行',
        pipeA: { term: '"sqlite"', docs: [1, 3, 5] },
        pipeB: { term: '"backup"', docs: [2] },
        passed: [1, 2, 3, 5],
        blockedA: [],
        blockedB: [],
        bounced: [],
        sql: "SELECT rowid, body FROM docs WHERE docs MATCH 'sqlite OR backup';"
      },
      not: {
        kind: 'gate',
        btn: 'NOT ("sqlite NOT log")',
        gateTitle: 'NOT Gate',
        gateSub: '挡住并弹开排除球 #3',
        pipeA: { term: '"sqlite"', docs: [1, 3, 5] },
        pipeB: { term: 'NOT "log"', docs: [3] },
        passed: [1, 5],
        blockedA: [],
        blockedB: [],
        bounced: [3],
        sql: "SELECT rowid, body FROM docs WHERE docs MATCH 'sqlite NOT log';"
      },
      phrase: {
        kind: 'ruler',
        btn: '"Phrase" (\'"fulltext index"\')',
        sql: 'SELECT rowid, body FROM docs WHERE docs MATCH \'"fulltext index"\';',
        rows: [
          {
            doc: 'Doc 1',
            tokens: ['sqlite', 'fulltext', 'index'],
            i1: 1,
            i2: 2,
            ok: true,
            verdict: 'Gap = 0 (紧邻 pos 1→2) ✓ Phrase Match!'
          },
          {
            doc: 'Doc 5',
            tokens: ['sqlite', 'fulltext', 'note', 'index'],
            i1: 1,
            i2: 3,
            ok: false,
            verdict: 'Gap = 1 word ≠ 0 ✗ Not adjacent!'
          },
          {
            doc: 'Doc 6',
            tokens: ['sqlite', 'index', 'fulltext'],
            i1: 2,
            i2: 1,
            ok: false,
            verdict: 'Wrong order (顺序颠倒) ✗ No match!'
          }
        ]
      },
      near: {
        kind: 'ruler',
        btn: "NEAR ('NEAR(sqlite index, 2)')",
        sql: "SELECT rowid, body FROM docs WHERE docs MATCH 'NEAR(sqlite index, 2)';",
        rows: [
          {
            doc: 'Doc 1',
            tokens: ['sqlite', 'fulltext', 'index'],
            i1: 0,
            i2: 2,
            ok: true,
            verdict: 'Gap = 1 word ≤ 2 ✓ NEAR Match!'
          },
          {
            doc: 'Doc 5',
            tokens: ['sqlite', 'fast', 'local', 'index'],
            i1: 0,
            i2: 3,
            ok: true,
            verdict: 'Gap = 2 words ≤ 2 ✓ NEAR Match!'
          },
          {
            doc: 'Doc 6',
            tokens: ['sqlite', 'old', 'slow', 'disk', 'log', 'index'],
            i1: 0,
            i2: 5,
            ok: false,
            verdict: 'Gap = 4 words > 2 ✗ Too far!'
          }
        ]
      }
    };

    var mKey = 'and';
    var animId = null;
    var startTs = 0;
    var finishedOnce = false;

    container.innerHTML =
      '<div class="fts5-widget fts5-canvas-widget fts5-query-widget">' +
        '<div class="viz-controls fts5-controls">' +
          Object.keys(modes).map(function (k, idx) {
            return (
              '<button type="button" class="fts5-btn fts5-chip' + (idx === 0 ? ' active' : '') + '" ' +
              'aria-pressed="' + (idx === 0 ? 'true' : 'false') + '" data-ql-mode="' + k + '">' +
              esc(modes[k].btn) +
              '</button>'
            );
          }).join('') +
          '<button type="button" class="fts5-btn fts5-play-btn" data-ql-play>↻ Replay</button>' +
        '</div>' +
        '<div class="fts5-svg-scroll" tabindex="0" role="region" aria-label="MATCH 算子逻辑门与词距卡尺动态 SVG 画布">' +
          '<div data-ql-stage></div>' +
        '</div>' +
        '<pre class="fts5-sql fts5-sql-single"><code data-ql-sql></code></pre>' +
      '</div>';

    var stageEl = container.querySelector('[data-ql-stage]');
    var sqlEl = container.querySelector('[data-ql-sql]');
    var modeBtns = container.querySelectorAll('[data-ql-mode]');

    function stopAnim() {
      if (animId !== null) {
        caf(animId);
        animId = null;
      }
    }

    function docCardY(id) {
      return 56 + (id - 1) * 62;
    }

    function drawGateMode(cfg, prog) {
      var pIn = clamp(prog / 0.48, 0, 1);
      var pOut = clamp((prog - 0.48) / 0.52, 0, 1);
      var gateDone = prog >= 0.98;

      var svg = [];
      svg.push(
        '<svg class="fts5-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 380" role="img" aria-label="FTS5 Boolean Logic Gate particle flow" style="width:100%;min-width:600px;height:auto;display:block">'
      );
      svg.push('<rect x="1" y="1" width="818" height="378" rx="6" fill="var(--bg)" stroke="var(--line)"/>');

      // Left Term Pipes
      svg.push(
        '<rect x="22" y="88" width="166" height="58" rx="6" fill="var(--code)" stroke="var(--text)"/>' +
        '<text x="34" y="111" font-size="12" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="var(--text)">Term A: ' + esc(cfg.pipeA.term) + '</text>' +
        '<text x="34" y="131" font-size="11.5" font-family="ui-monospace, Menlo, monospace" fill="var(--muted)">Docs: [' + cfg.pipeA.docs.join(', ') + ']</text>'
      );

      var isNotPipe = mKey === 'not';
      svg.push(
        '<rect x="22" y="234" width="166" height="58" rx="6" fill="var(--code)" stroke="' + (isNotPipe ? 'var(--accent)' : 'var(--text)') + '"/>' +
        '<text x="34" y="257" font-size="12" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="' + (isNotPipe ? 'var(--accent)' : 'var(--text)') + '">' + (isNotPipe ? 'Shield: ' : 'Term B: ') + esc(cfg.pipeB.term) + '</text>' +
        '<text x="34" y="277" font-size="11.5" font-family="ui-monospace, Menlo, monospace" fill="var(--muted)">Docs: [' + cfg.pipeB.docs.join(', ') + ']</text>'
      );

      // Guide tracks into center Gate (x: 318..452, y: 138..242)
      svg.push(
        '<path d="M 188 117 C 250 117, 260 175, 318 175" fill="none" stroke="var(--line)" stroke-width="2"/>' +
        '<path d="M 188 263 C 250 263, 260 205, 318 205" fill="none" stroke="var(--line)" stroke-width="2"/>'
      );

      // Center Funnel Gate
      svg.push(
        '<rect x="318" y="138" width="134" height="104" rx="10" fill="var(--code)" stroke="var(--accent)" stroke-width="1.8"/>' +
        '<text x="385" y="182" font-size="15" font-weight="600" fill="var(--accent)" text-anchor="middle">' + esc(cfg.gateTitle) + '</text>' +
        '<text x="385" y="205" font-size="11" fill="var(--muted)" text-anchor="middle">' + esc(cfg.gateSub) + '</text>'
      );

      // Outgoing guide tracks to Right Doc Cards
      gateDocs.forEach(function (d) {
        var cy = docCardY(d.id) + 23;
        var willHit = cfg.passed.indexOf(d.id) !== -1;
        svg.push(
          '<path d="M 452 190 C 510 190, 520 ' + cy + ', 574 ' + cy + '" fill="none" stroke="' + (willHit && pOut > 0 ? 'var(--accent)' : 'var(--line)') + '" stroke-width="' + (willHit && pOut > 0 ? '1.8' : '1') + '" stroke-dasharray="' + (willHit ? 'none' : '3 3') + '" stroke-opacity="' + (willHit ? '0.8' : '0.45') + '"/>'
        );
      });

      // Right 5 Mini Document Cards
      gateDocs.forEach(function (d) {
        var dy = docCardY(d.id);
        var matched = gateDone && cfg.passed.indexOf(d.id) !== -1;
        var unhit = gateDone && !matched;
        svg.push(
          '<rect x="574" y="' + dy + '" width="224" height="46" rx="5" fill="' + (matched ? 'var(--code)' : 'var(--bg)') + '" stroke="' + (matched ? 'var(--accent)' : 'var(--line)') + '" stroke-width="' + (matched ? '1.8' : '1') + '"' + (unhit ? ' opacity="0.48"' : '') + '/>' +
          '<text x="586" y="' + (dy + 28) + '" font-size="11.5" font-weight="' + (matched ? '600' : '400') + '" font-family="ui-monospace, Menlo, monospace" fill="' + (matched ? 'var(--text)' : 'var(--muted)') + '">' + esc(d.label) + '</text>'
        );
      });

      // Animate Incoming Balls (Phase 1: 0 .. 0.48)
      if (prog < 0.52) {
        var t1 = easeInOutCubic(pIn);
        cfg.pipeA.docs.forEach(function (id, idx) {
          var adjT = clamp(t1 * 1.15 - idx * 0.07, 0, 1);
          var pt = bezierPoint({ x: 188, y: 117 }, { x: 250, y: 117 }, { x: 260, y: 175 }, { x: 318, y: 175 }, adjT);
          svg.push(
            '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="11" fill="var(--text)"/>' +
            '<text x="' + pt.x.toFixed(1) + '" y="' + (pt.y + 4).toFixed(1) + '" font-size="11" font-weight="600" fill="var(--bg)" text-anchor="middle">' + id + '</text>'
          );
        });
        cfg.pipeB.docs.forEach(function (id, idx) {
          var adjT = clamp(t1 * 1.15 - idx * 0.07, 0, 1);
          var pt = bezierPoint({ x: 188, y: 263 }, { x: 250, y: 263 }, { x: 260, y: 205 }, { x: 318, y: 205 }, adjT);
          svg.push(
            '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="11" fill="' + (isNotPipe ? 'var(--accent)' : 'var(--text)') + '"/>' +
            '<text x="' + pt.x.toFixed(1) + '" y="' + (pt.y + 4).toFixed(1) + '" font-size="11" font-weight="600" fill="var(--bg)" text-anchor="middle">' + id + '</text>'
          );
        });
      } else {
        // Phase 2: Passing balls fly out to matched Docs; blocked/bounced balls stay or bounce!
        var t2 = easeOutCubic(pOut);
        cfg.passed.forEach(function (id) {
          var cy = docCardY(id) + 23;
          var pt = bezierPoint({ x: 452, y: 190 }, { x: 510, y: 190 }, { x: 520, y: cy }, { x: 574, y: cy }, t2);
          svg.push(
            '<circle cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="11" fill="var(--accent)"/>' +
            '<text x="' + pt.x.toFixed(1) + '" y="' + (pt.y + 4).toFixed(1) + '" font-size="11" font-weight="600" fill="var(--bg)" text-anchor="middle">' + id + '</text>'
          );
        });

        // Blocked singletons in AND mode
        cfg.blockedA.forEach(function (id) {
          svg.push(
            '<g opacity="0.5">' +
              '<circle cx="302" cy="158" r="10" fill="var(--muted)"/>' +
              '<text x="302" y="162" font-size="10.5" fill="var(--bg)" text-anchor="middle">' + id + '</text>' +
              '<text x="278" y="142" font-size="10.5" fill="var(--muted)" text-anchor="end">单边词拦截</text>' +
            '</g>'
          );
        });
        cfg.blockedB.forEach(function (id) {
          svg.push(
            '<g opacity="0.5">' +
              '<circle cx="302" cy="222" r="10" fill="var(--muted)"/>' +
              '<text x="302" y="226" font-size="10.5" fill="var(--bg)" text-anchor="middle">' + id + '</text>' +
            '</g>'
          );
        });

        // Bounced ball in NOT mode!
        cfg.bounced.forEach(function (id) {
          var bx = 314 - 46 * t2;
          var by = 190 + 108 * t2 * t2;
          svg.push(
            '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="11" fill="var(--bg)" stroke="var(--accent)" stroke-width="1.8"/>' +
            '<text x="' + bx.toFixed(1) + '" y="' + (by + 4).toFixed(1) + '" font-size="11" font-weight="600" fill="var(--accent)" text-anchor="middle">' + id + '</text>' +
            '<text x="385" y="274" font-size="11" font-weight="600" fill="var(--accent)" text-anchor="middle">✗ Doc #3 bounced out by NOT!</text>'
          );
        });
      }

      svg.push('</svg>');
      stageEl.innerHTML = svg.join('');
    }

    function drawRulerMode(cfg, prog) {
      var p = easeOutCubic(prog);
      var svg = [];
      svg.push(
        '<svg class="fts5-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 380" role="img" aria-label="Word Position Distance Ruler" style="width:100%;min-width:600px;height:auto;display:block">'
      );
      svg.push('<rect x="1" y="1" width="818" height="378" rx="6" fill="var(--bg)" stroke="var(--line)"/>');
      svg.push(
        '<text x="24" y="28" font-size="13.5" font-weight="600" fill="var(--text)">Word Position Ruler · 词位置序号与距离卡尺</text>'
      );

      cfg.rows.forEach(function (row, rIdx) {
        var baseY = 92 + rIdx * 104;
        var brickW = 90;
        var gap = 8;
        var startX = 96;

        svg.push(
          '<text x="24" y="' + (baseY + 22) + '" font-size="12.5" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="' + (row.ok ? 'var(--accent)' : 'var(--muted)') + '">' + esc(row.doc) + '</text>'
        );

        row.tokens.forEach(function (tk, tIdx) {
          var bx = startX + tIdx * (brickW + gap);
          var isAnchor = tIdx === row.i1 || tIdx === row.i2;
          var isBetween =
            tIdx > Math.min(row.i1, row.i2) && tIdx < Math.max(row.i1, row.i2);

          var stroke = isAnchor ? (row.ok ? 'var(--accent)' : 'var(--text)') : 'var(--line)';
          var fill = isAnchor ? 'var(--code)' : (isBetween ? 'var(--bg)' : 'var(--bg)');

          svg.push(
            '<rect x="' + bx + '" y="' + baseY + '" width="' + brickW + '" height="34" rx="4" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (isAnchor ? '1.8' : '1') + '"/>' +
            '<text x="' + (bx + brickW / 2) + '" y="' + (baseY + 21) + '" font-size="11.5" font-family="ui-monospace, Menlo, monospace" fill="' + (isAnchor && row.ok ? 'var(--accent)' : 'var(--text)') + '" font-weight="' + (isAnchor ? '600' : '400') + '" text-anchor="middle">' + tIdx + ':' + esc(tk) + '</text>'
          );
        });

        // Animated Caliper Arc above the two target word bricks
        var leftIdx = Math.min(row.i1, row.i2);
        var rightIdx = Math.max(row.i1, row.i2);
        var x1 = startX + leftIdx * (brickW + gap) + brickW / 2;
        var x2 = startX + rightIdx * (brickW + gap) + brickW / 2;
        var curX2 = x1 + (x2 - x1) * p;
        var arcPeakY = baseY - 26;
        var col = row.ok ? 'var(--accent)' : 'var(--muted)';

        svg.push(
          '<path d="M ' + x1 + ' ' + baseY + ' Q ' + ((x1 + curX2) / 2).toFixed(1) + ' ' + arcPeakY + ' ' + curX2.toFixed(1) + ' ' + baseY + '" fill="none" stroke="' + col + '" stroke-width="1.8"' + (row.ok ? '' : ' stroke-dasharray="4 3"') + '/>'
        );

        if (p > 0.45) {
          var labelX = Math.max(220, (x1 + x2) / 2);
          svg.push(
            '<text x="' + labelX.toFixed(1) + '" y="' + (baseY - 18) + '" font-size="11.5" font-weight="600" fill="' + col + '" text-anchor="middle">' + esc(row.verdict) + '</text>'
          );
        }
      });

      svg.push('</svg>');
      stageEl.innerHTML = svg.join('');
    }

    function syncBtns() {
      for (var i = 0; i < modeBtns.length; i++) {
        var on = modeBtns[i].getAttribute('data-ql-mode') === mKey;
        modeBtns[i].classList.toggle('active', on);
        modeBtns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      sqlEl.textContent = modes[mKey].sql;
    }

    function playFlow() {
      stopAnim();
      syncBtns();
      var cfg = modes[mKey];

      if (isReducedMotion()) {
        finishedOnce = true;
        if (cfg.kind === 'gate') drawGateMode(cfg, 1);
        else drawRulerMode(cfg, 1);
        return;
      }

      finishedOnce = false;
      var dur = cfg.kind === 'gate' ? 1350 : 820;
      startTs = nowMs();
      function tick() {
        var p = clamp((nowMs() - startTs) / dur, 0, 1);
        if (cfg.kind === 'gate') drawGateMode(cfg, p);
        else drawRulerMode(cfg, p);
        if (p < 1) {
          animId = raf(tick);
        } else {
          animId = null;
          finishedOnce = true;
        }
      }
      animId = raf(tick);
    }

    container.addEventListener('click', function (e) {
      var mb = e.target.closest('[data-ql-mode]');
      if (mb) {
        mKey = mb.getAttribute('data-ql-mode');
        playFlow();
        return;
      }
      if (e.target.closest('[data-ql-play]')) {
        playFlow();
      }
    });

    playFlow();
    observeFirstView(container, function () {
      if (finishedOnce) playFlow();
    });
  }

  /* ==========================================================================
   * Module 4: #fts5-bm25-lab — Unified BM25 Visual Sandbox
   * Single SVG Canvas (viewBox="0 0 820 360") + 4 Core Sliders + rAF rank transitions
   * ========================================================================== */

  function initBm25Lab(container) {
    if (!container) return;

    var params = {
      k1: 1.2,
      idf: 2.2,
      b: 0.75,
      wTitle: 5.0
    };

    var avgdl = 120;
    var docs = [
      { key: 'A', name: 'Doc A · Short + Title Hit', sub: '12 words (title×1, body×1)', titleHits: 1, bodyHits: 1, len: 12 },
      { key: 'B', name: 'Doc B · Keyword Stuffing', sub: '120 words (body×15 repeats)', titleHits: 0, bodyHits: 15, len: 120 },
      { key: 'C', name: 'Doc C · Long Essay', sub: '800 words (body×2 hits)', titleHits: 0, bodyHits: 2, len: 800 }
    ];

    // Animated visual state for smooth bar & rank-slot lerping
    var animState = {
      A: { score: 0, y: 66 },
      B: { score: 0, y: 132 },
      C: { score: 0, y: 198 }
    };
    var animId = null;

    container.innerHTML =
      '<div class="fts5-widget fts5-canvas-widget fts5-bm25-widget">' +
        '<div class="fts5-svg-scroll" tabindex="0" role="region" aria-label="BM25 词频饱和曲线、三篇文档实时排名与 SQLite 负分数轴联动图">' +
          '<div data-bm-stage></div>' +
        '</div>' +
        '<div class="fts5-bm25-controls-grid">' +
          '<label class="fts5-slider-row">' +
            '<span class="fts5-slider-label"><code>k1</code> 重复上限 <small class="text-muted">(SQLite=1.2)</small>：<strong class="fts5-slider-val" data-bm-v="k1">1.2</strong></span>' +
            '<input class="fts5-range" type="range" min="0.2" max="3.0" step="0.1" value="1.2" data-bm-k="k1">' +
          '</label>' +
          '<label class="fts5-slider-row">' +
            '<span class="fts5-slider-label"><code>Rarity (IDF)</code> 词罕见度：<strong class="fts5-slider-val" data-bm-v="idf">2.2</strong></span>' +
            '<input class="fts5-range" type="range" min="0.3" max="4.0" step="0.1" value="2.2" data-bm-k="idf">' +
          '</label>' +
          '<label class="fts5-slider-row">' +
            '<span class="fts5-slider-label"><code>b</code> 长文稀释 <small class="text-muted">(SQLite=0.75)</small>：<strong class="fts5-slider-val" data-bm-v="b">0.75</strong></span>' +
            '<input class="fts5-range" type="range" min="0.0" max="1.0" step="0.05" value="0.75" data-bm-k="b">' +
          '</label>' +
          '<label class="fts5-slider-row">' +
            '<span class="fts5-slider-label"><code>Title Weight</code> 标题权重：<strong class="fts5-slider-val" data-bm-v="wTitle">5.0x</strong></span>' +
            '<input class="fts5-range" type="range" min="1.0" max="10.0" step="0.5" value="5.0" data-bm-k="wTitle">' +
          '</label>' +
        '</div>' +
      '</div>';

    var stageEl = container.querySelector('[data-bm-stage]');

    function computeTargets() {
      var list = docs.map(function (d) {
        var f = params.wTitle * d.titleHits + 1.0 * d.bodyHits;
        var denom = f + params.k1 * (1 - params.b + params.b * (d.len / avgdl));
        var posScore = params.idf * ((f * (params.k1 + 1)) / Math.max(0.001, denom));
        return { doc: d, score: posScore };
      });
      list.sort(function (a, b) { return b.score - a.score; });
      var targets = Object.create(null);
      list.forEach(function (item, rankIdx) {
        targets[item.doc.key] = {
          score: item.score,
          rank: rankIdx + 1,
          targetY: 64 + rankIdx * 66
        };
      });
      return { list: list, targets: targets };
    }

    function renderSvg(targetsObj) {
      var svg = [];
      svg.push(
        '<svg class="fts5-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 384" role="img" aria-label="BM25 Saturation Curve, 3-Doc Ranking, and SQLite Negative Score Axis" style="width:100%;min-width:600px;height:auto;display:block">'
      );
      svg.push('<rect x="1" y="1" width="818" height="382" rx="6" fill="var(--bg)" stroke="var(--line)"/>');
      svg.push('<line x1="346" y1="16" x2="346" y2="262" stroke="var(--line)" stroke-dasharray="4 4"/>');

      // === LEFT PANEL: TF Saturation Curve (x: 20..330, y: 20..258) ===
      svg.push('<text x="22" y="30" font-size="13" font-weight="600" fill="var(--text)">1. TF Saturation · 词频边际递减</text>');

      var cL = 44;
      var cR = 326;
      var cT = 48;
      var cB = 234;
      var cW = cR - cL;
      var cH = cB - cT;
      var maxTF = 16;
      var maxGain = 4.3;

      function sx(tf) { return cL + (tf / maxTF) * cW; }
      function sy(g) { return cB - (clamp(g, 0, maxGain) / maxGain) * cH; }
      function tfGain(tf) { return tf === 0 ? 0 : (tf * (params.k1 + 1)) / (tf + params.k1); }

      svg.push(
        '<line x1="' + cL + '" y1="' + cB + '" x2="' + cR + '" y2="' + cB + '" stroke="var(--line)"/>' +
        '<line x1="' + cL + '" y1="' + cT + '" x2="' + cL + '" y2="' + cB + '" stroke="var(--line)"/>'
      );

      var ceilVal = params.k1 + 1;
      var ceilY = sy(ceilVal);
      svg.push(
        '<line x1="' + cL + '" y1="' + ceilY.toFixed(1) + '" x2="' + cR + '" y2="' + ceilY.toFixed(1) + '" stroke="var(--muted)" stroke-dasharray="3 3"/>' +
        '<text x="' + cR + '" y="' + Math.max(cT + 10, ceilY - 5).toFixed(1) + '" font-size="10.5" fill="var(--muted)" text-anchor="end">Ceiling k1+1 = ' + ceilVal.toFixed(1) + 'x</text>'
      );

      var pts = [];
      for (var t = 0; t <= maxTF; t += 0.5) {
        pts.push(sx(t).toFixed(1) + ',' + sy(tfGain(t)).toFixed(1));
      }
      svg.push('<polyline fill="none" stroke="var(--accent)" stroke-width="2.2" points="' + pts.join(' ') + '"/>');

      // 3 key markers on curve: 1 hit, 2 hits, 15 hits (spam) — positioned without overlap
      var m1 = { x: sx(1), y: sy(tfGain(1)), g: tfGain(1) };
      var m2 = { x: sx(2), y: sy(tfGain(2)), g: tfGain(2) };
      var m15 = { x: sx(15), y: sy(tfGain(15)), g: tfGain(15) };

      svg.push(
        '<circle cx="' + m1.x.toFixed(1) + '" cy="' + m1.y.toFixed(1) + '" r="4" fill="var(--text)"/>' +
        '<text x="' + (m1.x + 8).toFixed(1) + '" y="' + Math.min(cB - 6, m1.y + 15).toFixed(1) + '" font-size="10.5" fill="var(--text)">1 hit (1.0x)</text>' +

        '<circle cx="' + m2.x.toFixed(1) + '" cy="' + m2.y.toFixed(1) + '" r="4" fill="var(--text)"/>' +
        '<text x="' + (m2.x + 6).toFixed(1) + '" y="' + Math.max(cT + 12, m2.y - 8).toFixed(1) + '" font-size="10.5" fill="var(--text)">2 hits (' + m2.g.toFixed(2) + 'x)</text>' +

        '<circle cx="' + m15.x.toFixed(1) + '" cy="' + m15.y.toFixed(1) + '" r="4.8" fill="var(--accent)"/>' +
        '<text x="' + (m15.x - 4).toFixed(1) + '" y="' + Math.min(cB - 8, m15.y + 16).toFixed(1) + '" font-size="10.5" font-weight="600" fill="var(--accent)" text-anchor="end">15x spam (' + m15.g.toFixed(2) + 'x)</text>'
      );

      svg.push(
        '<text x="' + cL + '" y="252" font-size="10.5" fill="var(--muted)">TF=0</text>' +
        '<text x="' + cR + '" y="252" font-size="10.5" fill="var(--muted)" text-anchor="end">16 repeats</text>'
      );

      // === RIGHT PANEL: 3 Candidate Docs Live Bar Competition (x: 364..800) ===
      svg.push('<text x="366" y="30" font-size="13" font-weight="600" fill="var(--text)">2. Live Doc Ranking · 三篇文档实时竞技</text>');

      var maxBarScore = 15.0;
      var barMaxW = 246;

      docs.forEach(function (d) {
        var st = animState[d.key];
        var tg = targetsObj.targets[d.key];
        var isWinner = tg.rank === 1;
        var y = st.y;
        var w = clamp((st.score / maxBarScore) * barMaxW, 6, barMaxW);

        svg.push(
          '<rect x="366" y="' + y.toFixed(1) + '" width="432" height="54" rx="5" fill="' + (isWinner ? 'var(--code)' : 'var(--bg)') + '" stroke="' + (isWinner ? 'var(--accent)' : 'var(--line)') + '" stroke-width="' + (isWinner ? '1.8' : '1') + '"/>' +
          '<text x="378" y="' + (y + 20).toFixed(1) + '" font-size="12" font-weight="600" fill="' + (isWinner ? 'var(--accent)' : 'var(--text)') + '">#' + tg.rank + '  ' + esc(d.name) + '</text>' +
          '<text x="788" y="' + (y + 20).toFixed(1) + '" font-size="11" fill="var(--muted)" text-anchor="end">' + esc(d.sub) + '</text>' +
          '<rect x="378" y="' + (y + 31).toFixed(1) + '" width="' + barMaxW + '" height="11" rx="3" fill="var(--bg)" stroke="var(--line)"/>' +
          '<rect x="378" y="' + (y + 31).toFixed(1) + '" width="' + w.toFixed(1) + '" height="11" rx="3" fill="' + (isWinner ? 'var(--accent)' : 'var(--text)') + '"/>' +
          '<text x="788" y="' + (y + 41).toFixed(1) + '" font-size="11.5" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="' + (isWinner ? 'var(--accent)' : 'var(--text)') + '" text-anchor="end">+' + st.score.toFixed(2) + ' → bm25: -' + st.score.toFixed(2) + '</text>'
        );
      });

      // === BOTTOM BAR: SQLite × (-1) Negative Score Axis (y: 270..380) ===
      svg.push('<line x1="22" y1="268" x2="798" y2="268" stroke="var(--line)"/>');
      svg.push(
        '<text x="22" y="286" font-size="12" font-weight="600" fill="var(--accent)">3. × (-1) SQLite bm25() Negative Axis · 越负排越前（配合默认 ORDER BY ASC 升序）</text>'
      );

      var axL = 92;
      var axR = 752;
      var axY = 332;
      var minNeg = -15.0;

      function mapNeg(negVal) {
        var v = clamp(negVal, minNeg, 0);
        return axL + ((v - minNeg) / (0 - minNeg)) * (axR - axL);
      }

      // Endpoint ticks placed strictly outside [axL..axR] so they never share x-space with doc labels
      svg.push(
        '<line x1="' + axL + '" y1="' + axY + '" x2="' + axR + '" y2="' + axY + '" stroke="var(--text)" stroke-width="1.5"/>' +
        '<line x1="' + axL + '" y1="' + (axY - 4) + '" x2="' + axL + '" y2="' + (axY + 4) + '" stroke="var(--accent)" stroke-width="1.5"/>' +
        '<line x1="' + axR + '" y1="' + (axY - 4) + '" x2="' + axR + '" y2="' + (axY + 4) + '" stroke="var(--muted)" stroke-width="1.5"/>' +
        '<text x="' + (axL - 8) + '" y="' + (axY + 4) + '" font-size="10.5" font-weight="600" fill="var(--accent)" text-anchor="end">-15.0 (#1)</text>' +
        '<text x="' + (axR + 8) + '" y="' + (axY + 4) + '" font-size="10.5" fill="var(--muted)" text-anchor="start">0.0</text>'
      );

      // 3 dedicated vertical label tracks (#1 above axis, #2 row-1 below axis, #3 row-2 below axis)
      var trackYs = [312, 354, 373];
      var tickEnds = [316, 343, 362];

      targetsObj.list.forEach(function (item, idx) {
        var neg = -animState[item.doc.key].score;
        var cx = mapNeg(neg);
        var isFirst = idx === 0;
        var ly = trackYs[idx] || 373;
        var ty = tickEnds[idx] || 362;
        var lx = clamp(cx, axL + 52, axR - 52);
        var col = isFirst ? 'var(--accent)' : 'var(--text)';

        svg.push(
          '<line x1="' + cx.toFixed(1) + '" y1="' + (idx === 0 ? axY - 5 : axY + 5) + '" x2="' + cx.toFixed(1) + '" y2="' + ty + '" stroke="' + col + '" stroke-width="1" stroke-dasharray="2 2" stroke-opacity="0.7"/>' +
          '<circle cx="' + cx.toFixed(1) + '" cy="' + axY + '" r="' + (isFirst ? '5.8' : '4.4') + '" fill="' + col + '"/>' +
          '<text x="' + lx.toFixed(1) + '" y="' + ly + '" font-size="11" font-weight="' + (isFirst ? '600' : '400') + '" font-family="ui-monospace, Menlo, monospace" fill="' + col + '" text-anchor="middle">Doc ' + item.doc.key + ' (' + neg.toFixed(2) + ')</text>'
        );
      });

      svg.push('</svg>');
      stageEl.innerHTML = svg.join('');
    }

    function syncReadouts() {
      container.querySelector('[data-bm-v="k1"]').textContent = params.k1.toFixed(1);
      container.querySelector('[data-bm-v="idf"]').textContent = params.idf.toFixed(1);
      container.querySelector('[data-bm-v="b"]').textContent = params.b.toFixed(2);
      container.querySelector('[data-bm-v="wTitle"]').textContent = params.wTitle.toFixed(1) + 'x';
    }

    function animateToTargets(immediate) {
      syncReadouts();
      var computed = computeTargets();

      if (immediate || isReducedMotion()) {
        if (animId !== null) { caf(animId); animId = null; }
        docs.forEach(function (d) {
          animState[d.key].score = computed.targets[d.key].score;
          animState[d.key].y = computed.targets[d.key].targetY;
        });
        renderSvg(computed);
        return;
      }

      if (animId !== null) caf(animId);

      function step() {
        var settled = true;
        var fresh = computeTargets();
        docs.forEach(function (d) {
          var cur = animState[d.key];
          var tg = fresh.targets[d.key];
          var ds = tg.score - cur.score;
          var dy = tg.targetY - cur.y;
          if (Math.abs(ds) > 0.008 || Math.abs(dy) > 0.4) {
            settled = false;
            cur.score += ds * 0.24;
            cur.y += dy * 0.24;
          } else {
            cur.score = tg.score;
            cur.y = tg.targetY;
          }
        });
        renderSvg(fresh);
        if (!settled) {
          animId = raf(step);
        } else {
          animId = null;
        }
      }
      animId = raf(step);
    }

    container.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-bm-k');
      if (!k) return;
      params[k] = parseFloat(e.target.value);
      animateToTargets(false);
    });

    animateToTargets(true);
  }

  /* ==========================================================================
   * Module 5: #fts5-anim-merge — Animated Segment Compaction (viewBox="0 0 820 300")
   * Blocks drop onto shelf, Tombstone stamps deleted doc, Optimize fuses into 1 B-Tree
   * ========================================================================== */

  function initAnimMerge(container) {
    if (!container) return;

    var blocks = [];
    var nextDocNum = 4;
    var nextSegNum = 3;
    var deletedDoc1 = false;
    var animId = null;
    var lastSql = '';

    function stopAnim() {
      if (animId !== null) {
        caf(animId);
        animId = null;
      }
    }

    function initBlocks() {
      stopAnim();
      blocks = [
        { id: 1, kind: 'seg', title: 'Seg 1', docs: ['#1', '#2'], merged: false, dropProg: 1 },
        { id: 2, kind: 'seg', title: 'Seg 2', docs: ['#3'], merged: false, dropProg: 1 }
      ];
      nextDocNum = 4;
      nextSegNum = 3;
      deletedDoc1 = false;
      lastSql = "-- Append-only Level-0 segments: fast writes without mutating older trees";
    }

    container.innerHTML =
      '<div class="fts5-widget fts5-canvas-widget fts5-merge-widget">' +
        '<div class="viz-controls fts5-controls">' +
          '<button type="button" class="fts5-btn" data-mg-act="insert">+ Insert Doc</button>' +
          '<button type="button" class="fts5-btn" data-mg-act="delete">× Delete Doc #1</button>' +
          '<button type="button" class="fts5-btn active" data-mg-act="optimize">⚡ Optimize (Merge)</button>' +
          '<button type="button" class="fts5-btn" data-mg-act="reset">↺ Reset</button>' +
        '</div>' +
        '<div class="fts5-svg-scroll" tabindex="0" role="region" aria-label="FTS5 Segment B-Tree 积木追加、墓碑标记与聚拢合并动画画布">' +
          '<div data-mg-stage></div>' +
        '</div>' +
        '<pre class="fts5-sql fts5-sql-single"><code data-mg-sql></code></pre>' +
      '</div>';

    var stageEl = container.querySelector('[data-mg-stage]');
    var sqlEl = container.querySelector('[data-mg-sql]');
    var insBtn = container.querySelector('[data-mg-act="insert"]');
    var delBtn = container.querySelector('[data-mg-act="delete"]');
    var optBtn = container.querySelector('[data-mg-act="optimize"]');

    function syncBtns(merging) {
      var isSingleMerged = blocks.length === 1 && blocks[0].merged && !deletedDoc1;
      insBtn.disabled = !!merging || blocks.length >= 5;
      var hasDoc1 = blocks.some(function (b) { return b.docs && b.docs.indexOf('#1') !== -1; });
      delBtn.disabled = !!merging || deletedDoc1 || !hasDoc1 || blocks.length >= 5;
      optBtn.disabled = !!merging || isSingleMerged;
      sqlEl.textContent = lastSql;
    }

    function computeSlotX(idx, count, cardW, gap) {
      var totalW = count * cardW + Math.max(0, count - 1) * gap;
      var left = (820 - totalW) / 2;
      return left + idx * (cardW + gap);
    }

    function drawShelf(mergeProg) {
      var isMerging = typeof mergeProg === 'number';
      var count = blocks.length;
      var singleMerged = count === 1 && blocks[0].merged;
      var cardW = singleMerged ? 280 : Math.min(156, Math.floor((756 - (count - 1) * 14) / Math.max(1, count)));
      var gap = 14;
      var shelfY = 64;
      var centerTargetX = (820 - 240) / 2;

      var svg = [];
      svg.push(
        '<svg class="fts5-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 300" role="img" aria-label="FTS5 Segment Compaction Shelf" style="width:100%;min-width:600px;height:auto;display:block">'
      );
      svg.push('<rect x="1" y="1" width="818" height="298" rx="6" fill="var(--bg)" stroke="var(--line)"/>');

      var statusLabel = singleMerged
        ? '1 Merged B-Tree · 1 道直线一次查完（零墓碑开销）'
        : count + ' Separate Segments · 查询需分叉扫 ' + count + ' 块并过滤墓碑';
      svg.push(
        '<text x="24" y="28" font-size="13.5" font-weight="600" fill="var(--text)">Segment B-Tree Shelf · 索引积木书架</text>' +
        '<text x="796" y="28" font-size="12" fill="' + (singleMerged ? 'var(--accent)' : 'var(--muted)') + '" font-weight="' + (singleMerged ? '600' : '400') + '" text-anchor="end">' + esc(statusLabel) + '</text>'
      );

      // Shelf baseline plank
      svg.push('<line x1="40" y1="184" x2="780" y2="184" stroke="var(--line)" stroke-width="2"/>');

      var blockCenters = [];

      blocks.forEach(function (b, idx) {
        var baseX = computeSlotX(idx, count, cardW, gap);
        var x = isMerging
          ? baseX + (centerTargetX + (240 - cardW) / 2 - baseX) * easeInOutCubic(mergeProg)
          : baseX;
        var dropOffset = (1 - easeOutCubic(b.dropProg)) * -48;
        var y = shelfY + dropOffset;
        var op = isMerging && b.kind === 'tomb'
          ? (1 - mergeProg).toFixed(2)
          : easeOutCubic(b.dropProg).toFixed(2);

        blockCenters.push(x + cardW / 2);

        var isTomb = b.kind === 'tomb';
        var stroke = b.merged || isTomb ? 'var(--accent)' : 'var(--text)';

        svg.push('<g opacity="' + op + '">');
        svg.push(
          '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + cardW + '" height="116" rx="6" fill="var(--bg)" stroke="' + stroke + '" stroke-width="' + (b.merged ? '2' : '1.4') + '"' + (isTomb ? ' stroke-dasharray="4 3"' : '') + '/>' +
          '<rect x="' + (x + 1).toFixed(1) + '" y="' + (y + 1).toFixed(1) + '" width="' + (cardW - 2) + '" height="28" rx="5" fill="var(--code)"/>' +
          '<text x="' + (x + cardW / 2).toFixed(1) + '" y="' + (y + 19).toFixed(1) + '" font-size="12" font-weight="600" fill="' + (b.merged || isTomb ? 'var(--accent)' : 'var(--text)') + '" text-anchor="middle">' + esc(b.title) + '</text>'
        );

        if (isTomb) {
          svg.push(
            '<text x="' + (x + cardW / 2).toFixed(1) + '" y="' + (y + 62).toFixed(1) + '" font-size="12.5" font-weight="600" font-family="ui-monospace, Menlo, monospace" fill="var(--accent)" text-anchor="middle">-Doc #1</text>' +
            '<text x="' + (x + cardW / 2).toFixed(1) + '" y="' + (y + 84).toFixed(1) + '" font-size="10.5" fill="var(--muted)" text-anchor="middle">作废印章</text>'
          );
        } else {
          var docLine = b.docs.map(function (dTag) {
            var isStruck = dTag === '#1' && deletedDoc1;
            return isStruck
              ? '<tspan fill="var(--muted)" text-decoration="line-through">Doc ' + dTag + '</tspan>'
              : '<tspan fill="var(--text)">Doc ' + dTag + '</tspan>';
          }).join(', ');

          svg.push(
            '<text x="' + (x + cardW / 2).toFixed(1) + '" y="' + (y + 64).toFixed(1) + '" font-size="11.5" font-weight="600" font-family="ui-monospace, Menlo, monospace" text-anchor="middle">' + docLine + '</text>' +
            '<text x="' + (x + cardW / 2).toFixed(1) + '" y="' + (y + 92).toFixed(1) + '" font-size="10.5" fill="var(--muted)" text-anchor="middle">' +
              (b.merged ? '紧凑有序合订本' : 'Immutable 追加块') +
            '</text>'
          );
        }
        svg.push('</g>');
      });

      // Bottom Query Read Laser Lines (y: 256 -> y: 184)
      var qBoxX = 330;
      var qBoxY = 248;
      var qCenterX = 410;

      blockCenters.forEach(function (cx) {
        svg.push(
          '<line x1="' + qCenterX + '" y1="' + qBoxY + '" x2="' + cx.toFixed(1) + '" y2="184" stroke="' + (singleMerged ? 'var(--accent)' : 'var(--muted)') + '" stroke-width="' + (singleMerged ? '2.4' : '1.4') + '"' + (singleMerged ? '' : ' stroke-dasharray="4 3"') + '/>'
        );
      });

      svg.push(
        '<rect x="' + qBoxX + '" y="' + qBoxY + '" width="160" height="34" rx="17" fill="var(--code)" stroke="' + (singleMerged ? 'var(--accent)' : 'var(--text)') + '" stroke-width="1.5"/>' +
        '<text x="' + qCenterX + '" y="' + (qBoxY + 21) + '" font-size="12" font-weight="600" fill="' + (singleMerged ? 'var(--accent)' : 'var(--text)') + '" text-anchor="middle">' +
          (singleMerged ? '⚡ Query: 1 Direct Hit' : 'Query: Scan ' + count + ' Blocks') +
        '</text>'
      );

      svg.push('</svg>');
      stageEl.innerHTML = svg.join('');
    }

    function animateNewBlock(newBlock) {
      stopAnim();
      blocks.push(newBlock);
      syncBtns(false);

      if (isReducedMotion()) {
        newBlock.dropProg = 1;
        drawShelf();
        return;
      }

      newBlock.dropProg = 0;
      var t0 = nowMs();
      function step() {
        var p = clamp((nowMs() - t0) / 380, 0, 1);
        newBlock.dropProg = p;
        drawShelf();
        if (p < 1) {
          animId = raf(step);
        } else {
          animId = null;
        }
      }
      animId = raf(step);
    }

    function animateOptimize() {
      stopAnim();
      lastSql = "INSERT INTO docs(docs) VALUES('optimize'); -- Merges all segments & purges tombstones";
      syncBtns(true);

      function finishMerge() {
        var surviving = [];
        blocks.forEach(function (b) {
          if (b.kind === 'seg') {
            b.docs.forEach(function (d) {
              if (!(d === '#1' && deletedDoc1) && surviving.indexOf(d) === -1) {
                surviving.push(d);
              }
            });
          }
        });
        deletedDoc1 = false;
        blocks = [
          {
            id: nextSegNum++,
            kind: 'seg',
            title: 'Merged B-Tree',
            docs: surviving.length ? surviving : ['(empty)'],
            merged: true,
            dropProg: 1
          }
        ];
        syncBtns(false);
        drawShelf();
      }

      if (isReducedMotion()) {
        finishMerge();
        return;
      }

      var t0 = nowMs();
      function step() {
        var p = clamp((nowMs() - t0) / 620, 0, 1);
        drawShelf(p);
        if (p < 1) {
          animId = raf(step);
        } else {
          animId = null;
          finishMerge();
        }
      }
      animId = raf(step);
    }

    container.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-mg-act]');
      if (!btn || btn.disabled) return;
      var act = btn.getAttribute('data-mg-act');

      if (act === 'insert') {
        var docTag = '#' + nextDocNum++;
        // If current shelf had 1 Merged B-Tree, keep it as Seg on left while appending new Seg on right
        if (blocks.length === 1 && blocks[0].merged) {
          blocks[0].merged = false;
          blocks[0].title = 'Merged L1';
        }
        lastSql = "INSERT INTO docs(rowid, body) VALUES (" + docTag.slice(1) + ", 'new note text');";
        animateNewBlock({
          id: nextSegNum,
          kind: 'seg',
          title: 'Seg ' + nextSegNum++,
          docs: [docTag],
          merged: false,
          dropProg: 0
        });
      } else if (act === 'delete') {
        deletedDoc1 = true;
        if (blocks.length === 1 && blocks[0].merged) {
          blocks[0].merged = false;
        }
        lastSql = 'DELETE FROM docs WHERE rowid = 1; -- Writes lightweight tombstone without rewriting Seg 1';
        animateNewBlock({
          id: nextSegNum++,
          kind: 'tomb',
          title: 'Tombstone',
          docs: [],
          merged: false,
          dropProg: 0
        });
      } else if (act === 'optimize') {
        animateOptimize();
      } else if (act === 'reset') {
        initBlocks();
        syncBtns(false);
        drawShelf();
      }
    });

    initBlocks();
    syncBtns(false);
    drawShelf();
  }

  /* ==========================================================================
   * Module 6: #fts5-quiz — Retrieval Practice (5 Questions × Exact 16-Char Options)
   * ========================================================================== */

  var QUIZ_QUESTIONS = [
    {
      q: '在十万条笔记中检索关键词时，FTS5 倒排索引比普通表 LIKE 模糊扫描快的核心原因是什么？',
      options: [
        '把所有正文压缩进内存从而减小体积',
        '先查词典定位再按倒排链表直达文档',
        '自动开启多线程并行扫描每一行数据',
        '跳过语法解析直接按序读取磁盘扇区'
      ],
      correct: 1,
      whyEach: [
        'FTS5 索引依然存储在 SQLite 磁盘影子表中，并非靠把整表塞进内存加速。',
        '正确！FTS5 预先建好“词条 → 篇号与词位置”有序词典与倒排链表，查询时直接跳到命中文档，完全不碰无关行。',
        'SQLite 单条查询在同一连接内单线程执行，并非靠多线程全表暴力扫描。',
        '任何 SQL 都要经过正常的语法解析与虚拟表游标接口，不会裸读磁盘扇区。'
      ]
    },
    {
      q: '在 FTS5 中启用内置 trigram（三字符滑窗）分词器检索中文时，下列哪项符合真实运行表现？',
      options: [
        '按照内置现代汉语词典切分双字词语',
        '满三字子串能命中而少于三字无词项',
        '必须先手动插入空格才能切分长句子',
        '只能匹配句首前缀无法检索句子中间'
      ],
      correct: 1,
      whyEach: [
        'SQLite 并未内置中文词库；trigram 是机械地按每连续 3 个字符滑动切窗。',
        '正确！3 字及以上中文会被拆成连续三元组短语精准 MATCH；1~2 字词因不足 3 字符产出 0 个词项，MATCH 会返回空，需用 LIKE 触发扫描兜底。',
        '需要手动插空格的是默认 unicode61 分词器；trigram 不依赖空格就能切分连续长句。',
        'trigram 专为任意位置子串匹配设计，句子开头、中间或末尾的三字及以上片段都能命中。'
      ]
    },
    {
      q: '在 FTS5 的 MATCH 全文查询语法中，关于空格、双引号短语与布尔运算符，哪项说法正确？',
      options: [
        '空格默认代表逻辑或只需命中任意词',
        '小写布尔词也会被当作逻辑运算符用',
        '双引号要求词项按原顺序且紧邻出现',
        '星号写在词首即可利用索引查后缀词'
      ],
      correct: 2,
      whyEach: [
        '空格隔开多个词在 FTS5 中代表隐式逻辑与（AND），要求这些词全部出现。',
        'AND、OR、NOT、NEAR 必须全大写！小写的 and 或 or 会被当成普通英文单词去检索。',
        '正确！双引号把内部切出的多个词项组成精确短语（Phrase），要求它们在文档同一列中按原顺序紧挨着出现。',
        '前缀星号 * 只能放在词尾（如 token*），写在词首或双引号里面都不会触发后缀索引。'
      ]
    },
    {
      q: '调用 SQLite 内置 bm25() 函数给全文检索结果打分时，为什么相关性越高的文档得分反而越负？',
      options: [
        '因为对数函数在所有词频下恒为负数',
        '因为词频超过饱和阈值后会倒扣分数',
        '配合默认升序排列让最相关排第一行',
        '因为篇幅越短的文档会被扣除基准分'
      ],
      correct: 2,
      whyEach: [
        '罕见词的 IDF 对数为正数，即使超过半数文档的高频词也会被 SQLite 截断保底为 +0.000001，不会变负。',
        '词频饱和（k1 = 1.2）只会让加分增速趋近上限 k1 + 1，绝不会因为出现次数多而倒扣分。',
        '正确！标准 BM25 原本是正数且越大越相关；SQLite 故意在最前面乘以 -1，使写 ORDER BY bm25(tbl) 默认 ASC 升序就能把最相关的文档排在第一条。',
        '篇幅越短的文档（在同样命中次数下）密度更高、相关性更强，反而会获得更负（排名更靠前）的优待。'
      ]
    },
    {
      q: '用 content 参数把 FTS5 设为外部内容表绑定业务主表后，主表增删改数据时索引会怎样？',
      options: [
        '引擎自动监听主表并实时同步倒排表',
        '需建触发器或手动写入命令保持同步',
        '每次查询时自动全表重扫无需建索引',
        '主表一旦启用外部绑定便禁止再修改'
      ],
      correct: 1,
      whyEach: [
        'SQLite 不会自动监听外部主表变更；若不配置同步逻辑，主表改了而倒排索引不改会导致数据错位。',
        '正确！外部内容表省去了原文重复存储，但必须由开发者在主表上建立 AFTER INSERT / DELETE / UPDATE 触发器（或手动写入 delete 与 rebuild 命令）来同步倒排索引。',
        '外部内容表依然维护完整的磁盘倒排索引树，只是在需要回表取 highlight 原文时才按 rowid 去主表读取。',
        '业务主表完全可以正常增删改，只要配合同步触发器即可安全维护索引一致性。'
      ]
    }
  ];

  function initQuiz(container) {
    if (!container) return;

    var answers = Object.create(null);
    var keys = ['A', 'B', 'C', 'D'];

    function countCorrect() {
      var s = 0;
      QUIZ_QUESTIONS.forEach(function (q, qi) {
        if (answers[qi] === q.correct) s++;
      });
      return s;
    }

    function render() {
      var answeredCount = Object.keys(answers).length;
      var score = countCorrect();

      container.innerHTML =
        '<div class="fts5-widget fts5-quiz-widget">' +
          '<div class="fts5-quiz-list">' +
            QUIZ_QUESTIONS.map(function (item, qi) {
              var picked = typeof answers[qi] === 'number' ? answers[qi] : -1;
              var hasAnswered = picked !== -1;
              var isRight = picked === item.correct;

              return (
                '<article class="fts5-quiz-item" data-quiz-q="' + qi + '">' +
                  '<h4 class="fts5-quiz-q">' + (qi + 1) + '. ' + esc(item.q) + '</h4>' +
                  '<div class="fts5-quiz-options">' +
                    item.options.map(function (opt, oi) {
                      var cls = 'fts5-btn fts5-quiz-opt';
                      if (hasAnswered) {
                        if (oi === item.correct) cls += ' is-correct';
                        else if (oi === picked) cls += ' is-wrong';
                      }
                      if (oi === picked) cls += ' active is-selected';
                      return (
                        '<button type="button" class="' + cls + '" data-q-idx="' + qi + '" data-o-idx="' + oi + '" aria-pressed="' + (oi === picked ? 'true' : 'false') + '">' +
                          '<span class="fts5-quiz-key">' + keys[oi] + '</span>' +
                          '<span class="fts5-quiz-text">' + esc(opt) + '</span>' +
                        '</button>'
                      );
                    }).join('') +
                  '</div>' +
                  '<div class="fts5-quiz-feedback' + (hasAnswered ? (isRight ? ' is-correct' : ' is-wrong') : '') + '" role="status" aria-live="polite"' + (hasAnswered ? '' : ' hidden') + '>' +
                    (hasAnswered
                      ? '<strong>' + (isRight ? '✓ 回答正确：' : '× 再想一步（正确项为 ' + keys[item.correct] + '）：') + '</strong>' +
                        esc(item.whyEach[picked]) +
                        (!isRight ? ' ' + esc(item.whyEach[item.correct]) : '')
                      : '') +
                  '</div>' +
                '</article>'
              );
            }).join('') +
          '</div>' +
          '<div class="fts5-quiz-footer">' +
            '<div class="fts5-quiz-score" aria-live="polite">' +
              '当前进度：已答 <strong>' + answeredCount + ' / ' + QUIZ_QUESTIONS.length + '</strong> 题 · 正确 <strong>' + score + ' / ' + QUIZ_QUESTIONS.length + '</strong>' +
            '</div>' +
            '<button type="button" class="fts5-btn fts5-quiz-reset" data-quiz-reset>重新作答</button>' +
          '</div>' +
        '</div>';
    }

    container.addEventListener('click', function (e) {
      var optBtn = e.target.closest('[data-q-idx]');
      if (optBtn) {
        var qi = parseInt(optBtn.getAttribute('data-q-idx'), 10);
        var oi = parseInt(optBtn.getAttribute('data-o-idx'), 10);
        answers[qi] = oi;
        render();
        return;
      }
      var rstBtn = e.target.closest('[data-quiz-reset]');
      if (rstBtn) {
        answers = Object.create(null);
        render();
      }
    });

    render();
  }

  /* ==========================================================================
   * Auto-mount all modules on DOM ready
   * ========================================================================== */

  function mountAll() {
    initFloatingToc();
    initAnimScan(document.getElementById('fts5-anim-scan'));
    initTokenizerLab(document.getElementById('fts5-tokenizer-lab'));
    initQueryLab(document.getElementById('fts5-query-lab'));
    initBm25Lab(document.getElementById('fts5-bm25-lab'));
    initAnimMerge(document.getElementById('fts5-anim-merge'));
    initQuiz(document.getElementById('fts5-quiz'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountAll);
  } else {
    mountAll();
  }
})();
