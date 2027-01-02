/* 송쌤과학 가상실험실 — 공용 동작 (모든 화면이 이 파일 하나를 쓴다)
   설계서 §5: 테마 · 링크 복사 · QR 창 · NEW · 시트 연동 · 첫 화면 찾기 · 단원 화면 단계 표시
   페이지마다 window.SS = {grade, unit, unitName, known:[slug], hubs:[slug], units:{id:[학년, 이름, 실험 수, 밝은 색, 어두운 색]}}
   첫 화면에는 window.SS_LABS = [{t:제목, g:"중2", u:1, n:단원 이름, c:[밝은, 어두운], url, d:"YYYY-MM-DD", s:slug}] */
(function () {
  'use strict';
  var d = document, root = d.documentElement, SS = window.SS || {};
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || d).querySelectorAll(s)); }
  var SHEET = 'https://docs.google.com/spreadsheets/d/1QVuEU-SQoX_kEvTFFNW0c2B90sMOy5M5n-QU0SjRMiU/';
  var SHEET_GID = '0';
  var reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var I_OUT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';
  var KIND = { '실험': 'k-lab', '탐구': 'k-inq', '게임': 'k-game', '퀴즈': 'k-game', '학습': 'k-study' };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function fmtDate(s) { return s ? +s.slice(0, 4) + '.' + +s.slice(5, 7) + '.' + +s.slice(8, 10) + '.' : ''; }

  /* ── 1. 테마: <head>의 인라인 스크립트가 처음 값을 정하고, 여기서는 단추·시스템 설정·다른 탭을 따른다 ── */
  function savedTheme() { var t; try { t = localStorage.getItem('ss-theme'); } catch (e) {} return t === 'light' || t === 'dark' ? t : null; }
  var themeBtn = $('#themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = t;
    try { localStorage.setItem('ss-theme', t); } catch (e) {}
  });
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    var onScheme = function (e) { if (!savedTheme()) root.dataset.theme = e.matches ? 'dark' : 'light'; };
    if (mq.addEventListener) mq.addEventListener('change', onScheme); else if (mq.addListener) mq.addListener(onScheme);
  }
  window.addEventListener('storage', function (e) {
    if (e.key === 'ss-theme' && (e.newValue === 'light' || e.newValue === 'dark')) root.dataset.theme = e.newValue;
  });

  /* ── 2. 알림 · 링크 복사 ── */
  var toast = $('#toast'), toastTimer;
  function say(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 1800);
  }
  var dlg = $('#qrDlg');
  function copy(url) {
    function fallback() {
      var host = dlg && dlg.open ? dlg : d.body, back = d.activeElement, ok = false;
      var ta = d.createElement('textarea');
      ta.value = url; ta.setAttribute('readonly', ''); ta.setAttribute('aria-hidden', 'true');
      ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
      host.appendChild(ta); ta.select();
      try { ok = d.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (back && back.focus) back.focus();
      say(ok ? '링크를 복사했어요' : '복사하지 못했어요');
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(function () { say('링크를 복사했어요'); }, fallback);
    } else fallback();
  }

  /* ── 3. QR 창: 라이브러리는 처음 열 때만 불러온다 ── */
  var qrLib = null, qrUrl = '', qrCopyText = '', lastFocus = null;
  function loadQR() {
    if (qrLib) return qrLib;
    qrLib = new Promise(function (ok, fail) {
      var s = d.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
      s.onload = function () { if (window.qrcode) ok(window.qrcode); else { qrLib = null; fail(); } };
      s.onerror = function () { qrLib = null; s.remove(); fail(); };
      d.head.appendChild(s);
    });
    return qrLib;
  }
  function restoreFocus() {
    var f = lastFocus;
    lastFocus = null;
    if (f && f.focus && d.contains(f)) f.focus();
  }
  /* show: 보이는 주소·복사할 주소(짧은 주소). QR은 늘 실제 주소(url)로 그린다 — 한글 주소는 QR 라이브러리가 바이트로 못 바꾼다 */
  function openQR(title, url, show) {
    if (!dlg) return;
    if (!dlg.open) lastFocus = d.activeElement;
    qrUrl = url;
    qrCopyText = show || url;
    $('#qrTitle').textContent = title;
    $('#qrUrl').textContent = show ? show.replace(/^https?:\/\//, '') : url;
    var box = $('#qrBox');
    box.innerHTML = '';
    loadQR().then(function (qrcode) {
      if (qrUrl !== url) return;
      var q = qrcode(0, 'M');
      q.addData(url);
      q.make();
      box.innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
      var svg = $('svg', box);
      if (svg) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', title + ' QR 코드'); }
    }, function () {
      box.innerHTML = '<span class="qr-fail">QR을 불러오지 못했어요.<br>아래 링크를 복사해 주세요.</span>';
    });
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    var c = $('#qrClose');
    if (c) c.focus();
  }
  function closeQR() {
    if (!dlg) return;
    if (dlg.close && dlg.open && dlg.showModal) dlg.close();   /* close 이벤트에서 초점을 돌려준다 */
    else { dlg.removeAttribute('open'); restoreFocus(); }
  }
  if (dlg) {
    dlg.addEventListener('close', restoreFocus);
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); closeQR(); return; }
      if (e.key !== 'Tab') return;
      /* 초점 가두기: 창 안의 단추 사이만 돈다 */
      var f = $$('button:not([disabled]), a[href], input, [tabindex]:not([tabindex="-1"])', dlg)
        .filter(function (el) { return el.getClientRects().length > 0; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1], a = d.activeElement;
      if (e.shiftKey && (a === first || !dlg.contains(a))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (a === last || !dlg.contains(a))) { e.preventDefault(); first.focus(); }
    });
    dlg.addEventListener('click', function (e) {    /* 바깥(배경)을 누르면 닫기 */
      if (e.target !== dlg) return;
      var r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeQR();
    });
    var qc = $('#qrClose'), qy = $('#qrCopy');
    if (qc) qc.addEventListener('click', closeQR);
    if (qy) qy.addEventListener('click', function () { copy(qrCopyText || qrUrl); });
  }
  var share = $('#shareHub');
  if (share) share.addEventListener('click', function () {
    openQR(share.getAttribute('data-title') || d.title, share.getAttribute('data-url') || location.href.split('#')[0], share.getAttribute('data-show'));
  });
  d.addEventListener('click', function (e) {          /* 주소 복사 단추(첫 화면 사이트 주소) */
    var b = e.target.closest && e.target.closest('[data-copy-url]');
    if (b) { e.preventDefault(); copy(b.getAttribute('data-copy-url')); }
  });
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.lab [data-act]');
    if (!b) return;
    e.preventDefault();
    var lab = b.closest('.lab');
    if (b.getAttribute('data-act') === 'copy') copy(lab.getAttribute('data-url'));
    else openQR(lab.getAttribute('data-title'), lab.getAttribute('data-url'));
  });

  /* ── 4. NEW: 공개일이 오늘부터 30일 안 ── */
  function within30(s) {
    var t = Date.parse(s + 'T00:00:00+09:00'), n = Date.now();
    return !isNaN(t) && n - t >= 0 && n - t <= 30 * 864e5;
  }
  function markNew() {
    $$('.lab[data-date]').forEach(function (el) {
      var f = $('.flag.new', el);
      if (f) f.hidden = !within30(el.getAttribute('data-date'));
    });
  }
  markNew();

  /* ── 7. 단원 화면: 보고 있는 단계 표시, 가로 띠 위치 맞추기 ── */
  var tabs = {}, io = null;
  function showTab(a) {
    var p = a.parentNode;
    if (p.scrollWidth <= p.clientWidth + 1) return;
    var pr = p.getBoundingClientRect(), ar = a.getBoundingClientRect();
    if (ar.left < pr.left + 8 || ar.right > pr.right - 8) {
      var left = p.scrollLeft + ar.left - pr.left - 12;
      if (p.scrollTo) p.scrollTo({ left: left, behavior: reduceMotion ? 'auto' : 'smooth' }); else p.scrollLeft = left;
    }
  }
  $$('.stage-tab').forEach(function (a) { tabs[a.getAttribute('href').slice(1)] = a; });
  if ('IntersectionObserver' in window && $('.stage-tabs')) {
    io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting || !tabs[en.target.id]) return;
        Object.keys(tabs).forEach(function (k) { tabs[k].classList.toggle('on', k === en.target.id); });
        showTab(tabs[en.target.id]);
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    $$('.stage[id]').forEach(function (s) { if (!s.hidden) io.observe(s); });
  }
  var railList = $('.rail-list'), railCur = railList && $('.rail-item[aria-current]', railList);
  function fitRail() {
    if (!railCur || railList.scrollWidth <= railList.clientWidth + 1) return;
    var pr = railList.getBoundingClientRect(), cr = railCur.getBoundingClientRect();
    if (cr.left < pr.left || cr.right > pr.right) railList.scrollLeft += cr.left - pr.left - 16;
  }
  fitRail();
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitRail);

  /* ── 6. 첫 화면 찾기 ── */
  var input = $('#finderInput'), flist = $('#finderList'), flabel = $('#finderLabel');
  function key(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  function byDate(a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; }
  function itemHTML(x) {
    return '<li><a class="find-item uc" style="--ul:' + esc(x.c[0]) + ';--ud:' + esc(x.c[1]) + '" href="' + esc(x.url) +
      '" target="_blank" rel="noopener"><span class="unit-chip">' + esc(x.g) + ' · ' + x.u + '단원</span><span class="find-title">' +
      esc(x.t) + '</span><span class="find-date">' + fmtDate(x.d) + '</span><span class="sr"> (새 창)</span></a></li>';
  }
  function renderFinder() {
    if (!input || !flist || !window.SS_LABS) return;
    var q = key(input.value), all = window.SS_LABS.slice();
    if (!q) {
      all.sort(byDate);
      flabel.innerHTML = '<span>최근에 올라온 실험</span>';
      flist.innerHTML = all.slice(0, 4).map(itemHTML).join('');
      return;
    }
    var hit = all.filter(function (x) { return key(x.t + x.n + x.g).indexOf(q) >= 0; });
    flabel.innerHTML = '<span>찾은 실험 ' + hit.length + '개</span>' + (hit.length > 8 ? '<span>앞의 8개</span>' : '');
    flist.innerHTML = hit.length ? hit.slice(0, 8).map(itemHTML).join('')
      : '<li class="find-empty">「' + esc(input.value.trim()) + '」에 맞는 실험이 없어요. 다른 낱말로 찾아보세요.</li>';
  }
  if (input) {
    input.addEventListener('input', renderFinder); input.addEventListener('search', renderFinder);
    /* ?q=낱말 로 열면 찾기 칸을 채워 둔다 (교사용 실험실의 「학생에게 보내기」가 검색어를 넘길 때) */
    var q0 = '';
    try { q0 = new URLSearchParams(location.search).get('q') || ''; } catch (e) {}
    if (q0) { input.value = q0; renderFinder(); }
  }

  /* ── 5. 시트 연동: 링크 모음 시트의 「제작중」·편집일을 따르고, 시트에만 있는 실험을 보여 준다.
        단원은 번호가 아니라 학년 + 단원 이름으로 맞춘다(중3 운동과 에너지가 시트에는 「5.운동과 에너지」).
        8초 안에 못 읽으면 빌드할 때 넣은 값 그대로. ── */
  function parseCSV(t) {
    var rows = [], row = [], f = '', q = false, i, c;
    for (i = 0; i < t.length; i++) {
      c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function pad(n) { n = +n; return (n < 10 ? '0' : '') + n; }
  function normName(s) { return String(s || '').replace(/^\s*\d+\s*[.)]?\s*/, '').replace(/[\s·⋅ㆍ•‧・]/g, '').toLowerCase(); }
  /* 시트 칸은 자리가 아니라 칸 이름으로 찾는다 — 칸이 늘거나 순서가 바뀌어도 읽힌다 */
  function sheetCols(rows){
    var h = (rows[0] || []).map(function(x){ return String(x).replace(/\s/g, ''); });
    var at = [/^학년/, /^단원/, /^실험명/, /^주소/, /^편집일/].map(function(re, i){
      for (var k = 0; k < h.length; k++) if (re.test(h[k])) return k;
      return i;
    });
    return rows.slice(1).map(function(r){ return at.map(function(k){ return r[k]; }); });
  }
  function sheetRows(text) {
    var out = [];
    sheetCols(parseCSV(text.replace(/^﻿/, ''))).forEach(function (r) {
      var m = /github\.io\/([^\/?#\s]+)/.exec(r[3] || '');
      if (!m) return;
      var dd = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(r[4] || '');
      out.push({
        slug: m[1].toLowerCase(), wip: /제작\s*중/.test(r[2] || ''), date: dd ? dd[1] + '-' + pad(dd[2]) + '-' + pad(dd[3]) : '',
        grade: (r[0] || '').trim(), uname: normName(r[1]), title: (r[2] || '').trim(), url: (r[3] || '').trim().replace(/\/+$/, '/')
      });
    });
    return out.length ? out : null;
  }
  function cleanTitle(t) {
    return t.replace(/[(\[]?\s*제작\s*중\s*[)\]]?/g, ' ').replace(/[_\s]+V\d+\s*$/i, '').replace(/^[★☆]\s*/, '').replace(/\s+/g, ' ').trim();
  }
  function guessKind(t) {
    return /게임|놀이/.test(t) ? '게임' : /퀴즈/.test(t) ? '퀴즈' : /학습|외워|암기|문제\s*풀이/.test(t) ? '학습' : /탐구|관측|모형/.test(t) ? '탐구' : '실험';
  }
  var UNITS = SS.units || {}, byName = {}, known = SS.known || [], hubs = SS.hubs || [];
  Object.keys(UNITS).forEach(function (id) { byName[UNITS[id][0] + '|' + normName(UNITS[id][1])] = id; });

  /* 새 실험 페이지의 머리말만 읽어 설명(og:description)과 og:image를 가져온다 */
  function labMeta(url, el) {
    if (!window.TextDecoder || !window.DOMParser || !window.fetch) return;
    fetch(url).then(function (res) {
      if (!res.ok || !res.body) throw new Error(res.status);
      var rd = res.body.getReader(), dec = new TextDecoder(), h = '';
      return (function pump() {
        return rd.read().then(function (x) {
          if (x.value) h += dec.decode(x.value, { stream: true });
          var end = h.search(/<\/head\s*>|<body[\s>]/i);
          if (x.done || end >= 0 || h.length > 300000) { rd.cancel().catch(function () {}); return end >= 0 ? h.slice(0, end) : h; }
          return pump();
        });
      })();
    }).then(function (head) {
      var doc = new DOMParser().parseFromString(head, 'text/html');
      function meta(sel) { var m = doc.querySelector(sel); return m ? (m.getAttribute('content') || '').trim() : ''; }
      var desc = (meta('meta[property="og:description"]') || meta('meta[name="description"]')).replace(/^(중학교\s*)?(과학\s*)?\[[^\]]*\]\s*/, '');
      if (desc) $('.lab-body p', el).textContent = desc;
      var src = meta('meta[property="og:image"]');
      if (src) {
        var im = new Image();
        im.alt = el.getAttribute('data-title') + ' 실험 화면'; im.width = 960; im.height = 600; im.decoding = 'async';
        im.onload = function () { var ph = $('.shot-ph', el); if (ph) ph.replaceWith(im); };
        im.src = new URL(src, url).href;
      }
    }).catch(function () {});
  }

  function setCount(id, n) {
    $$('[data-count="' + id + '"]').forEach(function (el) {
      el.textContent = /\d/.test(el.textContent) ? el.textContent.replace(/\d+/, n) : String(n);
    });
  }
  function updateCounts(extra) {
    if (!Object.keys(extra).length) return;
    var gsum = {}, all = 0;
    Object.keys(UNITS).forEach(function (id) {
      var n = UNITS[id][2] + (extra[id] || 0), g = id.split('-')[0];
      gsum[g] = (gsum[g] || 0) + n;
      all += n;
      if (!extra[id]) return;
      setCount(id, n);
      $$('.ucell[data-unit="' + id + '"]').forEach(function (c) {      /* 준비 중이던 단원 칸 */
        var chip = $('.soon-chip', c);
        if (chip) { var s = d.createElement('span'); s.className = 'ucell-count'; s.setAttribute('data-count', id); s.textContent = '실험 ' + n; chip.replaceWith(s); }
        c.classList.remove('is-soon');
        c.setAttribute('aria-label', (c.getAttribute('aria-label') || '').replace(/(준비 중|가상실험 \d+개)$/, '가상실험 ' + n + '개'));
      });
      $$('.rail-meta[data-count="' + id + '"]').forEach(function (m) { var it = m.closest('.rail-item'); if (it) it.classList.remove('is-soon'); });
      $$('.unit-row[data-unit="' + id + '"]').forEach(function (row) {
        var chip = $('.unit-row-meta .soon-chip', row);
        if (chip) { var s = d.createElement('span'); s.className = 'num'; s.setAttribute('data-count', id); s.textContent = '가상실험 ' + n + '개'; chip.replaceWith(s); }
        row.classList.remove('is-soon');
      });
    });
    Object.keys(gsum).forEach(function (g) { setCount(g, gsum[g]); });
    setCount('all', all);
  }
  function addFresh(mine) {
    var sec = $('#fresh'), grid = $('#freshGrid'), tpl = $('#freshCard');
    if (!mine.length || !sec || !grid || !tpl || !tpl.content) return;
    mine.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    var one = mine.length === 1;
    grid.classList.toggle('one', one);
    grid.innerHTML = '';
    mine.forEach(function (r) {
      var el = tpl.content.firstElementChild.cloneNode(true), title = cleanTitle(r.title), kind = guessKind(title);
      if (one) el.classList.add('featured');
      el.setAttribute('data-url', r.url); el.setAttribute('data-slug', r.slug);
      el.setAttribute('data-title', title); el.setAttribute('data-date', r.date);
      $('.shot-bar span', el).textContent = r.url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      $('.shot-ph b', el).textContent = title;
      var k = $('.kind', el);
      k.textContent = kind; k.classList.add(KIND[kind]);
      if (r.wip) { var w = d.createElement('span'); w.className = 'flag wip'; w.textContent = '제작중'; k.after(w); }
      var v = /[_\s]V(\d+)\s*$/i.exec(r.title);
      if (v) { var f = d.createElement('span'); f.className = 'flag'; f.textContent = 'V' + v[1]; $('.flag.new', el).before(f); }
      var a = $('h3 a', el);
      a.href = r.url; $('span', a).textContent = title;
      $('.date', el).textContent = r.date ? fmtDate(r.date) + ' 공개' : '';
      $('[data-act="copy"]', el).setAttribute('aria-label', title + ' 링크 복사');
      $('[data-act="qr"]', el).setAttribute('aria-label', title + ' QR 코드 보기');
      grid.appendChild(el);
      labMeta(r.url, el);
    });
    sec.hidden = false;
    var nav = $('.stage-tabs');
    if (nav && !tabs.fresh) {
      var st = d.createElement('a');
      st.className = 'stage-tab'; st.href = '#fresh';
      st.innerHTML = $('#fresh .cell svg').outerHTML + '새 실험<small>' + mine.length + '</small>';
      nav.insertBefore(st, nav.firstChild);
      tabs.fresh = st;
    }
    if (io) io.observe(sec);
  }
  function addMini(fresh) {        /* 학년 화면: 단원 줄에 실험 바로 열기 */
    fresh.forEach(function (r) {
      var row = $('.unit-row[data-unit="' + r.unitId + '"]');
      if (!row) return;
      var body = $('.unit-row-body', row), list = $('.mini-labs', body);
      if (!list) {
        body.innerHTML = '<p class="mini-label">실험 바로 열기</p><div class="mini-labs"></div>';
        list = $('.mini-labs', body);
        var go = $('.unit-go', row);
        if (go && go.firstChild && go.firstChild.nodeType === 3) {
          go.firstChild.nodeValue = '단원 열기 ';
          go.setAttribute('aria-label', (go.getAttribute('aria-label') || '').replace('다룰 내용 보기', '단원 열기'));
        }
      }
      var title = cleanTitle(r.title), kind = guessKind(title), a = d.createElement('a');
      a.className = 'mini-lab'; a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
      a.innerHTML = '<span class="kind ' + KIND[kind] + '">' + kind + '</span><span></span>' + I_OUT + '<span class="sr"> (새 창)</span>';
      a.children[1].textContent = title;
      list.appendChild(a);
    });
  }
  function homeLabs(map, fresh) {  /* 첫 화면: 찾기 목록에 날짜를 고치고 시트에만 있는 실험을 더한다 */
    var L = window.SS_LABS;
    L.forEach(function (x) { var r = map[x.s]; if (r && r.date) x.d = r.date; });
    fresh.forEach(function (r) {
      if (L.some(function (x) { return x.s === r.slug; })) return;
      var u = UNITS[r.unitId];
      L.push({ t: cleanTitle(r.title), g: u[0], u: +r.unitId.split('-')[1], n: u[1], c: [u[3], u[4]], url: r.url, d: r.date, s: r.slug });
    });
    renderFinder();
  }
  function applySheet(rows) {
    var map = {};
    rows.forEach(function (r) { map[r.slug] = r; });
    $$('.lab[data-slug]').forEach(function (el) {    /* 이미 카드가 있는 실험 */
      var r = map[el.getAttribute('data-slug')];
      if (!r) return;
      var wip = $('.flag.wip', el);
      if (r.wip && !wip) { wip = d.createElement('span'); wip.className = 'flag wip'; wip.textContent = '제작중'; $('.kind', el).after(wip); }
      else if (!r.wip && wip) wip.remove();
      if (r.date) { el.setAttribute('data-date', r.date); var dt = $('.date', el); if (dt) dt.textContent = fmtDate(r.date) + ' 공개'; }
    });
    var extra = {}, fresh = [];                     /* 시트에만 있는 실험 */
    rows.forEach(function (r) {
      if (!r.url || known.indexOf(r.slug) >= 0 || hubs.indexOf(r.slug) >= 0 || /모음\s*사이트/.test(r.title)) return;
      var id = byName[r.grade + '|' + r.uname];
      if (!id) return;
      r.unitId = id;
      extra[id] = (extra[id] || 0) + 1;
      fresh.push(r);
    });
    updateCounts(extra);
    if (SS.unit) addFresh(fresh.filter(function (r) { return r.unitId === SS.unit; }));
    else if (SS.grade) addMini(fresh);
    if (window.SS_LABS) homeLabs(map, fresh);
    markNew();
    var note = $('#wipNotice');
    if (note) note.hidden = !$('.lab .flag.wip');
    var latest = $('#latestDate');
    if (latest) {
      var max = $$('.lab[data-date]').reduce(function (a, el) { var v = el.getAttribute('data-date'); return v > a ? v : a; }, '');
      if (max) latest.textContent = +max.slice(5, 7) + '.' + +max.slice(8, 10);
    }
  }
  function loadSheet(urls) {
    if (!urls.length || !window.fetch) return;
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, 8000);
    fetch(urls[0], { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (res) { if (!res.ok) throw new Error(res.status); return res.text(); })
      .then(function (text) { var rows = sheetRows(text); if (!rows) throw new Error('empty'); return rows; })
      .then(function (rows) {
        clearTimeout(timer);
        try { applySheet(rows); } catch (e) { if (window.console) console.warn('시트 연동', e); }
      }, function () { clearTimeout(timer); loadSheet(urls.slice(1)); });
  }
  if (SS.units) loadSheet([SHEET + 'export?format=csv&gid=' + SHEET_GID, SHEET + 'gviz/tq?tqx=out:csv&gid=' + SHEET_GID]);
})();
