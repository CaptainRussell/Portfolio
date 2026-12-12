/* engine.js: runs the ADS presentation.
 *
 * The shell (section bar, progress strips, cross-fades, the section sweep, Previous/Next, keys, speaker view)
 * follows the Card-Shuffle Cipher defense deck, so the two talks look and drive the same. Slides come from
 * deck.js. A slide is HTML on a 1920 x 1080 stage plus a list of steps, one per click: a step shows the
 * elements marked data-s="n", sets the caption, and may run a function. Slides that show the tool itself put
 * the real ADS pages in a window on the slide (a "screen"); a screen stays alive across slides, so the one
 * analysis run carries on from slide to slide, and its functions click and point inside the real pages.
 */
(function () {
  'use strict';
  const D = window.DECK;
  const slides = D.slides;
  const params = new URLSearchParams(location.search);
  const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const strip = (h) => String(h || '').replace(/<[^>]+>/g, '');
  const stepsOf = (i) => Math.max(1, (slides[i].steps || []).length);

  // the parts of the talk, numbered like the divider slides
  const parts = [];
  slides.forEach((s, i) => {
    const last = parts[parts.length - 1];
    if (last && last.name === s.part) { last.slides.push(i); return; }
    parts.push({ name: s.part, slides: [i] });
  });
  let n = 0;
  for (const p of parts) {
    const d = p.slides.find((i) => slides[i].kind === 'section');
    p.num = d == null ? 0 : ++n;
    p.long = d == null ? p.name : strip(slides[d].title);
    p.short = p.name;
  }
  const partOf = (i) => parts.findIndex((p) => p.slides.includes(i));
  const mmss = (t) => { t = Math.max(0, Math.round(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

  const body = document.body, $ = (id) => document.getElementById(id);
  if (params.has('script')) { printableScript(); return; }

  // ---------------------------------------------------------------- stage
  const frame = $('frame'), layer = $('screens'), nav = $('nav');
  const BAR_H = 52;
  function fit() {
    const top = body.classList.contains('bar-docked') ? BAR_H : 0;
    const k = Math.min(innerWidth / 1920, (innerHeight - top) / 1080);
    for (const el of [frame, layer]) { el.style.top = `${top + (innerHeight - top) / 2}px`; el.style.transform = `translate(-50%, -50%) scale(${k})`; }
    document.querySelectorAll('.ghost').forEach((g) => { g.style.top = frame.style.top; g.style.transform = frame.style.transform; });
    const left = (innerWidth - 1920 * k) / 2, ftop = top + (innerHeight - top - 1080 * k) / 2;
    nav.style.right = `${Math.max(6, innerWidth - (left + 1904 * k))}px`;
    nav.style.bottom = `${Math.max(6, innerHeight - (ftop + 1057 * k))}px`;
    nav.style.fontSize = `${Math.max(11, Math.min(16, 16 * k / 0.95))}px`;
  }
  addEventListener('resize', fit);

  // ---------------------------------------------------------------- screens (the live tool)
  const screens = {};
  function screen(id) {
    if (screens[id]) return screens[id];
    const def = D.screens[id];
    const win = document.createElement('div');
    win.className = 'scr';
    win.innerHTML = `<div class="wait">Loading the tool…</div><div class="ptr"><i></i><svg viewBox="0 0 24 24"><path d="M4 2l15 9-6.5 1.6L16 20l-3 1.4-3.4-7.3L4 18z" fill="#fff" stroke="#1A1A1A" stroke-width="1.4" stroke-linejoin="round"/></svg></div>` + (def.tag ? `<div class="tag">${esc(def.tag)}</div>` : '');
    const fr = document.createElement('iframe');
    fr.title = def.title || 'The Artifact Disagreement Scorer';
    fr.style.width = `${def.vw}px`; fr.style.height = `${def.vh}px`;
    fr.setAttribute('tabindex', '-1');
    win.prepend(fr);
    layer.appendChild(win);
    const W = 1776, H = 880;
    const s = { id, def, box: win, fr, vw: def.vw, vh: def.vh, cur: null, data: {} };
    s.fitScale = Math.min(W / def.vw, H / def.vh);
    const arm = () => {
      s.ready = new Promise((res) => {
        fr.addEventListener('load', () => {
          try { win.querySelector('.wait').remove(); } catch (e) { /* already gone */ }
          if (def.onload) def.onload(s);
          res(s);
        }, { once: true });
      });
    };
    arm();
    // start the page over (the analysis slide does this, so it always opens on a fresh drop zone)
    s.reload = () => { s.data = {}; arm(); fr.src = def.src + (def.src.includes('?') ? '&' : '?') + 'r=' + Date.now(); };
    fr.addEventListener('error', () => { win.querySelector('.wait').textContent = 'The tool did not load.'; });
    try { fr.src = def.src; } catch (e) { /* file:// */ }
    if (location.protocol === 'file:') win.querySelector('.wait').innerHTML = 'The live tool needs the deck to be opened from the website<br>(captainrussell.github.io/Portfolio/projects/ads/slides/).';
    // camera: show region r = {x, y, w, h} of the page (CSS px) in the window
    s.cam = (r, instant) => {
      r = r || { x: 0, y: 0, w: def.vw, h: def.vh };
      const k = Math.min(W / r.w, H / r.h);
      const tx = (W - r.w * k) / 2 - r.x * k, ty = (H - r.h * k) / 2 - r.y * k;
      s.k = k; s.tx = tx; s.ty = ty;
      if (instant) { fr.style.transition = 'none'; void fr.offsetWidth; }
      fr.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`;
      if (instant) { void fr.offsetWidth; fr.style.transition = ''; }
    };
    s.fit = (instant) => s.cam(null, instant);
    s.fit(true);
    // where an element (in this page, or in a page framed inside it) sits on the page, in the page's CSS px
    s.rect = (el) => {
      let r = el.getBoundingClientRect(), x = r.left, y = r.top;
      let w = el.ownerDocument.defaultView;
      while (w && w.frameElement && w !== fr.contentWindow) {
        const fr2 = w.frameElement.getBoundingClientRect();
        x += fr2.left; y += fr2.top; w = w.parent;
      }
      return { x, y, w: r.width, h: r.height };
    };
    s.camEl = (el, pad, opts) => {
      if (!el) return false;
      opts = opts || {};
      const r = s.rect(el), p = pad == null ? 24 : pad;
      if (r.w < 4 || r.h < 4) return false;   // not drawn yet: keep the camera where it is
      let box = { x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p };
      const maxK = opts.max || 2.2, minW = W / maxK, minH = H / maxK;
      if (box.w < minW) { box.x -= (minW - box.w) / 2; box.w = minW; }
      if (box.h < minH) { box.y -= (minH - box.h) / 2; box.h = minH; }
      // never frame past the page's edges (the window would show empty space)
      if (box.w <= def.vw) box.x = Math.max(0, Math.min(box.x, def.vw - box.w));
      if (box.h <= def.vh) box.y = Math.max(0, Math.min(box.y, def.vh - box.h));
      s.cam(box);
      return true;
    };
    // the pointer: glides to an element, then clicks it if asked
    const ptr = win.querySelector('.ptr');
    s.point = (el, opts) => new Promise((res) => {
      opts = opts || {};
      if (!el) { res(); return; }
      const r = s.rect(el), k = s.k, x = s.tx + (r.x + r.w * (opts.fx == null ? 0.5 : opts.fx)) * k, y = s.ty + (r.y + r.h * (opts.fy == null ? 0.5 : opts.fy)) * k;
      if (!ptr.classList.contains('on')) { ptr.style.transition = 'none'; ptr.style.left = `${x + 160}px`; ptr.style.top = `${y + 120}px`; void ptr.offsetWidth; ptr.style.transition = ''; }
      ptr.classList.add('on');
      ptr.style.left = `${x}px`; ptr.style.top = `${y}px`;
      setTimeout(() => {
        if (opts.hover) fire(el, 'mouseover');
        if (opts.click) { ptr.classList.remove('click'); void ptr.offsetWidth; ptr.classList.add('click'); fire(el, 'click'); }
        res();
      }, opts.fast ? 0 : 850);
    });
    s.hidePtr = () => ptr.classList.remove('on');
    s.doc = () => fr.contentDocument;
    s.win = () => fr.contentWindow;
    return (screens[id] = s);
  }
  function fire(el, type) {
    const w = el.ownerDocument.defaultView;
    const E = type === 'click' || type.startsWith('mouse') ? w.MouseEvent : w.Event;
    el.dispatchEvent(new E(type, { bubbles: true, cancelable: true, view: w }));
  }
  function showScreen(id) {
    const was = id && screens[id] && screens[id].box.classList.contains('on');
    for (const k of Object.keys(screens)) screens[k].box.classList.toggle('on', k === id);
    if (id) { const s = screen(id); if (!was) { s.hidePtr(); s.fit(true); } s.box.classList.add('on'); return s; }
    return null;
  }
  // screens load ahead of their slides, so the tool is ready when its slide comes up
  function preload(i) {
    for (let j = i; j < Math.min(slides.length, i + 4); j++) if (slides[j].screen) screen(slides[j].screen);
  }

  // ---------------------------------------------------------------- progress strips
  function makeStrip(host, count, kind) {
    const el = document.createElement('div');
    el.className = 'strip ' + kind;
    el.setAttribute('aria-hidden', 'true');
    for (let k = 0; k < count; k++) el.appendChild(document.createElement('i')).appendChild(document.createElement('b'));
    host.appendChild(el);
    return el;
  }
  function paintStrip(el, s) { if (el) el.querySelectorAll('b').forEach((b, k) => { b.style.width = k <= s ? '100%' : '0'; }); }
  // the playing step fills as it plays (like the cipher deck): a quick reveal fills in 0.6 s; a step with dur fills
  // toward the end over that time and finishes when the slide calls c.done(); a manual step is filled by c.progress(f)
  let fillSeg = null;
  function stepFill(k, fast) {
    fillSeg = null;
    if (!stepsStrip) return;
    const bs = [...stepsStrip.querySelectorAll('b')];
    bs.forEach((b, i) => { b.style.transition = 'none'; b.style.width = i < k ? '100%' : '0'; });
    const b = bs[k];
    if (!b) return;
    const st = (slides[idx].steps || [])[k] || {};
    fillSeg = { b, idx, k, done: false };
    if (fast) { b.style.width = '100%'; fillSeg.done = true; return; }
    void b.offsetWidth;
    if (st.manual) return;
    b.style.transition = `width ${st.dur || 600}ms ${st.dur ? 'cubic-bezier(.2,.6,.4,1)' : 'linear'}`;
    b.style.width = st.dur ? '92%' : '100%';
    if (!st.dur) fillSeg.done = true;
  }
  function fillTo(i, k, f) {
    const g = fillSeg;
    if (!g || g.done || g.idx !== i || g.k !== k) return;
    f = Math.max(0, Math.min(1, f));
    if (f < 1 && parseFloat(g.b.style.width) >= f * 100) return;   // never runs backward
    g.b.style.transition = `width ${f >= 1 ? 300 : 260}ms linear`;
    g.b.style.width = f * 100 + '%';
    if (f >= 1) g.done = true;
  }
  function partStrip(i) {
    const p = parts[partOf(i)], el = makeStrip(frame, p.slides.length, 'part');
    el.querySelectorAll('i').forEach((seg, k) => seg.classList.toggle('anim', stepsOf(p.slides[k]) > 1));
    paintStrip(el, p.slides.indexOf(i));
  }

  // ---------------------------------------------------------------- slides
  let idx = 0, step = 0, stepsStrip = null, timerStart = null, timerAcc = 0, live = null;
  const FADE_MS = 400, SWEEP_MS = 1900, calm = matchMedia('(prefers-reduced-motion: reduce)');
  function sectionSweep(ghost, dir) {
    const band = document.createElement('div');
    band.className = 'sweep';
    band.setAttribute('aria-hidden', 'true');
    const pt = parts[partOf(idx)];   // the band names the part you are entering
    band.innerHTML = `<i></i><b><span>${pt.num ? `<em>${pt.num}</em>` : ''}${esc(pt.long)}</span></b><i></i>`;
    frame.parentNode.appendChild(band);
    const at = (k) => `translateX(${k * 135}%) skewX(-14deg)`;
    band.animate([{ transform: at(-dir), offset: 0, easing: 'cubic-bezier(.25, .7, .35, 1)' }, { transform: at(0), offset: 0.42 },
      { transform: at(0), offset: 0.58, easing: 'cubic-bezier(.65, 0, .75, .3)' }, { transform: at(dir), offset: 1 }], { duration: SWEEP_MS }).onfinish = () => band.remove();
    setTimeout(() => ghost.remove(), SWEEP_MS / 2);
  }
  function build(spec) {
    frame.innerHTML = '';
    frame.className = spec.kind === 'content' ? '' : 'paper';
    let h = '';
    if (spec.kind === 'content') h += `<div class="t-title">${spec.title}</div>`;
    if (spec.kind === 'section') h += `<div class="sec-num">${spec.num}</div><div class="sec-title">${spec.title}</div>${spec.line ? `<div class="sec-line">${spec.line}</div>` : ''}`;
    h += spec.html || '';
    // no caption band on the slides (Captain Russell, 12 Dec 2026: the captions are his talking points; they show in the speaker view)
    frame.insertAdjacentHTML('beforeend', h);
  }
  function setCap(k, instant) {
    const st = (slides[idx].steps || [])[k], cap = frame.querySelector('.cap');
    if (!cap || !st || !st.cap) return;
    const put = () => { cap.querySelector('.ch').innerHTML = st.cap[0] || ''; cap.querySelector('.cb').innerHTML = st.cap[1] || ''; cap.classList.remove('swap'); };
    if (instant || !cap.querySelector('.ch').innerHTML) { put(); return; }
    cap.classList.add('swap'); setTimeout(put, 260);
  }
  // live captions: a slide can change its caption while a step runs (the analysis replay does)
  function liveCap(head, text) {
    const cap = frame.querySelector('.cap');
    if (!cap) return;
    const ch = cap.querySelector('.ch');
    if (ch.innerHTML === head) return;
    cap.classList.add('swap');
    setTimeout(() => { ch.innerHTML = head; cap.querySelector('.cb').innerHTML = text; cap.classList.remove('swap'); }, 260);
  }
  function ctx(fast) {
    const spec = slides[idx], i0 = idx, k0 = step;
    return { fast, frame, step, scr: spec.screen ? screen(spec.screen) : null, cap: liveCap, $: (sel) => frame.querySelector(sel), $$: (sel) => [...frame.querySelectorAll(sel)],
      live: (fn) => { live = fn; }, progress: (f) => fillTo(i0, k0, f), done: () => fillTo(i0, k0, 1) };
  }
  function applyStep(k, fast) {
    step = k;
    frame.querySelectorAll('[data-s]').forEach((el) => el.classList.toggle('on', +el.dataset.s <= k));
    frame.querySelectorAll('[data-hide]').forEach((el) => el.classList.toggle('off', +el.dataset.hide <= k));
    setCap(k, fast);
    stepFill(k, fast || calm.matches);
    const st = (slides[idx].steps || [])[k];
    if (st && st.go) { try { st.go(ctx(fast)); } catch (e) { console.error(e); } }
    sync();
  }
  function show(i, mode) {
    const from = idx;
    idx = Math.max(0, Math.min(slides.length - 1, i));
    live = null;
    document.querySelectorAll('.ghost, .sweep').forEach((g) => g.remove());
    const moving = frame.firstChild && from !== idx && !calm.matches;
    const fade = moving && partOf(from) === partOf(idx), sweep = moving && !fade && Math.abs(idx - from) === 1;
    const ghost = fade || sweep ? frame.cloneNode(true) : null;
    const spec = slides[idx];
    getSelection().removeAllRanges();
    build(spec);
    partStrip(idx);
    stepsStrip = stepsOf(idx) > 1 ? makeStrip(frame, stepsOf(idx), 'steps') : null;
    const scr = showScreen(spec.screen || null);
    if (spec.enter) { try { spec.enter(Object.assign(ctx(true), { mode })); } catch (e) { console.error(e); } }
    const target = mode === 'end' ? stepsOf(idx) - 1 : 0;
    // land on a step: earlier steps are applied at once, the last one plays
    const run = () => {
      for (let k = 0; k < target; k++) applyStep(k, true);
      requestAnimationFrame(() => applyStep(target, mode === 'end'));
    };
    if (scr && spec.steps && spec.steps.some((s) => s.go)) scr.ready.then(() => { if (slides[idx] === spec) run(); });
    else run();
    if (ghost) {
      ghost.removeAttribute('id'); ghost.className = 'ghost' + (frame.className ? ' ' + frame.className : ''); ghost.setAttribute('aria-hidden', 'true');
      ghost.style.top = frame.style.top; ghost.style.transform = frame.style.transform;
      frame.after(ghost);
      if (fade) ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-in-out' }).onfinish = () => ghost.remove();
      else sectionSweep(ghost, idx > from ? 1 : -1);
    }
    preload(idx + 1);
    try { history.replaceState(null, '', '#' + (idx + 1)); } catch (e) { /* file:// may refuse */ }
    sync();
  }
  setInterval(() => { if (live) { try { live(ctx(false)); } catch (e) { /* the page may be mid-load */ } } }, 250);

  function startTimer() { if (timerStart === null) timerStart = performance.now(); }
  function elapsed() { return timerAcc + (timerStart === null ? 0 : (performance.now() - timerStart) / 1000); }
  function next() {
    startTimer();
    if (step < stepsOf(idx) - 1) { applyStep(step + 1, false); return; }
    if (idx < slides.length - 1) show(idx + 1, 'start');
  }
  function prev() {
    startTimer();
    if (step > 0 && !slides[idx].oneWay) { applyStep(step - 1, true); return; }
    if (idx > 0) show(idx - 1, 'end');
  }

  // ---------------------------------------------------------------- overlays and keys
  function blank(kind) { body.classList.remove('blank-black', 'blank-white'); body.classList.add('blank-' + kind); }
  function unblank() { body.classList.remove('blank-black', 'blank-white'); }
  const isBlank = () => body.classList.contains('blank-black') || body.classList.contains('blank-white');
  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  }
  function openOverlay(html) { $('overlay').innerHTML = html; body.classList.add('overlay'); }
  function closeOverlay() { body.classList.remove('overlay'); $('overlay').innerHTML = ''; }
  const overlayOpen = () => body.classList.contains('overlay');
  function toggleHelp() {
    if (overlayOpen()) { closeOverlay(); return; }
    const row = (k, d) => `<tr><td class="k">${k}</td><td>${d}</td></tr>`;
    openOverlay(`<div class="panel"><h2>Controls</h2><table>
      ${row('Next (bottom right) &middot; click &middot; &rarr; &middot; Page Down &middot; Space', 'Next step or slide')}
      ${row('Previous (bottom right) &middot; right-click &middot; &larr; &middot; Page Up', 'Back')}
      ${row('Section bar', 'Click a part to go to its first slide; point at it to pick any of its slides')}
      ${row('M', 'Hide the section bar, or bring it back')}
      ${row('F', 'Full screen on/off (Esc also leaves)')}
      ${row('S', 'Speaker view in a second window: notes, timer, next slide')}
      ${row('number, then Enter', 'Go to that slide')}
      ${row('O', 'Slide list')}
      ${row('B &middot; W', 'Black or white screen; any key returns')}
      ${row('I', 'Let the mouse use the tool on screen (for questions); I again to give the clicks back to the slides')}
      ${row('T', 'Notes along the bottom of this screen (rehearsal only)')}
      ${row('E', 'Edit mode: click any text on a slide to change it')}
      ${row('H &middot; ?', 'This help')}
      </table><p>The tool slides run the real Artifact Disagreement Scorer pages. The analysis replays the tool's own recorded run on the Project 2 drive.</p>
      <p><a href="?script" target="_blank" rel="noopener">Open the printable script</a> &middot; Esc to close</p></div>`);
  }
  function toggleList() {
    if (overlayOpen()) { closeOverlay(); return; }
    let html = '<div class="panel list"><h2>Slides</h2>';
    for (const p of parts) {
      html += `<h3>${p.num ? p.num + ' &middot; ' : ''}${esc(p.long)}</h3><ol start="${p.slides[0] + 1}">`;
      html += p.slides.map((i) => `<li><a href="#" data-go="${i}">${esc(strip(slides[i].title))}${stepsOf(i) > 1 ? ` <em>(${stepsOf(i)} clicks)</em>` : ''}</a></li>`).join('') + '</ol>';
    }
    openOverlay(html + '<p>Esc to close</p></div>');
    $('overlay').querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); closeOverlay(); show(+a.dataset.go, 'start'); }));
  }
  let typed = '', typedTimer = 0;
  function showTyped() {
    $('jump').textContent = typed ? `Go to slide ${typed}` : '';
    clearTimeout(typedTimer);
    if (typed) typedTimer = setTimeout(() => { typed = ''; $('jump').textContent = ''; }, 4000);
  }

  // ---------------------------------------------------------------- section bar
  let bars = [];
  const ICONS = {
    speaker: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M7 8h6M7 11h10"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', unfull: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    hide: '<path d="M6 15l6-6 6 6"/>', pin: '<path d="M6 9l6 6 6-6"/>',
  };
  const face = (icon, label) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg><span class="bl">${label}</span>`;
  function buildBar(doc, main) {
    const bar = doc.createElement('nav');
    bar.className = 'dcbar';
    bar.setAttribute('aria-label', 'Parts of the talk');
    const item = (i) => `<button data-go="${i}"><span>${i + 1}</span>${esc(strip(slides[i].title))}${stepsOf(i) > 1 ? `<em>${stepsOf(i)} clicks</em>` : ''}</button>`;
    const tab = (p) => `<div class="tab"><button class="tb" data-go="${p.slides[0]}" title="${esc(p.long)}">${p.num ? `<b>${p.num}</b>` : ''}` +
      `<span class="lg">${esc(p.long)}</span><span class="sh${p.num ? ' n' : ''}">${esc(p.short)}</span><i></i></button>` +
      `<div class="menu"><div class="mh">${esc(p.long)} &middot; slides ${p.slides[0] + 1}&ndash;${p.slides[p.slides.length - 1] + 1}</div>${p.slides.map(item).join('')}</div></div>`;
    bar.innerHTML = `<div class="tabs">${parts.map(tab).join('')}</div>` +
      (main ? '<button data-act="list" class="cnt" title="All slides (O)"></button>' +
        `<button data-act="speaker" title="Speaker view: notes, timer and next slide in a second window (S)">${face('speaker', 'Speaker view')}</button>` +
        '<button data-act="full" class="fs" title="Full screen on or off (F)"></button><button data-act="help" title="Help (H)">?</button>' +
        '<button data-act="pin" class="pin" title="Keep this bar up, or hide it (M)"></button>' : '');
    const act = { list: toggleList, speaker: openSpeaker, full: toggleFullscreen, help: toggleHelp, pin: toggleBar };
    bar.addEventListener('mousedown', (e) => e.preventDefault());
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.go == null) { act[b.dataset.act](); return; }
      b.closest('.tab').classList.add('shut');
      show(+b.dataset.go, 'start');
    });
    bar.querySelectorAll('.tab').forEach((t) => t.addEventListener('mouseleave', () => t.classList.remove('shut')));
    bars.push(bar);
    return bar;
  }
  function updateBars() {
    const p = partOf(idx);
    bars = bars.filter((b) => { const w = b.ownerDocument.defaultView; return w && !w.closed; });
    for (const b of bars) {
      b.querySelectorAll('.tab').forEach((t, k) => {
        t.classList.toggle('cur', k === p);
        t.querySelector('i').style.width = k === p ? `${(100 * (parts[k].slides.indexOf(idx) + 1)) / parts[k].slides.length}%` : '0';
      });
      b.querySelectorAll('.menu button[data-go]').forEach((m) => m.classList.toggle('cur', +m.dataset.go === idx));
      const c = b.querySelector('.cnt');
      if (c) c.textContent = `${idx + 1} / ${slides.length}`;
    }
  }
  const mainBar = buildBar(document, true);
  mainBar.id = 'bar';
  body.prepend(mainBar);
  function toggleBar() { body.classList.toggle('bar-docked'); fit(); barLabels(); }
  function barLabels() {
    mainBar.querySelector('.pin').innerHTML = body.classList.contains('bar-docked') ? face('hide', 'Hide bar') : face('pin', 'Pin bar');
    mainBar.querySelector('.fs').innerHTML = document.fullscreenElement ? face('unfull', 'Exit full screen') : face('full', 'Full screen');
  }
  document.addEventListener('fullscreenchange', () => { body.classList.add('bar-docked'); fit(); barLabels(); });
  addEventListener('mousemove', (e) => {
    if (body.classList.contains('bar-docked')) return;
    body.classList.toggle('bar-peek', e.clientY <= 80 || mainBar.contains(e.target));
  });
  barLabels();

  function onKey(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key;
    body.classList.add('hint-off');
    if (isBlank()) { e.preventDefault(); unblank(); return; }
    if (overlayOpen()) { if (/^(Escape|h|H|\?|o|O)$/.test(k)) { e.preventDefault(); closeOverlay(); } return; }
    if (/^[0-9]$/.test(k)) { typed += k; showTyped(); e.preventDefault(); return; }
    if (k === 'Enter' && typed) { const v = +typed; typed = ''; showTyped(); if (v >= 1 && v <= slides.length) show(v - 1, 'start'); e.preventDefault(); return; }
    let handled = true;
    switch (k) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': case 'Enter': case 'n': case 'N': next(); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace': case 'p': case 'P': prev(); break;
      case 'Home': show(0, 'start'); break;
      case 'End': show(slides.length - 1, 'start'); break;
      case 'm': case 'M': toggleBar(); break;
      case 'b': case 'B': case '.': blank('black'); break;
      case 'w': case 'W': case ',': blank('white'); break;
      case 'f': case 'F': case 'F5': toggleFullscreen(); break;
      case 's': case 'S': openSpeaker(); break;
      case 'o': case 'O': toggleList(); break;
      case 'i': case 'I': body.classList.toggle('touch'); break;
      case 't': case 'T': body.classList.toggle('notes'); sync(); break;
      case 'h': case 'H': case '?': toggleHelp(); break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  }
  document.addEventListener('keydown', onKey);
  $('viewport').addEventListener('mousedown', (e) => e.preventDefault());
  $('viewport').addEventListener('click', (e) => { if (e.button === 0 && !e.target.closest('a') && !body.classList.contains('touch')) { body.classList.add('hint-off'); next(); } });
  $('viewport').addEventListener('contextmenu', (e) => { e.preventDefault(); prev(); });
  $('nav').addEventListener('mousedown', (e) => e.preventDefault());
  $('navPrev').addEventListener('click', () => prev());
  $('navNext').addEventListener('click', () => next());
  $('blank').addEventListener('click', unblank);
  $('overlay').addEventListener('click', (e) => { if (e.target.id === 'overlay') closeOverlay(); });
  let idleTimer = 0;
  addEventListener('mousemove', () => { body.classList.remove('idle'); clearTimeout(idleTimer); idleTimer = setTimeout(() => body.classList.add('idle'), 2500); });
  setTimeout(() => body.classList.add('hint-off'), 8000);

  // ---------------------------------------------------------------- notes and speaker view
  function sync() {
    const s = slides[idx];
    $('notesPanel').textContent = s.notes || '';
    updateBars();
    updateSpeaker();
  }
  let spk = null;
  const SPEAKER_CSS = `*{box-sizing:border-box} body{margin:0;background:#1d1d1f;color:#f2f2f2;font-family:Calibri,"Segoe UI",Arial,sans-serif;height:100vh;display:flex;flex-direction:column}
    .top{display:flex;align-items:center;gap:22px;padding:10px 16px;background:#2a2a2d;font-size:20px;flex-wrap:wrap}.top b{font-size:22px}
    .clock{font-size:34px;font-variant-numeric:tabular-nums;font-weight:700}.plan{color:#bdbdbd}.sp{flex:1}
    button{font:inherit;font-size:16px;background:#3a3a3e;color:#fff;border:1px solid #555;border-radius:8px;padding:6px 12px;cursor:pointer}
    .main{flex:1;overflow:auto;padding:16px 24px}.cap{font-size:20px;color:#F1BE48;font-weight:700;margin-bottom:10px}
    .notes{font-size:28px;line-height:1.45;white-space:pre-wrap}.next{margin-top:20px;font-size:19px;color:#bdbdbd}
    .blk{border-left:6px solid #3a3a3e;padding:10px 16px;margin:0 0 14px;border-radius:6px;opacity:.45}
    .blk .k{font-size:15px;letter-spacing:.08em;text-transform:uppercase;color:#bdbdbd;margin-bottom:4px}
    .blk .h{font-size:24px;font-weight:700;color:#F1BE48}.blk .b{font-size:24px;line-height:1.4;margin-top:4px;color:#ececee;font-weight:400}
    .blk.now{opacity:1;border-color:#F1BE48;background:#2a2a2d}.blk.now .k{color:#F1BE48}.blk.later{opacity:.75}`;
  function openSpeaker() {
    if (spk && !spk.closed) { spk.focus(); return; }
    spk = window.open('', 'adsSpeakerView', 'width=1200,height=800');
    if (!spk) { alert('The browser blocked the speaker window. Allow pop-ups for this page, then press S again.'); return; }
    const d = spk.document;
    d.open(); d.write('<!doctype html><html><head><meta charset="utf-8"><title>Speaker view</title></head><body></body></html>'); d.close();
    const st = d.createElement('style'); st.textContent = SPEAKER_CSS; d.head.appendChild(st);
    d.body.innerHTML = `<div class="top"><b id="pos"></b><span id="stp"></span><span class="sp"></span><span class="clock" id="clock">0:00</span><span class="plan" id="plan"></span>
      <button id="bPrev">&#9664; Back</button><button id="bNext">Next &#9654;</button><button id="bReset">Reset timer</button></div>
      <div class="main"><div class="cap" id="cap"></div><div class="notes" id="notes"></div><div class="next" id="nx"></div></div>`;
    d.getElementById('bPrev').onclick = prev; d.getElementById('bNext').onclick = next;
    d.getElementById('bReset').onclick = () => { timerAcc = 0; timerStart = performance.now(); updateSpeaker(); };
    d.addEventListener('keydown', onKey);
    updateSpeaker();
  }
  const planTo = slides.map((s, i) => slides.slice(0, i + 1).reduce((a, x) => a + (x.secs || 0), 0));
  function updateSpeaker() {
    if (!spk || spk.closed) return;
    const d = spk.document, s = slides[idx], st = (s.steps || [])[step];
    d.getElementById('pos').textContent = `Slide ${idx + 1} of ${slides.length}: ${strip(s.title)}`;
    d.getElementById('stp').textContent = stepsOf(idx) > 1 ? `click ${step + 1} of ${stepsOf(idx)}` : '';
    const caps = s.steps || [];
    if (caps.length > 1) {
      d.getElementById('cap').innerHTML = caps.map((x, k) => `<div class="blk ${k === step ? 'now' : k < step ? 'done' : 'later'}" ${k === step ? 'id="cur"' : ''}>
        <div class="k">${k === 0 ? 'On arrival' : 'Click ' + k}${k === step ? ' &middot; now' : ''}</div>
        ${x.cap ? `<div class="h">${esc(strip(x.cap[0]))}</div>${x.cap[1] ? `<div class="b">${esc(strip(x.cap[1]))}</div>` : ''}` : ''}</div>`).join('');
      d.getElementById('notes').textContent = '';
      const cur = d.getElementById('cur'); if (cur) cur.scrollIntoView({ block: 'nearest' });
    } else {
      d.getElementById('cap').innerHTML = st && st.cap ? esc(strip(st.cap[0])) + (st.cap[1] ? `<div style="font-weight:400;color:#ececee;margin-top:6px">${esc(strip(st.cap[1]))}</div>` : '') : '';
      d.getElementById('notes').textContent = s.notes || '';
    }
    d.getElementById('nx').textContent = idx < slides.length - 1 ? `Next: ${strip(slides[idx + 1].title)}` : 'Last slide';
    d.getElementById('plan').textContent = `plan: end this slide by ${mmss(planTo[idx])}`;
  }
  setInterval(() => { if (spk && !spk.closed) spk.document.getElementById('clock').textContent = mmss(elapsed()); }, 500);

  // ---------------------------------------------------------------- the printable script (?script)
  function printableScript() {
    document.body.classList.add('script');
    const total = slides.reduce((a, s) => a + (s.secs || 0), 0);
    let h = `<h1>Artifact Disagreement Scorer: speaking script</h1><p class="sub">${slides.length} slides, about ${mmss(total)} planned. Press Ctrl+P to print.</p>`;
    let t = 0;
    slides.forEach((s, i) => {
      t += s.secs || 0;
      const st = s.steps || [];
      const caps = st.length > 1 ? st.map((x, k) => `[${k === 0 ? 'On arrival' : 'Click ' + k}] ${x.cap ? strip(x.cap[0]) + (x.cap[1] ? ': ' + strip(x.cap[1]) : '') : ''}`).join('\n\n') : '';
      h += `<section><h2>${i + 1}. ${esc(strip(s.title))}</h2><div class="cue">${s.part} &middot; ${s.secs || 0} s &middot; end by ${mmss(t)}${stepsOf(i) > 1 ? ` &middot; ${stepsOf(i)} clicks` : ''}</div>` +
        `<div class="say">${caps ? esc(caps) : esc(s.notes || '')}</div></section>`;
    });
    $('script').innerHTML = h;
    $('script').querySelectorAll('section').forEach((x) => { x.style.gridTemplateColumns = '1fr'; });
  }

  // for edit.js: which slide is up, and a way to redraw it
  D.now = () => ({ idx, step, spec: slides[idx] });
  D.redraw = () => show(idx, 'start');

  // ---------------------------------------------------------------- start
  fit();
  const start = Math.max(0, Math.min(slides.length - 1, (parseInt(location.hash.slice(1), 10) || 1) - 1));
  show(start, 'start');
  addEventListener('hashchange', () => { const v = parseInt(location.hash.slice(1), 10) - 1; if (v >= 0 && v < slides.length && v !== idx) show(v, 'start'); });
})();
