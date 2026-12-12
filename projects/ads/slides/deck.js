/* deck.js: every slide of the ADS final presentation (CYBSC 5360), with its clicks, captions and speaker notes.
 *
 * A slide: { part, kind: 'title' | 'section' | 'content' | 'closing', title, html, steps: [{ cap: [head, line], go }],
 * notes, secs, screen }. Elements marked data-s="n" appear on click n (counted from 0); data-hide="n" leaves on it.
 * Slides with a screen show the real tool pages (see SCREENS); their step functions point and click inside them.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------------ line icons (24 x 24)
  const P = {
    photo: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    web: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
    zip: '<path d="M6 2h9l5 5v15H6z"/><path d="M15 2v5h5M10 4h2M10 7h2M10 10h2M10 13h2"/><rect x="9.5" y="15" width="3" height="4" rx="1"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/>',
    book: '<path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-5a3 3 0 0 0-3 3"/><path d="M20 4v14h-6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1 1"/><path d="M14 10a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1-1"/>',
    run: '<path d="m6 4 14 8-14 8z"/>',
    log: '<path d="M5 3h14v18H5z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    drive: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 14h.01M10 14h8"/>',
    file: '<path d="M6 2h8l5 5v15H6z"/><path d="M14 2v5h5"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-5-5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    talk: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    scale: '<path d="M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/><path d="M8 21h8"/>',
    finger: '<path d="M12 11v4M8 9a4 4 0 0 1 8 0v4a8 8 0 0 1-1 4M5 12a7 7 0 0 1 14-3M9 21a10 10 0 0 0 1-6"/>',
    page: '<path d="M6 2h8l5 5v15H6z"/><path d="M14 2v5h5M9 12h7M9 15h7M9 18h4"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 8.7-8.7M17 6l2 2M14.5 8.5l2 2"/>',
  };
  const ico = (name, size, color, sw) => `<svg width="${size || 40}" height="${size || 40}" viewBox="0 0 24 24" fill="none" stroke="${color || 'currentColor'}" stroke-width="${sw || 1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`;

  // ------------------------------------------------------------------ the live tool
  const APP_SRC = '../tool/Artifact%20Disagreement%20Scorer.html';
  const P2 = '../tool/results/26Fall_Project2/';
  function quiet(s) {   // the Portfolio strip at the top of hosted pages is not part of the tool
    const d = s.doc();
    if (!d) return;
    const st = d.createElement('style');
    st.textContent = '#pfstrip,.pfstrip{display:none!important}.pf-hosted .top{top:0!important}.pf-hosted .tabs{top:var(--bar,0)}';
    d.head.appendChild(st);
    d.documentElement.classList.remove('pf-hosted');
  }

  // The analysis is the tool's own: its worker's messages, recorded while it read the Project 2 image on my PC,
  // are handed to the real page through a stand-in for its Web Worker. The page draws everything itself.
  function events(R, firstlook) {
    const out = [];
    for (const m of R.L) {
      if (m.ev === 'items') out.push(Object.assign({}, m, { batch: m.batch.map((a) => ({ t: R.T[a[0]], f: R.F[a[1]], noise: !!a[2], pos: a[3] < 0 ? null : a[3] / 1e4, z: !!a[4], p: a[5] })) }));
      else if (m.ev === 'firstlook') out.push(Object.assign({ _t: m._t, ev: 'firstlook' }, firstlook));
      else out.push(m);
    }
    return out;
  }
  // replay time: the first 16 s as recorded (a little quicker), the 17 s fingerprint squeezed to 3 s, the date checks as recorded
  const when = (t) => (t <= 16000 ? t * 0.8 : t <= 33378 ? 12800 + (t - 16000) * (3000 / 17378) : 15800 + (t - 33378));
  function appLoad(s) {
    quiet(s);
    const w = s.win();
    s.data.fl = Promise.all([fetch(P2 + 'triage.json').then((r) => r.json()), fetch(P2 + 'leads.csv').then((r) => r.text())])
      .then(([data, csv]) => ({ data, leads_csv: csv, notes: [] }));
    w.Worker = function () {
      const me = this;
      me.timers = [];
      me.terminate = () => me.timers.forEach(clearTimeout);
      me.postMessage = () => {
        s.data.fl.then((fl) => {
          for (const m of events(window.ADS_REPLAY, fl)) me.timers.push(setTimeout(() => { if (me.onmessage) me.onmessage({ data: m }); }, s.data.rush ? 0 : when(m._t)));
        });
      };
    };
  }
  const app = () => SCREENS_LIVE.app;
  const ad = (sel) => app().doc().querySelector(sel);
  const rep = () => { const f = ad('#frame'); return f && f.contentDocument; };
  const rq = (sel) => { const d = rep(); return d && d.querySelector(sel); };
  function startRun(s, fast) {
    if (s.data.started) return;
    s.data.started = true;
    const d = s.doc(), w = s.win(), zone = d.querySelector('#drop-img');
    const go = () => {
      const ev = new w.Event('drop', { bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'dataTransfer', { value: { files: [{ name: '26Fall_Project2.img', size: 1299558400 }] } });
      zone.dispatchEvent(ev);
      s.data.t0 = performance.now();
      s.hidePtr();
    };
    if (fast) go(); else s.point(zone, { fx: 0.5, fy: 0.45 }).then(go);
  }
  const done = (s) => { const c = s.doc().querySelector('#card-done'); return c && c.style.display !== 'none'; };
  function afterDone(s, fn) {
    if (done(s)) { fn(); return; }
    const t = setInterval(() => { if (done(s)) { clearInterval(t); fn(); } }, 200);
  }
  // open the first-look report inside the app (the app's own button and its travelling highlight)
  function openReport(s, fast, then) {
    if (!s.data.started) { s.data.rush = true; startRun(s, true); }
    afterDone(s, () => {
      const on = ad('#apptabs [data-p="first"]');
      if (on && on.classList.contains('on')) { reportReady(then); return; }
      const b = ad('#done-btns [data-open="first"]');
      s.fit();
      setTimeout(() => s.point(b, { click: true, fast }).then(() => { setTimeout(() => { s.hidePtr(); reportReady(then); }, fast ? 0 : 700); }), fast ? 0 : 500);
    });
  }
  function reportReady(fn) {
    const t = setInterval(() => { const d = rep(); if (d && d.querySelector('#tabbar') && d.readyState === 'complete') { clearInterval(t); setTimeout(fn, 150); } }, 120);
  }
  function repTab(s, tab, fast, then) {
    openReport(s, true, () => {
      const t = rq(`#tabbar [data-tab="${tab}"]`) || [...rep().querySelectorAll('#tabbar a, #tabbar button')].find((x) => (x.getAttribute('href') || '') === '#' + tab);
      if (!t) { if (then) then(); return; }
      if (t.classList.contains('on') || t.getAttribute('aria-selected') === 'true') { if (then) then(); return; }
      s.point(t, { click: true, fast }).then(() => setTimeout(() => { s.hidePtr(); rep().defaultView.scrollTo(0, 0); if (then) then(); }, fast ? 50 : 650));
    });
  }

  // the smallest element whose text matches every pattern (a tile, a row), in the page or report
  function find(doc, ...res) {
    let best = null, area = Infinity;
    if (!doc) return null;
    for (const el of doc.querySelectorAll('body *')) {
      const t = el.textContent;
      if (!res.every((re) => re.test(t))) continue;
      const r = el.getBoundingClientRect(), a = r.width * r.height;
      if (a > 0 && a < area) { best = el; area = a; }
    }
    return best;
  }
  // frame the top of a long list: its full width, as tall as the window allows
  function camTop(s, el, pad) {
    if (!el) return;
    const r = s.rect(el), p = pad == null ? 20 : pad, w = r.w + 2 * p;
    s.cam({ x: r.x - p, y: r.y - p, w, h: w * 880 / 1776 });
  }
  const threeQ = () => [...rep().querySelectorAll('#p-how button.acc-head')].filter((b) => /^\s*C[156] ·/.test(b.textContent));
  const howGrid = () => { const h = [...rep().querySelectorAll('#p-how h3, #p-how h2, #p-how .lab, #p-how b')].find((x) => /eight questions/i.test(x.textContent)); return (h && h.nextElementSibling) || h; };
  function mark(els, on) {   // a gold outline drawn on report tiles
    els.forEach((el) => {
      const t = el && (el.closest('.acc-item') || el);
      if (!t) return;
      const d = t.ownerDocument;   // the report allows no inline styles, so the outline comes from a style sheet
      if (!d.getElementById('ads-mark')) { const st = d.createElement('style'); st.id = 'ads-mark'; st.textContent = '.ads-mark{box-shadow:0 0 0 3px #F1BE48,0 0 18px rgba(241,190,72,.55)!important;transition:box-shadow .4s}'; d.head.appendChild(st); }
      t.classList.toggle('ads-mark', on);
    });
  }

  const fire0 = (el) => el.dispatchEvent(new el.ownerDocument.defaultView.MouseEvent('click', { bubbles: true }));
  const SCREENS = {
    app: { src: APP_SRC, vw: 1600, vh: 900, tag: 'THE REAL TOOL · REPLAYING MY RUN ON THE PROJECT 2 DRIVE', title: 'The Artifact Disagreement Scorer, browser edition', onload: appLoad },
    proof2: { src: P2 + 'proof.html', vw: 1440, vh: 810, tag: 'TOOL OUTPUT · PROJECT 2 PROOF PAGE', title: 'The tool’s proof page for Project 2', onload: quiet },
  };
  const SCREENS_LIVE = {};
  for (const k of Object.keys(SCREENS)) {
    const def = SCREENS[k], ol = def.onload;
    def.onload = (s) => { SCREENS_LIVE[k] = s; if (ol) ol(s); };
  }

  // what the caption says while the analysis runs, from the tool's own step tracker
  const PHASES = {
    open: ['It opens the drive and reads the very first sector', 'That sector says how the drive is laid out. The tool only ever reads the copy; it never changes it.', '.c1 .card'],
    read: ['Then it reads every file: each square is a slice of the disk', 'A square lights up as a file stored there is read, colored by what the file really is, judged from its first bytes, not its name.', '.c2'],
    check: ['Eight questions for every file', 'Each counter ticks up when a file trips that question, and the feed shows the newest clue it found.', '#card-q'],
    score: ['Rarer clues count more, and the files are ranked', 'A question that flags only a few files on this drive gets a long bar. One that flags lots of files gets a short one.', '#card-rank'],
    hash: ['A fingerprint of the whole drive', 'The SHA-256 hash lets anyone confirm later that they examined the exact same copy.', '#card-hash'],
    dates: ['Last, the Windows date checks', 'This drive is Windows-formatted, so the tool also compares the dates Windows keeps in different places.', '#card-dates'],
    done: ['About half a minute on my PC, start to finish', '4,818 files checked, 164 with at least one clue, and 7 marked “look first.” (Replayed here a little faster.)', null],
  };
  const RUN_MS = () => when(window.ADS_REPLAY.L.reduce((a, m) => Math.max(a, m._t || 0), 0));
  function followRun(c) {
    const s = c.scr;
    if (!s || !s.data.started) return;
    if (done(s)) c.done(); else if (s.data.t0) c.progress(0.04 + 0.95 * (performance.now() - s.data.t0) / RUN_MS());
    let ph = done(s) ? 'done' : null;
    if (!ph) { const on = s.doc().querySelector('#steps .step.on'); ph = on ? on.dataset.s : 'open'; }
    if (ph === 'report') ph = 'done';
    if (s.data.ph === ph) return;
    const p = PHASES[ph] || PHASES.open;
    if (p[2]) { const el = s.doc().querySelector(p[2]); if (!s.camEl(el, 30, { max: 1.6 })) return; } else s.fit();   // try again on the next tick until the card is drawn
    s.data.ph = ph;
    c.cap(p[0], p[1]);
  }

  // ------------------------------------------------------------------ slide pieces
  const cap = (h, b, go, o) => Object.assign({ cap: [h, b], go }, o);   // o: { dur } or { manual } for the step progress strip
  const box = (x, y, w, h, inner, attrs) => `<div class="ab" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" ${attrs || ''}>${inner}</div>`;

  // slide 3: three ways to hide
  const hideCol = (x, n, head, before, after, note) => `
    <div class="card" style="left:${x}px;top:175px;width:560px;height:700px" data-s="${n}">
      <div class="ab lab" style="left:36px;top:34px">${head}</div>
      <div class="ab" style="left:36px;top:98px;width:488px;height:250px">${before}</div>
      <div class="ab" style="left:250px;top:356px;color:#A8434F">${ico('run', 44, '#A8434F', 1.6).replace('m6 4', 'm6 4')}</div>
      <div class="ab" style="left:36px;top:420px;width:488px;height:250px" data-s="${n}" >${after}</div>
      <div class="ab sub" style="left:36px;top:640px;width:488px">${note || ''}</div>
    </div>`;
  const fileTile = (icon, name, line2, color) => `<div class="ab" style="left:0;top:0;width:488px;height:220px;border-radius:16px;background:#F7F7F7;border:2px solid ${color || '#D9D9D9'}">
      <div class="ab" style="left:28px;top:40px;color:${color || '#2F3540'}">${ico(icon, 110, 'currentColor', 1.5)}</div>
      <div class="ab" style="left:170px;top:52px;width:300px;font:700 38px/1.15 var(--mono);color:#1A1A1A;word-break:break-all">${name}</div>
      <div class="ab" style="left:170px;top:120px;width:300px;font:23px/1.3 var(--body);color:#555">${line2}</div></div>`;

  // slide 4: one file, five records
  const REC = [
    ['eye', 'Visible dates', 'what File Explorer shows; any program can change them', 'mft'],
    ['shield', 'Protected dates', 'a second copy the file system keeps for itself', 'fn'],
    ['book', 'Change journal', 'a running log of every change, with its own clock', 'usn'],
    ['link', 'Shortcut file', 'made when the file is opened; keeps a copy of its dates', 'lnk'],
    ['run', 'Prefetch and event logs', 'which programs ran, who was logged on, and when', 'pf'],
  ];
  const recCard = (r, i) => {
    const pos = [[100, 190], [100, 520], [1340, 190], [1340, 520], [720, 640]][i];
    return `<div class="card rec rec-${r[3]}" style="left:${pos[0]}px;top:${pos[1]}px;width:480px;height:${i === 4 ? 210 : 250}px" data-s="0">
      <div class="ab" style="left:28px;top:28px;color:#2F3540">${ico(r[0], 54, 'currentColor', 1.6)}</div>
      <div class="ab" style="left:100px;top:30px;font:700 32px/1.1 var(--body);color:#1A1A1A">${r[1]}</div>
      <div class="ab sub" style="left:100px;top:72px;width:350px">${r[2]}</div>
      ${i === 4 ? '' : `<div class="ab say" style="left:28px;top:166px;width:424px;height:58px;border-radius:12px;background:#EEF1F4;font:700 28px/58px var(--body);text-align:center;color:#2F3540">Created 10 Oct 2026</div>`}
    </div>`;
  };

  // slide 13: witnesses
  const WIT = [
    ['C1', 'Disguised', 1],
    ['C4', 'Password written down', 0],
    ['C5', 'Odd one out in its folder', 1],
    ['C6', 'Never mentioned', 1],
    ['F1', 'Changed at an unusual time', 0],
  ];
  const witRow = (w, i) => `<div class="ab" style="left:760px;top:${190 + i * 128}px;width:1000px;height:104px" data-s="0">
      <div class="ab" style="left:0;top:10px;width:84px;height:84px;border-radius:14px;background:#2F3540;color:#F1BE48;font:700 32px/84px var(--body);text-align:center">${w[0]}</div>
      <div class="ab" style="left:112px;top:30px;width:520px;font:700 34px/1.2 var(--body)">${w[1]}</div>
      <div class="ab" style="left:700px;top:30px" data-s="1">${w[2] ? '<span class="chip rose" style="font-size:26px">something’s off</span>' : '<span class="chip line" style="font-size:26px">looks normal</span>'}</div>
    </div>`;

  // slide 17: Project 1's ranked list (from proof.csv: evidence at 2, 3, 4, 5, 6, 8, 16; decoys at 1 and 7)
  const P1 = { 1: 'd', 2: 'e', 3: 'e', 4: 'e', 5: 'e', 6: 'e', 7: 'd', 8: 'e', 16: 'e' };
  const rankStrip = () => {
    let h = '';
    for (let r = 1; r <= 20; r++) {
      const k = P1[r], x = 110 + (r - 1) * 84;
      h += `<div class="ab${k ? ' pop' : ''}" style="left:${x}px;top:250px;width:70px;height:70px;border-radius:12px;background:${k === 'e' ? '#F1BE48' : k === 'd' ? '#A8434F' : '#E4E4E4'};color:${k === 'd' ? '#fff' : '#1A1A1A'};font:700 26px/70px var(--body);text-align:center"${k ? ' data-s="0"' : ''}>${r}</div>`;
    }
    return h;
  };

  // ------------------------------------------------------------------ the slides
  const S = [];
  const add = (o) => S.push(o);

  add({ part: 'Opening', kind: 'title', title: 'Cross-Checking Windows Artifacts to Detect Anti-Forensic Tampering', secs: 20,
    html: `<div class="ti-title">Cross-Checking Windows Artifacts to Detect Anti-Forensic Tampering</div>
      <div class="ti-sub">The Artifact Disagreement Scorer</div>
      <div class="ti-who"><b>Capt Scott D. Russell, USAF</b><br>CYBSC 5360 Digital Forensics · Final presentation<br>M.S. Cybersecurity · Iowa State University</div>
      <div class="ab" style="left:1250px;top:170px;width:560px;height:520px">
        <div class="ab lab" style="left:0;top:0;width:520px">One file, four records</div>
        ${[0, 1, 2, 3].map((i) => `<div class="ab" style="left:0;top:${60 + i * 108}px;width:520px;height:92px;border-radius:14px;background:#fff;border:3px solid #D9D9D9;box-shadow:0 6px 18px rgba(0,0,0,.08)">
          <div class="ab" style="left:22px;top:22px;color:#2F3540">${ico(REC[i][0], 46, 'currentColor', 1.6)}</div>
          <div class="ab" style="left:90px;top:28px;font:700 30px/1.2 var(--body);color:#1A1A1A">${REC[i][1]}</div></div>`).join('')}
      </div>
      <div class="ab" style="left:1250px;top:770px;width:400px;text-align:right;font:700 22px/1.3 var(--body);color:#9C7400">Slides, tool and paper online</div>
      <div class="ab" style="left:1250px;top:802px;width:400px;text-align:right;font:26px/1.35 var(--body)"><a href="../" style="color:#1A1A1A">captainrussell.github.io/<br>Portfolio/projects/ads</a></div>
      <div class="ab" style="left:1670px;top:760px;width:150px;height:150px;background:#fff;border-radius:10px;padding:8px;box-shadow:0 2px 10px rgba(0,0,0,.12)"><img src="qr.svg" alt="QR code for the project page" style="width:134px;height:134px"></div>`,
    notes: 'Good afternoon. My final project for Digital Forensics is a tool called the Artifact Disagreement Scorer. Over the next ten minutes or so I\'ll walk through the problem it goes after, how it works, how I tested it on the two drives from our course projects, and what I found, including where it fell short.' });

  add({ part: 'Opening', kind: 'content', title: 'About Me', secs: 40,
    html: `<div class="ab" style="left:90px;top:190px;width:480px;height:600px;background:#EDEAE4;border:2px solid #CFCFCF;box-shadow:0 6px 18px rgba(0,0,0,.10);overflow:hidden"><img src="portrait.jpg" alt="Capt Scott D. Russell, official U.S. Air Force portrait" style="width:480px;height:600px;object-fit:cover;display:block"></div>
      <div class="ab" style="left:90px;top:808px;width:480px;font:700 30px/1.2 var(--body);color:#1A1A1A">Capt Scott D. Russell</div>
      <div class="ab" style="left:90px;top:848px;width:480px;font:24px/1.3 var(--body);color:#555">U.S. Air Force cyber officer since 2019</div>
      <div class="card" style="left:620px;top:190px;width:1210px;height:218px">
        <div class="ab" style="left:36px;top:24px;font:700 22px/1 var(--body);letter-spacing:.06em;color:#A8434F">OPERATOR · 2019–2024</div>
        <div class="ab" style="left:36px;top:58px;width:1140px;font:700 38px/1.2 var(--body);color:#1A1A1A">Offensive cyber operations</div>
        <div class="ab" style="left:36px;top:110px;width:1140px;font:28px/1.35 var(--body);color:#555">367th Cyberspace Operations Squadron, supporting U.S. Cyber Command and the NSA. Employed non-kinetic cyber effects, resulting in 18 adversarial targets neutralized.</div></div>
      <div class="card" style="left:620px;top:426px;width:1210px;height:218px">
        <div class="ab" style="left:36px;top:24px;font:700 22px/1 var(--body);letter-spacing:.06em;color:#A8434F">INSTRUCTOR · 2024–NOW</div>
        <div class="ab" style="left:36px;top:58px;width:1140px;font:700 38px/1.2 var(--body);color:#1A1A1A">Air Force ROTC Detachment 250, Iowa State</div>
        <div class="ab" style="left:36px;top:110px;width:1140px;font:28px/1.35 var(--body);color:#555">Assistant Professor of Aerospace Studies and Operations Flight Commander; 1000+ contact hours teaching cadets.</div></div>
      <div class="card" style="left:620px;top:662px;width:1210px;height:218px">
        <div class="ab" style="left:36px;top:24px;font:700 22px/1 var(--body);letter-spacing:.06em;color:#A8434F">ACADEMICS</div>
        <div class="ab" style="left:36px;top:58px;width:1140px;font:700 38px/1.2 var(--body);color:#1A1A1A">M.S. Cybersecurity, Iowa State University</div>
        <div class="ab" style="left:36px;top:110px;width:1140px;font:28px/1.35 var(--body);color:#555">B.S. Computer Science (with honors), Oregon State University (2019) · GIAC Certified Forensic Analyst (GCFA) · CompTIA Security+, Network+, and PenTest+ certified.</div></div>`,
    notes: 'Briefly, where I come from. I\'m a cyber officer, seven years in, and I started in computer science at Oregon State. Operationally, I was an offensive cyber operator with the 367th Cyberspace Operations Squadron in San Antonio, supporting U.S. Cyber Command and the NSA. For the last two years I\'ve taught on the Air Force ROTC cadre here at Iowa State, with over 1,000 contact hours teaching cadets, and done my master\'s in cybersecurity alongside it. Digital forensics ties right into that background, which is where this project comes from.' });

  add({ part: 'The Problem', kind: 'section', num: 1, title: 'The Problem', tag: 'Why a cover-up leaves records that disagree', secs: 6,
    notes: 'First, the problem.' });

  add({ part: 'The Problem', kind: 'content', title: 'Hiding evidence takes a few seconds', secs: 40,
    html: hideCol(90, 1, 'Rename it', fileTile('photo', 'puppy.jpg', 'a photo'), fileTile('web', 'attr.html', 'looks like a web page<br>still a photo inside', '#A8434F'), '') +
      hideCol(680, 2, 'Change its dates', fileTile('clock', 'Created', '18 Jun 2017<br>14:03:51.4417262'), fileTile('clock', 'Created', '2 Oct 2011<br>11:57:01.0000000', '#A8434F'), '') +
      hideCol(1270, 3, 'Tuck it inside something', fileTile('photo', 'photo.jpg', 'a photo'), fileTile('zip', 'white.zip', 'a locked ZIP<br>of personal files', '#A8434F'), ''),
    steps: [
      cap('Someone hiding evidence has some cheap tricks', 'None of them takes special skill. Each one is a few clicks or a single free program.'),
      cap('Rename a photo so it looks like something else', 'On the Project 2 drive, a puppy photo was renamed attr.html so it would sit quietly among the web pages.'),
      cap('Rewrite the dates Windows shows for a file', 'This is called timestomping. On Project 2, nearly every visible date had been set to one moment: 2 Oct 2011, 11:57:01.'),
      cap('Tuck a file inside a ZIP, or glue it onto the end of another file', 'From the outside you only see the container. The files on the left are made-up examples; the ones on the right are real files from the Project 2 drive.'),
    ],
    notes: 'Hiding evidence is cheap. You can rename a photo so it looks like a web page. You can rewrite the dates Windows shows for a file, which is called timestomping. Or you can tuck a file inside a ZIP, or glue it onto the end of another file. The examples on the right side are from the drives we worked in this class.' });

  add({ part: 'The Problem', kind: 'content', title: 'But Windows writes the same facts down more than once', secs: 40,
    html: `<div class="ab" style="left:720px;top:300px;width:480px;height:250px;border-radius:22px;background:#2F3540;color:#fff" data-s="0">
        <div class="ab" style="left:40px;top:58px;color:#F1BE48">${ico('file', 120, 'currentColor', 1.4)}</div>
        <div class="ab" style="left:180px;top:78px;font:700 40px/1.1 var(--mono)">budget.xlsx</div>
        <div class="ab" style="left:180px;top:132px;font:24px/1.3 var(--body);color:#cfd3da">one file on the drive</div></div>
      <svg class="ab" style="left:0;top:0" width="1920" height="900" aria-hidden="true">
        ${[[580, 315], [580, 645], [1340, 315], [1340, 645], [960, 640]].map((p, i) => `<line class="wire w${i}" x1="${i === 4 ? 960 : p[0] < 960 ? 720 : 1200}" y1="${i === 4 ? 550 : 425}" x2="${p[0]}" y2="${p[1]}" stroke="#B9BEC6" stroke-width="4" stroke-dasharray="10 8"/>`).join('')}
      </svg>
      ${REC.map(recCard).join('')}
      <div class="ab" style="left:720px;top:170px;width:480px;text-align:center" data-s="2"><span class="chip rose" style="font-size:26px">The records disagree</span></div>`,
    steps: [
      cap('One file, several separate records', 'Different parts of Windows write these down for different reasons, so they normally agree with each other.'),
      cap('A cover-up rewrites the dates you can see', 'Any program can set the visible dates, so that is usually the one that gets changed.', (c) => {
        const say = c.$('.rec-mft .say'); if (say) { say.textContent = 'Created 1 Mar 2019'; say.style.background = '#A8434F'; say.style.color = '#fff'; }
        const card = c.$('.rec-mft'); if (card) card.style.borderColor = '#A8434F';
      }),
      cap('The other records still remember the truth', 'The date shown says 1 Mar 2019, but the change journal records the file being created on 10 Oct 2026. Someone covering their tracks may fix one record, but rarely all of them.', (c) => {
        c.$$('.wire').forEach((w, i) => { w.setAttribute('stroke', i === 0 ? '#A8434F' : '#B9BEC6'); });
        ['fn', 'usn', 'lnk'].forEach((k) => { const s = c.$(`.rec-${k} .say`); if (s) { s.style.background = '#2F3540'; s.style.color = '#fff'; } });
        c.$$('.wire').forEach((w) => w.setAttribute('stroke', '#A8434F'));
      }),
    ],
    notes: 'Hiding it well is much harder. Windows records the same facts in more than one place. The file system keeps a second, protected copy of every file\'s dates. Windows writes a shortcut when you open a document, a Prefetch file when a program runs, and event logs for logons. If someone rewrites the dates you can see, the other records still remember the real date. So a cover-up leaves records that disagree.' });

  add({ part: 'The Problem', kind: 'content', title: 'What already exists, and what is missing', secs: 45,
    html: `${[['Single checks', 'search', ['Rules dates follow in normal use (Chow et al.)', 'A file older than its neighbors on disk (Willassen)', 'Visible vs. protected dates (Magnet AXIOM)', 'Name vs. first bytes (EnCase, FTK)'], '#2F3540'],
      ['Combining records', 'list', ['Several Windows records keep traces of date changes, and none is reliable alone (Palmbach and Breitinger)', 'A way to rate how hard each kind of record is to fake (Vanini et al.)'], '#2F3540'],
      ['Still missing', 'x', ['Nobody measured whether combining checks actually finds planted evidence faster than the best single check', 'The tools leave it to the examiner to notice when two records conflict'], '#A8434F']]
      .map((c, i) => `<div class="card" style="left:${72 + i * 600}px;top:175px;width:576px;height:520px;border-color:${i === 2 ? '#A8434F' : '#D9D9D9'}" data-s="${i}">
        <div class="ab" style="left:32px;top:30px;color:${c[3]}">${ico(c[1], 50, 'currentColor', 1.8)}</div>
        <div class="ab" style="left:100px;top:34px;font:700 36px/1.1 var(--body);color:${c[3]}">${c[0]}</div>
        <div class="ab" style="left:32px;top:110px;width:512px;font:27px/1.35 var(--body);color:#222">${c[2].map((t) => `<div style="margin-bottom:18px;padding-left:22px;text-indent:-22px">•&nbsp; ${t}</div>`).join('')}</div></div>`).join('')}
      <div class="ab" style="left:72px;top:712px;width:1776px;height:176px;border-radius:18px;background:#2F3540;color:#fff" data-s="3">
        <div class="ab" style="left:40px;top:22px;font:700 22px/1.2 var(--body);letter-spacing:.08em;color:#F1BE48">MY QUESTION, FROM THE TOPIC PROPOSAL</div>
        <div class="ab" style="left:40px;top:58px;width:1700px;font:700 36px/1.3 var(--head)">Does combining many disagreement checks point an examiner to hidden evidence better than any single check?</div></div>`,
    steps: [
      cap('Plenty of tools run one check at a time', 'A single check is noisy. Normal use produces odd dates too, so one filter can return hundreds of files.'),
      cap('Others have argued for combining records', 'Palmbach and Breitinger found that no single record is reliable alone and proposed five rules that use them together.'),
      cap('But no one measured whether combining actually helps', 'Their test used four files on an unused computer, so it can’t say how often ordinary activity sets the rules off.'),
      cap('That gap is what my tool is built to test', 'I built the Artifact Disagreement Scorer to answer this question on the kind of drives an examiner actually gets.'),
    ],
    notes: 'There is plenty of work on single checks: rules for how dates behave, spotting a file that claims to be older than its neighbors, and the visible versus protected date check that commercial tools like Magnet AXIOM use. Palmbach and Breitinger argued that you should combine records, but they never measured whether combining helps. So my question is: does combining many disagreement checks point an examiner to hidden evidence better than any single check?' });

  add({ part: 'How It Works', kind: 'section', num: 2, title: 'How the Tool Works', tag: 'One read-only pass, a ranked list, and a reason for every file', secs: 6,
    notes: 'Here is how the tool works.' });

  add({ part: 'How It Works', kind: 'content', title: 'From a copy of a drive to a short list', secs: 30,
    html: `${[['drive', 'Copy of a drive', 'opened read-only and fingerprinted'], ['file', 'Read every file', 'including inside ZIPs'], ['search', 'Ask two sets of questions', 'what it claims to be vs. what it holds'], ['scale', 'Score and rank', 'rare clues count more'], ['talk', 'Explain each one', 'one plain sentence per flag']]
      .map((n, i) => `<div class="ab ${i ? 'left' : ''}" style="left:${80 + i * 360}px;top:300px;width:300px;height:340px" data-s="${Math.max(0, i - 1)}">
        <div class="ab" style="left:60px;top:0;width:180px;height:180px;border-radius:50%;background:${i === 4 ? '#A8434F' : '#2F3540'};color:#fff;display:flex;align-items:center;justify-content:center">${ico(n[0], 90, 'currentColor', 1.5)}</div>
        <div class="ab" style="left:0;top:206px;width:300px;text-align:center;font:700 31px/1.15 var(--body)">${n[1]}</div>
        <div class="ab sub" style="left:0;top:286px;width:300px;text-align:center;font-size:24px">${n[2]}</div>
        ${i < 4 ? `<div class="ab" style="left:300px;top:72px;color:#B9BEC6">${ico('run', 44, 'currentColor', 1.6)}</div>` : ''}</div>`).join('')}
      <div class="ab" style="left:80px;top:700px;width:1760px;text-align:center;font:26px/1.4 var(--body);color:#555" data-s="3">Runs from the command line, or as one web page that works offline.</div>`,
    steps: [
      cap('It starts from an exact copy of the drive', 'It never changes the copy, and it records a digital fingerprint so anyone can check later that they have the same one.'),
      cap('It reads every file and asks questions about each one', 'Is it disguised? Is it locked? Does it stand out from its neighbors? On Windows drives it also compares the dates each record keeps.'),
      cap('Then it scores and ranks the files', 'A file rises only when several independent checks disagree about it, so noise in one record doesn’t put it at the top.'),
      cap('And every flag comes with a reason in plain English', 'Findings go to investigators, lawyers, commanders and juries, so anyone should be able to follow why a file was picked.'),
    ],
    notes: 'The tool opens an exact copy of a drive without changing it, reads every file, asks two sets of questions, and ranks the files by how many independent questions disagree about them. Every flag comes with a plain sentence. That matters in court: a jury has to understand a finding to weigh it. Let me show you the real thing.' });

  add({ part: 'How It Works', kind: 'content', title: 'Watch it read a real drive', secs: 60, screen: 'app', oneWay: true,
    enter: (c) => { if (c.scr.data.started && c.mode !== 'end') c.scr.reload(); c.scr.hidePtr(); c.scr.fit(true); },   // forward: a fresh drop zone; back: keep the finished run
    steps: [
      cap('This is the tool itself, running in a web browser', 'The browser edition: drop a drive image on the page and it reads it on your own computer. Nothing is uploaded.', (c) => { c.scr.fit(); }),
      cap('I drop in the Project 2 drive…', 'This replays the tool’s own run on the drive, recorded on my PC. Everything you see is drawn by the tool.', (c) => { startRun(c.scr, c.fast); c.live(followRun); }, { manual: true }),
      cap('From the whole drive down to a short list', '5,607 entries on the drive, 4,818 files examined after clutter is set aside, 164 with a clue, and 7 to look at first.', (c) => {
        c.live(null);
        openReport(c.scr, c.fast, () => { const k = [...rep().querySelectorAll('.card')].find((x) => /whole drive to short list/i.test(x.textContent)); c.scr.camEl(k, 24, { max: 1.7 }); c.done(); });
      }, { dur: 2500 }),
    ],
    notes: 'This is the tool itself, the browser edition. I\'m dropping in the Project 2 drive. This replays the tool\'s own recorded run on my computer, a little faster than real time. It reads the boot sector, then every file. Each square is a slice of the disk lighting up as a file stored there is read. Then the eight questions, the ranking, a SHA-256 fingerprint of the whole drive, and the Windows date checks. The whole thing took about half a minute. Out of 4,818 files, 164 have a clue and 7 are marked look first.' });

  add({ part: 'How It Works', cut: true, kind: 'content', title: 'Before any file: what the drive says about itself', secs: 25, screen: 'app',
    steps: [
      cap('The first sector describes the drive', 'How big a sector is, how many there are, and where the file table sits. The tool decodes it field by field.', (c) => {
        repTab(c.scr, 'drive', c.fast, () => { const h = rq('#hexv'); c.scr.camEl(h && h.closest('.card'), 20, { max: 1.6 }); });
      }),
      cap('Point at a field and its bytes light up', 'Total sectors is stored in eight bytes, read back to front: 2,538,206 sectors, or 1.2 GB. A quick way to confirm the tool read the drive correctly.', (c) => {
        repTab(c.scr, 'drive', true, () => {
          const f = [...rep().querySelectorAll('#p-drive [data-f]')].find((x) => /total sectors/i.test(x.textContent) && !x.closest('#hexv'));
          const grid = rq('#hexv') && rq('#hexv').closest('.grid');
          c.scr.camEl(grid ? grid.parentElement : f, 10, { max: 1.3 });
          setTimeout(() => c.scr.point(f, { hover: true, fx: 0.3, fast: c.fast }), c.fast ? 0 : 900);
        });
      }),
    ],
    notes: 'Before judging any file, the report shows what the drive says about itself. The boot sector says how the drive is laid out. When I point at Total sectors, its eight bytes light up, read in reverse order, and you get 2.5 million sectors, about 1.2 gigabytes. It\'s a quick way to confirm the tool read the drive correctly before trusting anything else.' });

  add({ part: 'How It Works', cut: true, kind: 'content', title: 'Eight first-look questions, for any drive', secs: 30, screen: 'app',
    steps: [
      cap('Each question compares what a file claims to be with what it holds', 'Many drives aren’t Windows system drives, like a USB stick, so these work on any drive. The numbers are how many Project 2 files each one flagged.', (c) => {
        c.scr.hidePtr();
        repTab(c.scr, 'how', c.fast, () => { mark(threeQ(), false); c.scr.camEl(howGrid(), 16, { max: 1.6 }); });
      }),
      cap('For example: disguised, odd one out, and never mentioned', 'Disguised compares a file’s name with its first bytes. Odd one out finds the only photo in a folder of programs. Never mentioned finds a file the folder’s own guides never name.', (c) => {
        repTab(c.scr, 'how', true, () => { mark(threeQ(), true); c.scr.camEl(howGrid(), 16, { max: 1.6 }); });
      }),
    ],
    notes: 'The first set is eight first-look questions that work on any drive, even a USB stick. Each compares what a file claims to be with what it actually holds. Is it disguised? Is something hidden after its end? Is it locked? Is a password written down? Does it stand out from its neighbors? Do the folder\'s own guides never mention it? Is it an archive full of personal files? Was it changed at an unusual time?' });

  add({ part: 'How It Works', cut: true, kind: 'content', title: 'Eleven date rules for Windows drives', secs: 40,
    html: `<div class="ab lab" style="left:90px;top:180px">Five records it compares</div>
      ${[['eye', 'Visible and protected dates', 'Master File Table'], ['book', 'Change journal', 'file system'], ['link', 'Shortcut files', 'File Explorer'], ['run', 'Prefetch files', 'Windows'], ['log', 'Event logs', 'Windows']]
        .map((r, i) => `<div class="ab" style="left:90px;top:${236 + i * 118}px;width:520px;height:100px;border-radius:16px;background:#F3F3F3" data-s="0">
          <div class="ab" style="left:22px;top:24px;color:#2F3540">${ico(r[0], 52, 'currentColor', 1.6)}</div>
          <div class="ab" style="left:96px;top:18px;font:700 28px/1.15 var(--body)">${r[1]}</div><div class="ab sub" style="left:96px;top:56px">written by ${r[2]}</div></div>`).join('')}
      <div class="ab lab" style="left:700px;top:180px" data-s="1">The rules, in the report’s own words</div>
      <div class="ab" style="left:700px;top:230px;width:1140px" data-s="1">
        ${[['R1', 'Its record-change date is before the journal’s own entry', ''], ['R2–R4', 'A shortcut disagrees with the file on its dates', ''], ['R5', 'It changed while nobody was logged on', ''], ['R6', 'Its visible date is older than the protected copy', 'what AXIOM checks'],
          ['R7', 'Its date was set to a round number of seconds', ''], ['R8', 'It was created later than its visible date says', 'new'], ['R9', 'A shortcut remembers a different creation date', 'new'], ['R10', 'Its date changed as an unusual program ran', ''], ['R11', 'It claims to be much older than its neighbors on disk', '']]
          .map((r) => `<div class="rule ${r[2] === 'new' ? 'new' : ''}" style="display:flex;align-items:center;gap:20px;height:60px;border-bottom:1px solid #E4E4E4;font:27px/1.2 var(--body)">
            <b style="width:112px;font-family:var(--mono);color:#2F3540">${r[0]}</b><span style="flex:1">${r[1]}</span>${r[2] ? `<span class="chip ${r[2] === 'new' ? 'gold' : 'line'}" ${r[2] === 'new' ? 'data-s="2"' : ''}>${r[2]}</span>` : ''}</div>`).join('')}</div>
      <div class="ab" style="left:90px;top:840px;width:1750px;font:700 25px/1.3 var(--body);color:#A8434F" data-s="3">Five warnings watch for missing records: a cleared log, a deleted journal, gaps in the log, a changed clock, programs that ran with no Prefetch.</div>`,
    steps: [
      cap('Windows keeps five records the date rules compare', 'Each is written by a different part of Windows, which is what makes it meaningful when they agree.'),
      cap('Each rule answers consistent, violated, or can’t check', 'If a record a rule needs is missing, the rule says so instead of quietly passing the file.'),
      cap('Two of the rules are new', 'The journal’s “file created” entry isn’t touched when someone later rewrites the visible date. And every shortcut keeps its own copy of its target’s creation date.'),
      cap('A missing record is a clue too', 'Deleting a record is often easier than faking one, so the tool reports records that were cleared or never written.'),
    ],
    notes: 'For Windows drives there is a second set: eleven date rules that compare five records. Each rule answers consistent, violated, or can\'t check. Two rules are new. The change journal\'s file-created entry isn\'t touched when someone later rewrites the date, so a journal entry well after the claimed creation date is strong evidence of back-dating. And every shortcut keeps a copy of its target\'s creation date. On top of that, five warnings treat a missing or cleared record as a clue.' });

  add({ part: 'How It Works', kind: 'content', title: 'Scoring: every check is a witness', secs: 45,
    html: `<div class="ab" style="left:90px;top:200px;width:560px;height:600px;border-radius:22px;background:#2F3540;color:#fff">
        <div class="ab" style="left:60px;top:70px;color:#fff">${ico('web', 110, 'currentColor', 1.4)}</div>
        <div class="ab" style="left:200px;top:100px;font:700 46px/1.1 var(--mono)">attr.html</div>
        <div class="ab" style="left:60px;top:300px;width:440px" data-s="2">
          <div style="font:700 150px/1 var(--head);color:#F1BE48">52</div>
          <div style="font:30px/1.3 var(--body);color:#cfd3da">out of 100</div></div></div>
      ${WIT.map(witRow).join('')}`,
    steps: [
      cap('Think of each check as a witness', 'Five checks could look at attr.html, a file on the Project 2 drive. The score is how many of them say something is wrong.'),
      cap('Three of the five say something is off', 'Its name says web page but it’s really a photo, it’s the only photo in its folder, and the folder’s pages never mention it.'),
      cap('Together: 52 out of 100', 'Rare clues count more than common ones, so a check that flags only two files outweighs one that flags a hundred. The exact weighting is in the paper.'),
    ],
    notes: 'Scoring is simple on purpose. Every check is a witness, and the score is how many of them say something is wrong, with rare clues counting more. For attr.html, three of five say something is off, which comes out to 52 out of 100. Every point traces back to a named check.' });

  add({ part: 'How It Works', kind: 'content', title: 'Every flag comes with a reason', secs: 35, screen: 'app',
    steps: [
      cap('The leads, ranked by how strongly the clues agree', 'Each row shows the score, the checks that fired, and a level: look first, worth a look, or minor.', (c) => {
        c.scr.hidePtr();
        repTab(c.scr, 'leads', c.fast, () => { const l = rq('#p-leads .acc-item'); camTop(c.scr, l && l.parentElement, 14); c.done(); });
      }, { dur: 2500 }),
      cap('Open one and it tells you why, in plain sentences', 'Each line is a sentence an examiner can repeat in a report, with the evidence printed under it: here, the bytes FF D8 FF that mark a photo.', (c) => {
        repTab(c.scr, 'leads', true, () => {
          const it = rq('#p-leads .acc-item[data-path$="attr.html"]');
          if (!it) return;
          const head = it.querySelector('.acc-head');
          const open = () => { setTimeout(() => { c.scr.camEl(it, 12, { max: 1.5 }); c.scr.hidePtr(); c.done(); }, c.fast ? 0 : 500); };
          if (it.classList.contains('open') || head.getAttribute('aria-expanded') === 'true') { open(); return; }
          camTop(c.scr, it.parentElement, 14);
          setTimeout(() => c.scr.point(head, { click: true, fx: 0.35, fast: c.fast }).then(open), c.fast ? 0 : 700);
        });
      }, { dur: 2200 }),
    ],
    notes: 'Opening a lead shows why it was picked. For attr.html, three independent questions agree: its name says web page but its first bytes say photo, it\'s the only photo in its folder, and the folder\'s pages name its neighbors but never it. Each line is something an examiner can repeat and defend.' });

  add({ part: 'Testing', kind: 'section', num: 3, title: 'How I Tested It', tag: 'Two course drives, my own answer keys, and checks locked in advance', secs: 6,
    notes: 'Next, how I tested it.' });

  add({ part: 'Testing', kind: 'content', title: 'Two drives I had already worked by hand', secs: 35,
    html: `${[['Project 1', 'USB-style drive', '2,246 files', '7 evidence files', 'development', 'line', 0], ['Project 2', 'Windows drive', '4,818 files', '16 evidence files', 'real test', 'rose', 2]]
      .map((d, i) => `<div class="card" style="left:${90 + i * 560}px;top:220px;width:520px;height:520px" data-s="0">
        <div class="ab" style="left:40px;top:44px;color:#2F3540">${ico('drive', 90, 'currentColor', 1.4)}</div>
        <div class="ab" style="left:40px;top:160px;font:700 48px/1.1 var(--head);color:#2F3540">${d[0]}</div>
        <div class="ab sub" style="left:40px;top:222px;font-size:28px">${d[1]}</div>
        <div class="ab" style="left:40px;top:290px;font:700 34px/1.5 var(--body)">${d[2]}<br>${d[3]}</div>
        <div class="ab" style="left:40px;top:430px" data-s="${d[6] || 1}"><span class="chip ${d[5]}" style="font-size:26px">${d[4]}</span></div></div>`).join('')}
      <div class="ab" style="left:1250px;top:220px;width:600px;height:560px">
        ${[['Built the checks on Project 1', 1, '#2F3540'], ['Locked them on 20 Oct', 2, '#A8434F'], ['Tested on Project 2', 2, '#2F3540']]
          .map((t, k) => `<div class="ab" style="left:0;top:${30 + k * 170}px;width:600px;height:120px" data-s="${t[1]}">
            <div class="ab" style="left:0;top:20px;width:76px;height:76px;border-radius:50%;background:${t[2]};color:#fff;font:700 34px/76px var(--body);text-align:center">${k + 1}</div>
            ${k < 2 ? '<div class="ab" style="left:36px;top:100px;width:4px;height:90px;background:#C6C6C6"></div>' : ''}
            <div class="ab" style="left:110px;top:36px;width:480px;font:700 34px/1.2 var(--body)">${t[0]}</div></div>`).join('')}</div>`,
    steps: [
      cap('The two drives from this course', 'I had already worked both by hand for the assignments, Project 1 in EnCase and Project 2 in FTK, so each has its own answer key.'),
      cap('Project 1 is a demonstration, not a test', 'I wrote the checks after examining Project 1, so its result shows the idea works but can’t prove it.'),
      cap('Project 2 is the real test', 'I locked the checks on October 20, before I examined Project 2, and an automated test fails if they change.'),
    ],
    notes: 'I tested it on the two drives from our course projects. I had worked both by hand, so each has an independent answer key. I built the checks on Project 1, locked them on October 20, and then tested on Project 2, so Project 2 is the fair test.' });

  add({ part: 'Testing', kind: 'content', title: 'Project 1: all seven found, six in the top ten', secs: 40,
    html: `<div class="ab lab" style="left:110px;top:190px">The tool’s top 20</div>
      ${rankStrip()}
      <div class="ab" style="left:110px;top:340px;font:24px/1.3 var(--body)"><span class="chip gold">evidence</span>&nbsp; <span class="chip rose">decoy</span></div>
      <div class="ab" style="left:420px;top:336px;font:700 28px/1.3 var(--body);color:#A8434F" data-s="2">Weak spot: #1 was a decoy</div>
      <div class="ab lab" style="left:110px;top:450px" data-s="1">Reading 12 files</div>
      ${[['Best single check', 4, '#B9BEC6'], ['All checks together', 6, '#F1BE48']].map((b, i) => `<div class="ab" style="left:110px;top:${510 + i * 110}px;width:1700px;height:90px" data-s="1">
        <div class="ab" style="left:0;top:22px;width:520px;font:700 28px/1.2 var(--body)">${b[0]}</div>
        <div class="ab bar" style="left:540px;top:12px;height:66px;width:${b[1] * 150}px;border-radius:10px;background:${b[2]};transition:width 1s cubic-bezier(.2,.7,.2,1)"></div>
        <div class="ab" style="left:${560 + b[1] * 150}px;top:18px;font:700 40px/1.2 var(--head)">${b[1]} of 7</div></div>`).join('')}
`,
    steps: [
      cap('All seven evidence files listed, six in the top ten', 'Out of 2,246 files, the tool listed 76. Every evidence file was among them, and all were in the top 16.'),
      cap('No single check found more than four', 'Head to head at the same budget: the unusual-time check flags 12 files and catches 4 pieces of evidence. The tool’s top 12 hold 6.'),
      cap('One weak spot, right at the top', 'Both decoys were listed too, and the number one file was a decoy. The two narrowest checks each flag a single file, so they win if you read just one.'),
    ],
    notes: 'On Project 1, the tool found all seven evidence files, six of them in its top ten, out of more than 2,000 files. No single check found more than four. At the same number of files reviewed, the unusual-time check catches 4 and the tool\'s top 12 hold 6. Its one weak spot was the very top file, which was a decoy.' });

  add({ part: 'Testing', kind: 'content', title: 'Project 2: the real test', secs: 45, screen: 'proof2',
    steps: [
      cap('The tool’s proof page: its list checked against my answer key', 'The tool found 7 of the 16 evidence files, 5 of them in its top ten, out of 4,818. That’s less than half.', (c) => {
        const d = c.scr.doc(), t = d.querySelector('[data-tab="summary"]');
        if (t && !t.classList.contains('on')) fire0(t);
        const k = find(d, /Did the tool point/, /decoys also listed/);
        if (k) c.scr.camEl(k, 20, { max: 1.8 }); else c.scr.fit();
      }),
      cap('Each check alone, against all of them together', 'This time the narrowest single checks did better at the very top of the list. Most misses were clues inside a file’s text, which the tool doesn’t read yet.', (c) => {
        const d = c.scr.doc(), t = d.querySelector('[data-tab="checks"]');
        const zoom = () => setTimeout(() => { const tb = d.querySelector('table'); c.scr.camEl(tb, 18, { max: 1.6 }); c.scr.hidePtr(); c.done(); }, c.fast ? 0 : 500);
        if (t && !t.classList.contains('on')) { c.scr.fit(); setTimeout(() => c.scr.point(t, { click: true, fast: c.fast }).then(zoom), c.fast ? 0 : 400); } else zoom();
      }, { dur: 1800 }),
    ],
    notes: 'Project 2 is the real test, with the questions locked. Out of 4,818 files, the tool found 7 of the 16 evidence files, 5 of them in its top ten. That\'s less than half, short of my first success criterion. And this time, the narrowest single checks did better when you only read the top one to three files.' });

  add({ part: 'Testing', cut: true, kind: 'content', title: 'Every miss has a clear reason', secs: 25,
    html: `${[['page', 'Text inside a file', ['A name on page 7 of a PDF', 'An email’s hidden header', 'A Word document’s “last saved by”'], 'The tool doesn’t read page text or document properties yet.'],
      ['key', 'A password written another way', ['“pswd =” in a web page', 'A password planted in a fake system file'], 'The password question looks for wording like “the password is.”'],
      ['photo', 'Files that look ordinary', ['Two photos with normal names in normal places', 'A browser cookies file', 'A locked ZIP with a .gz name'], 'Nothing about them disagreed, so no check fired.']]
      .map((g, i) => `<div class="card" style="left:${72 + i * 600}px;top:180px;width:576px;height:690px" data-s="${i}">
        <div class="ab" style="left:32px;top:30px;color:#A8434F">${ico(g[0], 52, 'currentColor', 1.6)}</div>
        <div class="ab" style="left:104px;top:36px;width:440px;font:700 32px/1.15 var(--body)">${g[1]}</div>
        <div class="ab" style="left:32px;top:150px;width:510px;font:27px/1.35 var(--body)">${g[2].map((t) => `<div style="margin-bottom:16px;padding-left:22px;text-indent:-22px">•&nbsp; ${t}</div>`).join('')}</div>
        <div class="ab" style="left:32px;top:520px;width:510px;font:700 25px/1.35 var(--body);color:#2F3540">${g[3]}</div></div>`).join('')}`,
    steps: [
      cap('Three of the nine misses were text inside a file', 'The evidence was there, just somewhere the tool doesn’t look yet.'),
      cap('Two were passwords written in a way it didn’t expect', 'FTK’s own index search missed “pswd” too. I only found it with a live search.'),
      cap('And four simply looked ordinary', 'A combined score can only rank what at least one check notices. These point to where the tool should look next.'),
    ],
    notes: 'Every one of the nine misses has a clear reason. Three were text inside a file, like a name on page 7 of a PDF or a Word document\'s last-saved-by field. Two were passwords written another way, like pswd equals. And four just looked ordinary. None of these is something the tool reads yet, which tells me where to go next.' });

  add({ part: 'Testing', cut: true, kind: 'content', title: 'The date rules found something else', secs: 40, screen: 'app',
    steps: [
      cap('A pattern across the whole drive', 'On almost every file, the visible date is older than the protected copy (R6) and set to a round number of seconds (R7).', (c) => {
        const s = c.scr;
        openReport(s, true, () => {
          const tab = ad('#apptabs [data-p="dates"]');
          const zoom = () => setTimeout(() => {
            const d = rep(); const box = d && [...d.querySelectorAll('.card, section, div')].find((x) => /drive-wide pattern/i.test(x.textContent) && x.getBoundingClientRect().height < 300 && x.getBoundingClientRect().height > 60);
            if (box) s.camEl(box, 18, { max: 1.6 }); s.hidePtr();
          }, c.fast ? 100 : 900);
          if (tab.classList.contains('on')) { zoom(); return; }
          s.fit(); setTimeout(() => s.point(tab, { click: true, fast: c.fast }).then(zoom), c.fast ? 0 : 500);
        });
      }),
      cap('Nearly every visible date was reset to one moment', '4,564 files say they last changed on 2 Oct 2011 at 11:57:01. The protected dates show the files were really written in two batches, six years apart.', (c) => {
        const d = rep(); const row = d && [...d.querySelectorAll('div, li, tr')].find((x) => /^R6/.test(x.textContent.trim()) && x.getBoundingClientRect().height < 80);
        if (row) c.scr.camEl(row.parentElement, 14, { max: 1.6 });
      }),
      cap('A clue on every file can’t single out any one of them', 'So the scoring gives these rules almost no weight, and the report raises them as a finding about the drive as a whole.'),
    ],
    notes: 'The date rules found something different: a pattern across the whole drive. On almost every file, the visible date is older than the protected copy, and it\'s set to a round number of seconds. Nearly every visible date was reset to one moment in October 2011, while the protected dates show the files were really written in two batches six years apart. A clue that fires on every file can\'t single out any one of them, so the score gives it almost no weight, and the report flags it as a finding about the whole drive. That\'s also a weakness of the date check commercial tools rely on: on its own, it pointed at nothing.' });

  add({ part: 'Testing', kind: 'content', title: 'Success criteria, set before Project 2', secs: 30,
    html: `${[['Finds half the evidence', '7 of 16', 0], ['Beats every single check', 'not at the very top', 0], ['Explains every top flag', 'all twenty', 1], ['Explains every miss', 'all nine', 1]]
      .map((r, i) => `<div class="ab" style="left:110px;top:${200 + i * 160}px;width:1700px;height:130px;border-radius:18px;background:#F7F7F7" data-s="${i}">
        <div class="ab" style="left:28px;top:25px;width:80px;height:80px;border-radius:50%;background:${r[2] ? '#2F3540' : '#A8434F'};color:#fff;display:flex;align-items:center;justify-content:center">${ico(r[2] ? 'check' : 'x', 46, 'currentColor', 2.6)}</div>
        <div class="ab" style="left:140px;top:40px;width:900px;font:700 40px/1.2 var(--body)">${r[0]}</div>
        <div class="ab" style="left:1100px;top:40px;width:560px;text-align:right;font:700 34px/1.2 var(--body);color:${r[2] ? '#2F3540' : '#A8434F'}">${r[1]}</div></div>`).join('')}`,
    steps: [
      cap('Criterion 1 was not met', 'I set four criteria before running Project 2, and I’m reporting them as found.'),
      cap('Criterion 2 was not met either', 'Combining beat the broad checks, but not the narrowest ones at the very top of the list.'),
      cap('Criterion 3 was met', 'Every flag in the top twenty is explained in plain words by the report alone.'),
      cap('Criterion 4 was met', 'Every missed evidence file is explained by something the tool does and doesn’t examine.'),
    ],
    notes: 'I set four success criteria before running Project 2. The first two were not met: it listed under half the evidence, and it didn\'t beat the narrowest single checks at the very top of the list. The last two were met: every top-twenty flag is explained in plain words, and every miss is explained by what the tool reads. I\'m reporting that as found.' });

  add({ part: 'Wrap-up', kind: 'section', num: 4, title: 'What It Means', tag: 'Limits, and where the tool goes next', secs: 6,
    notes: 'To wrap up.' });

  add({ part: 'Wrap-up', kind: 'content', title: 'Limits and next steps', secs: 40,
    html: `${[['Limits', '#A8434F', [['drive', 'Only two drives'], ['key', 'One examiner’s answer key'], ['file', 'Planted evidence, not real attackers']]],
        ['Next steps', '#2F3540', [['page', 'Read the text inside files'], ['shield', 'Test on a real Windows drive'], ['list', 'Add more drives with answer keys']]]]
      .map((c, i) => `<div class="card" style="left:${90 + i * 880}px;top:200px;width:820px;height:620px;border-color:${c[1]}" data-s="${i}">
        <div class="ab lab" style="left:44px;top:40px;color:${c[1]}">${c[0]}</div>
        ${c[2].map((r, k) => `<div class="ab" style="left:44px;top:${120 + k * 150}px;color:${c[1]}">${ico(r[0], 72, 'currentColor', 1.5)}</div>
          <div class="ab" style="left:150px;top:${136 + k * 150}px;width:640px;font:700 36px/1.2 var(--body)">${r[1]}</div>`).join('')}</div>`).join('')}`,
    steps: [
      cap('What this test can and can’t tell you', 'Two drives is a small sample, each answer key is my own work, and the evidence was planted for class. A capable attacker who knows which records a tool compares would try to fix all of them, which is why a missing record is a clue too.'),
      cap('Where it goes next', 'The misses point the way: read what’s inside files, test the Windows rules on a real drive with known tampering, and add more drives with answer keys. The answer keys and test data already ship with the tool.'),
    ],
    notes: 'Two drives is a very small sample, each answer key is one examiner\'s findings, and both drives are teaching cases, not real attackers. Next: read the text inside files, test the Windows rules on a real drive, and add more drives with independent answer keys.' });

  add({ part: 'Wrap-up', kind: 'content', title: 'Want the details? Read the paper', secs: 20,
    html: `<div class="card" style="left:90px;top:200px;width:1100px;height:600px" data-s="0">
        <div class="ab" style="left:50px;top:50px;color:#2F3540">${ico('page', 120, 'currentColor', 1.4)}</div>
        <div class="ab" style="left:200px;top:62px;width:860px;font:700 40px/1.2 var(--head);color:#2F3540">Cross-Checking Windows Artifacts to Detect Anti-Forensic Tampering</div>
        ${[['list', 'Full results for both drives'], ['search', 'Every check and how it works'], ['scale', 'How the score is worked out'], ['file', 'Every missed file, explained']]
          .map((r, k) => `<div class="ab" style="left:${50 + (k % 2) * 520}px;top:${300 + Math.floor(k / 2) * 130}px;color:#A8434F">${ico(r[0], 64, 'currentColor', 1.5)}</div>
            <div class="ab" style="left:${140 + (k % 2) * 520}px;top:${312 + Math.floor(k / 2) * 130}px;width:400px;font:700 32px/1.25 var(--body)">${r[1]}</div>`).join('')}</div>
      <div class="ab" style="left:1350px;top:230px;width:400px;height:400px;background:#fff;border-radius:18px;padding:22px;box-shadow:0 4px 18px rgba(0,0,0,.12)"><img src="qr-paper.svg" alt="QR code for the paper" style="width:356px;height:356px"></div>
      <div class="ab" style="left:1350px;top:650px;width:400px;text-align:center;font:700 26px/1.3 var(--body);color:#9C7400"><a href="../../../view/?d=ads-paper" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">Scan to read the paper</a></div>`,
    notes: 'I kept this talk high level. If you want the full results, how each check works, how the score is worked out, or why each missed file was missed, it\'s all in the paper. Scan the code to read it.' });

  add({ part: 'Wrap-up', kind: 'closing', title: 'Questions?', secs: 10,
    html: `<div class="ab" style="left:115px;top:250px;font:700 120px/1 var(--head);color:#2F3540">Questions?</div>
      <div class="ab" style="left:120px;top:420px;width:1000px;font:36px/1.35 var(--body);color:#A8434F">Thank you. The tool, the paper and these slides are on my portfolio.</div>
      <div class="ab" style="left:120px;top:560px;width:1000px;font:30px/1.5 var(--body)">
        <a href="../tool/Artifact%20Disagreement%20Scorer.html" target="_blank" rel="noopener" style="color:#1A1A1A">Try the tool in your browser</a><br>
        <a href="../../../view/?d=ads-paper" target="_blank" rel="noopener" style="color:#1A1A1A">Read the paper</a><br>
        <a href="../" style="color:#1A1A1A">captainrussell.github.io/Portfolio/projects/ads</a></div>
      <div class="ab" style="left:1350px;top:300px;width:400px;height:400px;background:#fff;border-radius:18px;padding:22px;box-shadow:0 4px 18px rgba(0,0,0,.12)"><img src="qr.svg" alt="QR code for the project page" style="width:356px;height:356px"></div>
      <div class="ab" style="left:1350px;top:720px;width:400px;text-align:center;font:700 24px/1.3 var(--body);color:#9C7400">Scan for the tool and paper</div>`,
    notes: 'That\'s my project. The tool, the paper and these slides are all on my portfolio if you want to try it yourself. I\'m happy to take questions.' });

  window.DECK = { slides: S.filter((x) => !x.cut), screens: SCREENS };   // slides marked cut stay here, out of the talk
})();
