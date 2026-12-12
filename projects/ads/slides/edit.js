/* edit.js: change slide text in the deck itself, the same way as the Storm HQ Financial Readiness and Cyberwarfare decks.
 *
 * E (or the pencil in the bar) turns edit mode on. Click any text on a slide (titles, cards, captions), change it, Save.
 * Changes are kept per slide in this browser (localStorage ads-deck-edits-v1) and put back every time the slide draws.
 * Push to deck commits them to edits.json next to this file, so every computer gets them: it uses a GitHub token kept
 * only in this browser (fine-grained, Contents read and write on CaptainRussell/Portfolio). Copy changes / Paste changes
 * move unpushed edits by hand. A local null means "put the original back". Edits change the slides, not the tool pages.
 */
(function () {
  'use strict';
  const D = window.DECK, frame = document.getElementById('frame');
  if (!D || !frame || new URLSearchParams(location.search).has('script')) return;
  const EKEY = 'ads-deck-edits-v1', TKEY = 'ads-deck-gh-v1';
  const REPO = 'CaptainRussell/Portfolio', EPATH = 'projects/ads/slides/edits.json', BRANCH = 'main';
  const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const $ = (sel, root) => (root || document).querySelector(sel);
  let EDITS = {}, SHARED = {};
  try { EDITS = JSON.parse(localStorage.getItem(EKEY) || '{}') || {}; } catch (e) { EDITS = {}; }
  const saveEdits = () => { try { localStorage.setItem(EKEY, JSON.stringify(EDITS)); } catch (e) { /* private window */ } };
  const keyOf = (spec) => 'slide:' + String(spec.title || '').replace(/<[^>]+>/g, '');
  const cur = () => (D.now ? D.now() : null);
  const editsFor = (k) => { const m = Object.assign({}, SHARED[k] || {}, EDITS[k] || {}); Object.keys(m).forEach((t) => { if (m[t] == null) delete m[t]; }); return m; };
  const mergeEdits = (base, add) => {
    const o = JSON.parse(JSON.stringify(base || {}));
    Object.entries(add || {}).forEach(([k, m]) => { o[k] = o[k] || {}; Object.entries(m || {}).forEach(([t, v]) => { if (v == null) delete o[k][t]; else o[k][t] = v; }); if (!Object.keys(o[k]).length) delete o[k]; });
    return o;
  };
  const count = () => Object.values(EDITS).reduce((a, m) => a + Object.keys(m).length, 0);

  // ---- put the edits on the slide (text nodes whose trimmed text matches an original)
  let applying = false;
  function applyEdits() {
    const c = cur(); if (!c || applying) return;
    const map = editsFor(keyOf(c.spec)), keys = Object.keys(map);
    if (!keys.length) return;
    applying = true;
    try {
      const w = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const t = n.__orig != null ? n.__orig : n.data.trim();
        if (!t || !(t in map)) continue;
        const want = n.data.match(/^\s*/)[0] + map[t] + n.data.match(/\s*$/)[0];
        n.__orig = t;
        if (n.data !== want) n.data = want;
      }
    } finally { applying = false; }
  }
  function restoreAll() {   // back to the originals, before the edits are laid on again
    applying = true;
    try {
      const w = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.__orig != null) { n.data = n.data.match(/^\s*/)[0] + n.__orig + n.data.match(/\s*$/)[0]; delete n.__orig; }
    } finally { applying = false; }
  }
  const refresh = () => { restoreAll(); applyEdits(); };
  new MutationObserver(() => { if (!applying) applyEdits(); }).observe(frame, { subtree: true, childList: true, characterData: true });
  fetch('edits.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).then((o) => { SHARED = o || {}; refresh(); }).catch(() => {});

  // ---- the panel
  const st = document.createElement('style');
  st.textContent = `html.editing #frame { cursor: text; }
    html.editing #frame :is(div,span,b,em,a):hover { outline: 2px dashed #F1BE48; outline-offset: 3px; }
    #adsedit { position: fixed; left: 50%; bottom: 72px; transform: translateX(-50%); z-index: 90; width: min(760px, calc(100vw - 32px)); background: #2F3540; color: #ececee; border: 2px solid #F1BE48; border-radius: 16px; padding: 14px 16px; font: 600 15px/1.4 Calibri, "Deck Sans", system-ui, sans-serif; box-shadow: 0 18px 50px rgba(0,0,0,.45); }
    #adsedit[hidden] { display: none; }
    #adsedit .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    #adsedit .msg { flex: 1; min-width: 200px; color: #cfd3da; }
    #adsedit .msg b { color: #F1BE48; }
    #adsedit textarea, #adsedit input { width: 100%; box-sizing: border-box; margin: 10px 0; padding: 10px 12px; border-radius: 10px; border: 1px solid #4a5160; background: #1d222b; color: #fff; font: 600 18px/1.35 Calibri, "Deck Sans", system-ui, sans-serif; }
    #adsedit textarea { min-height: 74px; resize: vertical; }
    #adsedit button { font: 700 14px Calibri, "Deck Sans", system-ui, sans-serif; padding: 8px 14px; border-radius: 999px; border: 1px solid #4a5160; background: #3a414e; color: #ececee; cursor: pointer; }
    #adsedit button.go { background: #1f7a52; border-color: #3fd69a; }
    #adsedit button.gold { background: #F1BE48; border-color: #F1BE48; color: #16161a; }
    #adsedit .orig { color: #aab0bd; font-weight: 500; font-size: 13px; }
    #adsedit a { color: #F1BE48; }
    .dcbar [data-act=edit] svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .dcbar [data-act=edit].on { background: #F1BE48; color: #16161a; }`;
  document.head.appendChild(st);
  const ep = document.createElement('div');
  ep.id = 'adsedit'; ep.hidden = true; ep.setAttribute('role', 'dialog'); ep.setAttribute('aria-label', 'Edit slide text');
  document.body.appendChild(ep);
  const pen = document.createElement('button');
  pen.type = 'button'; pen.dataset.act = 'edit'; pen.title = 'Edit slide text (E)';
  pen.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg>';
  const placePen = () => { const h = document.querySelector('nav.dcbar [data-act=help]'); if (h && !pen.isConnected) h.parentNode.insertBefore(pen, h); };
  placePen(); setTimeout(placePen, 0);

  let editing = false, target = null;
  function idle(note) {
    target = null;
    const n = count();
    ep.innerHTML = `<div class="row"><span class="msg"><b>Edit mode.</b> Click any text on the slide to change it. ${note || (n ? `${n} change${n === 1 ? '' : 's'} on this computer only.` : 'Everything here is in the shared deck.')}</span>
      ${n ? '<button type="button" class="go" data-e="push">Push to deck</button>' : ''}<button type="button" data-e="copy">Copy changes</button><button type="button" data-e="paste">Paste changes</button><button type="button" class="gold" data-e="done">Done</button></div>`;
  }
  function setEditing(on) {
    editing = on;
    document.documentElement.classList.toggle('editing', on);
    pen.classList.toggle('on', on);
    ep.hidden = !on;
    if (on) idle();
  }
  function openEditor(node) {
    const c = cur(), k = keyOf(c.spec), orig = node.__orig != null ? node.__orig : node.data.trim();
    target = { k, orig };
    const now = editsFor(k)[orig];
    ep.innerHTML = `<div class="row"><span class="msg"><b>Slide ${c.idx + 1}.</b> Change the text, then Save.</span></div>
      <textarea aria-label="New text"></textarea>
      ${now != null ? `<div class="orig">Original: ${esc(orig)}</div>` : ''}
      <div class="row" style="margin-top:8px"><span class="msg"></span>${now != null ? '<button type="button" data-e="reset">Put the original back</button>' : ''}<button type="button" data-e="cancel">Cancel</button><button type="button" class="go" data-e="save">Save</button></div>`;
    const ta = $('textarea', ep); ta.value = now != null ? now : orig; ta.focus(); ta.select();
  }
  // the text under the pointer: the visible text node on this slide whose box holds the point
  const shown = (el) => { try { return el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true; } catch (e) { return true; } };
  function textAt(e) {
    const x = e.clientX, y = e.clientY, r = document.createRange();
    let best = null, near = null, nd = 1e9;
    const w = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      if (!t.data.trim() || !t.parentElement || !shown(t.parentElement)) continue;
      r.selectNodeContents(t);
      for (const b of r.getClientRects()) {
        if (!b.width || !b.height) continue;
        if (x >= b.left - 2 && x <= b.right + 2 && y >= b.top - 2 && y <= b.bottom + 2) best = t;
        const d = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));
        if (d < nd) { nd = d; near = t; }
      }
    }
    return best || (nd < 24 ? near : null);
  }
  // in edit mode a click on the slide picks text instead of moving on
  window.addEventListener('click', (e) => {
    if (!editing || !e.target.closest || !e.target.closest('#viewport')) return;
    e.preventDefault(); e.stopPropagation();
    const n = textAt(e); if (n) openEditor(n);
  }, true);
  window.addEventListener('contextmenu', (e) => { if (editing && e.target.closest && e.target.closest('#viewport')) e.stopPropagation(); }, true);

  // ---- push: one commit to edits.json on main, through the GitHub API, with a token kept in this browser
  const token = () => { try { return localStorage.getItem(TKEY) || ''; } catch (e) { return ''; } };
  const b64 = (txt) => btoa(String.fromCharCode(...new TextEncoder().encode(txt)));
  const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  async function push() {
    const tk = token(); if (!tk) throw new Error('no token');
    const api = `https://api.github.com/repos/${REPO}/contents/${EPATH}`, h = { Authorization: 'Bearer ' + tk, Accept: 'application/vnd.github+json' };
    let sha, base = {};
    const g = await fetch(`${api}?ref=${BRANCH}`, { headers: h, cache: 'no-store' });
    if (g.ok) { const f = await g.json(); sha = f.sha; try { base = JSON.parse(unb64(f.content)); } catch (e) { base = {}; } }   // the latest shared edits, in case another computer pushed
    else if (g.status !== 404) throw new Error(g.status === 401 || g.status === 403 ? 'GitHub turned the token down. Check that it can write to the Portfolio.' : 'GitHub answered ' + g.status + '.');
    const next = mergeEdits(base, EDITS), n = count();
    const p = await fetch(api, { method: 'PUT', headers: h, body: JSON.stringify({ message: `ADS slides: ${n} text edit${n === 1 ? '' : 's'} from the deck`, content: b64(JSON.stringify(next, null, 1) + '\n'), branch: BRANCH, sha }) });
    if (!p.ok) throw new Error(p.status === 409 ? 'Someone pushed at the same moment. Try again.' : 'GitHub answered ' + p.status + '.');
    SHARED = next; EDITS = {}; saveEdits(); refresh();
    return n;
  }
  function askToken() {
    ep.innerHTML = `<div class="row"><span class="msg"><b>Push to deck</b> needs a GitHub token, once per computer. Make a fine-grained token with <b>Contents: Read and write</b> on the Portfolio repository only (<a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">make one</a>). It stays in this browser.</span></div>
      <input type="password" aria-label="GitHub token" autocomplete="off" spellcheck="false">
      <div class="row"><span class="msg"></span><button type="button" data-e="cancel">Cancel</button><button type="button" class="go" data-e="savetoken">Save and push</button></div>`;
    $('input', ep).focus();
  }
  function runPush(b) {
    if (b) { b.disabled = true; b.textContent = 'Pushing...'; }
    push().then((n) => idle(`Pushed ${n} change${n === 1 ? '' : 's'}. Every computer gets ${n === 1 ? 'it' : 'them'} in a minute or two.`),
      (err) => (err.message === 'no token' ? askToken() : idle('Not pushed: ' + esc(err.message || String(err)))));
  }
  function showText(txt) {
    ep.innerHTML = `<div class="row"><span class="msg"><b>Copy this</b> (select all, then copy).</span></div><textarea aria-label="Your changes" readonly></textarea><div class="row"><span class="msg"></span><button type="button" data-e="cancel">Back</button></div>`;
    const ta = $('textarea', ep); ta.value = txt; ta.focus(); ta.select();
  }
  ep.addEventListener('click', (e) => {
    const b = e.target.closest('[data-e]'); if (!b) return;
    const a = b.dataset.e;
    if (a === 'done') setEditing(false);
    else if (a === 'cancel') idle();
    else if (a === 'save' && target) {
      const v = $('textarea', ep).value.replace(/\s+/g, ' ').trim();
      const m = EDITS[target.k] = EDITS[target.k] || {}, inShared = SHARED[target.k] && target.orig in SHARED[target.k];
      if (!v || v === target.orig) { if (inShared) m[target.orig] = null; else delete m[target.orig]; } else m[target.orig] = v;
      if (!Object.keys(m).length) delete EDITS[target.k];
      saveEdits(); refresh(); idle('Saved.');
    } else if (a === 'reset' && target) {
      const inShared = SHARED[target.k] && target.orig in SHARED[target.k];
      if (inShared) (EDITS[target.k] = EDITS[target.k] || {})[target.orig] = null;
      else { const m = EDITS[target.k]; if (m) { delete m[target.orig]; if (!Object.keys(m).length) delete EDITS[target.k]; } }
      saveEdits(); refresh(); idle('Put back.');
    } else if (a === 'push') runPush(b);
    else if (a === 'savetoken') {
      const v = $('input', ep).value.trim(); if (!v) return;
      try { localStorage.setItem(TKEY, v); } catch (err) { /* private window */ }
      runPush(null);
    } else if (a === 'copy') {
      const txt = 'ADS-EDITS ' + JSON.stringify(EDITS);
      const ok = () => idle('Copied. Paste it on another computer, or send it to have it built into the deck.');
      try { navigator.clipboard.writeText(txt).then(ok, () => showText(txt)); } catch (err) { showText(txt); }
    } else if (a === 'paste') {
      ep.innerHTML = `<div class="row"><span class="msg"><b>Paste changes</b> copied from another computer. They're added to what's here.</span></div><textarea aria-label="Changes"></textarea>
        <div class="row"><span class="msg"></span><button type="button" data-e="cancel">Cancel</button><button type="button" class="go" data-e="load">Add them</button></div>`;
      $('textarea', ep).focus();
    } else if (a === 'load') {
      try {
        const o = JSON.parse($('textarea', ep).value.trim().replace(/^ADS-EDITS\s*/, ''));
        Object.entries(o).forEach(([k, m]) => { if (m && typeof m === 'object') EDITS[k] = Object.assign(EDITS[k] || {}, m); });
        saveEdits(); refresh(); idle('Added.');
      } catch (err) { $('.msg', ep).textContent = 'That didn\'t look like copied changes. Try copying again.'; }
    }
  });
  pen.addEventListener('click', (e) => { e.stopPropagation(); pen.blur(); setEditing(!editing); });
  // keys: E toggles; while the panel has focus, keys stay in it (Enter saves, Esc backs out)
  window.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('#adsedit')) { e.stopImmediatePropagation(); if (e.key === 'Escape') idle(); else if (e.key === 'Enter' && !e.shiftKey && target) { e.preventDefault(); $('[data-e=save]', ep).click(); } return; }
    if ((e.key === 'e' || e.key === 'E') && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopImmediatePropagation(); setEditing(!editing); }
    else if (e.key === 'Escape' && editing) { e.stopImmediatePropagation(); setEditing(false); }
  }, true);
})();
