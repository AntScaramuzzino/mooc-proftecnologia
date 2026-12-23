/* MOOC: barra dei moduli, avanzamento, quiz, flashcard, glossario.
   Tutto resta nel browser: nessun accesso, nessun dato inviato. */

(function () {
  // Le chiavi portano lo slug del corso: tutti i MOOC stanno sullo stesso dominio.
  const CORSO = (window.MOOC_MANIFEST && window.MOOC_MANIFEST.corso) || 'mooc';
  const STORAGE_KEY = CORSO + ':progresso';

  // Mapping fra slug della pagina e slug del modulo (dal path)
  function currentModuleSlug() {
    const path = location.pathname.replace(/\/$/, '');
    const m = path.match(/\/(\d{2}-[^/]+)\//);
    if (m) return m[1];
    // fallback: header data-modulo
    const header = document.querySelector('.course-page-header[data-modulo]');
    return header ? header.getAttribute('data-modulo') : null;
  }

  function getProgress() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); }
    catch (e) { return {}; }
  }
  function saveProgress(p) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch (e) {}
  }
  function setItemCompleted(moduleSlug, itemId) {
    if (!moduleSlug || !itemId) return;
    const p = getProgress();
    p[moduleSlug] = p[moduleSlug] || { items: {} };
    p[moduleSlug].items = p[moduleSlug].items || {};
    if (p[moduleSlug].items[itemId]) return;
    p[moduleSlug].items[itemId] = { done: true, ts: Date.now() };
    p[moduleSlug].ts = Date.now();
    saveProgress(p);
    refreshSidebar();
    refreshModuleCompletion(moduleSlug);
  }
  function setModuleCompleted(slug, done) {
    const p = getProgress();
    p[slug] = p[slug] || { items: {} };
    p[slug].completed = !!done;
    p[slug].ts = Date.now();
    saveProgress(p);
    refreshSidebar();
  }
  function getModuleItems(slug) {
    const p = getProgress();
    return (p[slug] && p[slug].items) || {};
  }

  // ============ SIDEBAR: custom collassabile + green check ============
  const KNOWN_ITEM_ANCHORS = [
    'leggere-dispensa',
    'provare-esercizi',
    'costruire-scheda',
    'verificare-quiz',
    'ripassare-flashcard',
    'consultare-glossario',
  ];

  // Costruisce la sidebar custom basata su window.MOOC_MANIFEST
  function buildCustomSidebar() {
    const manifest = window.MOOC_MANIFEST;
    if (!manifest || !manifest.modules) return;
    const nav = document.querySelector('.md-sidebar--primary nav.md-nav--primary > ul.md-nav__list');
    if (!nav) return;
    if (nav.__moocBuilt) return;
    nav.__moocBuilt = true;

    // Calcola path-prefix relativo alla root del sito (gestisce file:// e http://)
    // Esempio: se sono in 01-modulo/index.html, root è '../'
    const path = location.pathname;
    let prefix = '';
    const depth = path.split('/').slice(0, -1).filter(p => p && p !== '/').length;
    if (path.includes('/01-') || path.includes('/02-') || path.includes('/03-') || path.includes('/04-') || path.includes('/05-')
        || /\/[0-9]{2}-/.test(path)) {
      prefix = '../';
    }

    const curSlug = currentModuleSlug();
    const progress = getProgress();

    // Pulisci nav esistente
    nav.innerHTML = '';

    // Helper: crea voce link top-level
    function topItem(label, href, extras = {}) {
      const li = document.createElement('li');
      li.className = 'md-nav__item';
      const a = document.createElement('a');
      a.className = 'md-nav__link';
      a.href = href;
      const span = document.createElement('span');
      span.className = 'md-ellipsis';
      span.textContent = label;
      a.appendChild(span);
      Object.entries(extras).forEach(([k, v]) => a.setAttribute(k, v));
      li.appendChild(a);
      return li;
    }

    // Home
    nav.appendChild(topItem('Home', prefix + 'index.html', {'data-mooc-skip': 'true'}));

    // Moduli
    manifest.modules.forEach((mod, idx) => {
      const isCurrent = mod.slug === curSlug;
      const modProg = progress[mod.slug] || {};
      const modCompleted = !!modProg.completed;
      const itemsDone = modProg.items || {};

      const li = document.createElement('li');
      li.className = 'md-nav__item mooc-module-item' + (isCurrent ? ' mooc-current' : '') + (isCurrent ? ' expanded' : '');

      // Riga modulo (cliccabile per espandere + freccia)
      const row = document.createElement('div');
      row.className = 'mooc-mod-row';

      // Link al modulo
      const a = document.createElement('a');
      a.className = 'md-nav__link mooc-mod-link';
      a.href = prefix + mod.slug + '/index.html';
      if (modCompleted) a.setAttribute('data-mooc-completed', 'true');

      const eyebrow = document.createElement('span');
      eyebrow.className = 'mooc-mod-eyebrow';
      eyebrow.textContent = 'Modulo ' + (idx + 1);

      const title = document.createElement('span');
      title.className = 'mooc-mod-title';
      // Strip "Modulo N — " dal titolo se presente
      const cleanTitle = mod.title.replace(/^Modulo\s+\d+\s*[-—–:]\s*/, '');
      title.textContent = cleanTitle;

      a.appendChild(eyebrow);
      a.appendChild(title);
      row.appendChild(a);

      // Chevron toggle
      const toggle = document.createElement('button');
      toggle.className = 'mooc-mod-toggle';
      toggle.type = 'button';
      toggle.setAttribute('aria-label', 'Espandi/comprimi modulo');
      toggle.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24"><path fill="currentColor" d="M7 10l5 5 5-5z"/></svg>';
      toggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        li.classList.toggle('expanded');
      });
      row.appendChild(toggle);

      li.appendChild(row);

      // Sub-items (attività)
      const sub = document.createElement('ul');
      sub.className = 'md-nav__list mooc-mod-items';
      mod.items.forEach(item => {
        const subLi = document.createElement('li');
        subLi.className = 'md-nav__item mooc-item';
        const subA = document.createElement('a');
        subA.className = 'md-nav__link mooc-item-link';
        // Se l'item ha un href esplicito (es. quiz.html), usa quello.
        // Altrimenti fallback all'anchor della pagina del modulo.
        if (item.href) {
          subA.href = prefix + mod.slug + '/' + item.href;
        } else {
          subA.href = prefix + mod.slug + '/index.html#' + item.id;
        }
        subA.setAttribute('data-mooc-item', 'true');
        if (itemsDone[item.id]) subA.setAttribute('data-mooc-item-completed', 'true');
        const subSpan = document.createElement('span');
        subSpan.className = 'md-ellipsis';
        subSpan.textContent = item.label;
        subA.appendChild(subSpan);
        subLi.appendChild(subA);
        sub.appendChild(subLi);
      });
      li.appendChild(sub);

      nav.appendChild(li);
    });

    // Portfolio, Glossario, Bibliografia e Informazioni
    if (manifest.hasPortfolio) {
      nav.appendChild(topItem('Il mio portfolio', prefix + 'portfolio.html', {'data-mooc-skip': 'true'}));
    }
    if (manifest.hasGlossario) {
      nav.appendChild(topItem('Glossario', prefix + 'glossario.html', {'data-mooc-skip': 'true'}));
    }
    if (manifest.hasBibliografia) {
      nav.appendChild(topItem('Bibliografia', prefix + 'bibliografia.html', {'data-mooc-skip': 'true'}));
    }
    nav.appendChild(topItem('Informazioni', prefix + 'about.html', {'data-mooc-skip': 'true'}));
  }

  function refreshSidebar() {
    const manifest = window.MOOC_MANIFEST;
    if (!manifest) return;
    const progress = getProgress();
    const curSlug = currentModuleSlug();
    document.querySelectorAll('.mooc-module-item').forEach(li => {
      const modLink = li.querySelector('.mooc-mod-link');
      if (!modLink) return;
      const m = (modLink.getAttribute('href') || '').match(/(\d{2}-[a-z0-9-]+)\/index\.html/);
      if (!m) return;
      const slug = m[1];
      const modProg = progress[slug] || {};
      // Stato modulo
      if (modProg.completed) modLink.setAttribute('data-mooc-completed', 'true');
      else modLink.removeAttribute('data-mooc-completed');
      // Sub-items
      const itemsDone = modProg.items || {};
      li.querySelectorAll('.mooc-item-link').forEach(a => {
        const href = a.getAttribute('href') || '';
        // Match: anchor (#item-id) oppure sotto-pagina (es. quiz.html)
        let itemId = null;
        const ah = href.match(/#([a-z-]+)$/);
        if (ah) {
          itemId = ah[1];
        } else if (href.endsWith('quiz.html')) {
          itemId = 'verificare-quiz';
        }
        if (!itemId) return;
        if (itemsDone[itemId]) a.setAttribute('data-mooc-item-completed', 'true');
        else a.removeAttribute('data-mooc-item-completed');
      });
    });
  }

  function refreshModuleCompletion(moduleSlug) {
    // Auto-segna modulo come completato quando tutti gli item richiesti dal MANIFEST sono done.
    // Usa il manifest invece degli item presenti nella pagina, perché ora il quiz vive
    // in una sotto-pagina separata (quiz.html).
    let requiredIds = [];
    const manifest = window.MOOC_MANIFEST;
    if (manifest && manifest.modules) {
      const mod = manifest.modules.find(m => m.slug === moduleSlug);
      if (mod && mod.items) requiredIds = mod.items.map(it => it.id);
    }
    // Fallback: gli item presenti nella pagina (es. se il manifest non è caricato)
    if (requiredIds.length === 0) {
      requiredIds = Array.from(document.querySelectorAll('.learn-card-header'))
        .map(h => h.id)
        .filter(id => KNOWN_ITEM_ANCHORS.includes(id));
    }
    if (requiredIds.length === 0) return;
    const done = getModuleItems(moduleSlug);
    const allDone = requiredIds.every(id => done[id]);
    if (allDone) {
      const p = getProgress();
      p[moduleSlug] = p[moduleSlug] || { items: {} };
      if (!p[moduleSlug].completed) {
        p[moduleSlug].completed = true;
        p[moduleSlug].ts = Date.now();
        saveProgress(p);
        // Aggiorna anche il checkbox UI se presente
        const cb = document.getElementById('cb-' + moduleSlug);
        if (cb) {
          cb.checked = true;
          const wrap = cb.closest('.module-completion');
          if (wrap) wrap.classList.add('done');
        }
      }
    }
  }

  // ============ QUIZ ============
  function initQuiz() {
    document.querySelectorAll('.quiz-container').forEach(container => {
      const checkBtn = container.querySelector('.quiz-check');
      const retryBtn = container.querySelector('.quiz-retry');
      const scoreEl = container.querySelector('.quiz-score');
      if (!checkBtn || checkBtn.__bound) return;
      checkBtn.__bound = true;

      checkBtn.addEventListener('click', () => {
        const questions = container.querySelectorAll('.quiz-question');
        let correct = 0;
        questions.forEach(q => {
          const correctIdx = parseInt(q.getAttribute('data-correct'));
          const selected = q.querySelector('input[type=radio]:checked');
          const feedback = q.querySelector('.quiz-feedback');
          const result = q.querySelector('.quiz-result');
          q.querySelectorAll('label').forEach(l => l.classList.remove('correct-pick', 'wrong-pick'));
          feedback.style.display = 'block';
          q.querySelectorAll('input[type=radio]').forEach(inp => inp.disabled = true);
          const correctLabel = q.querySelectorAll('.quiz-options label')[correctIdx];
          if (correctLabel) correctLabel.classList.add('correct-pick');
          if (selected && parseInt(selected.value) === correctIdx) {
            feedback.classList.remove('wrong'); feedback.classList.add('correct');
            result.textContent = '✓ Corretto';
            correct++;
          } else {
            feedback.classList.remove('correct'); feedback.classList.add('wrong');
            if (selected) {
              const wrongLabel = selected.closest('label');
              if (wrongLabel) wrongLabel.classList.add('wrong-pick');
              result.textContent = '✗ Non corretto — la risposta giusta è evidenziata';
            } else {
              result.textContent = '⚠ Nessuna risposta selezionata';
            }
          }
        });
        scoreEl.style.display = 'inline-block';
        scoreEl.textContent = `Punteggio: ${correct} / ${questions.length}`;
        scoreEl.classList.toggle('perfect', correct === questions.length);
        if (retryBtn) retryBtn.style.display = 'inline-block';
        checkBtn.style.display = 'none';

        // Vincolo rafforzato: quiz completato SOLO se passi con almeno il 60%
        const moduleSlug = container.getAttribute('data-modulo');
        if (questions.length > 0 && (correct / questions.length) >= 0.6) {
          setItemCompleted(moduleSlug, 'verificare-quiz');
        }
      });

      if (retryBtn) {
        retryBtn.addEventListener('click', () => {
          container.querySelectorAll('input[type=radio]').forEach(inp => { inp.disabled = false; inp.checked = false; });
          container.querySelectorAll('label').forEach(l => l.classList.remove('correct-pick', 'wrong-pick'));
          container.querySelectorAll('.quiz-feedback').forEach(f => f.style.display = 'none');
          scoreEl.style.display = 'none';
          retryBtn.style.display = 'none';
          checkBtn.style.display = 'inline-block';
        });
      }
    });
  }

  // ============ FLASHCARDS (event delegation) ============
  function initFlashcards() {
    if (window.__moocFlashcardsBound) return;
    window.__moocFlashcardsBound = true;
    document.addEventListener('click', (e) => {
      const card = e.target.closest('.flashcard');
      if (!card || card.classList.contains('hidden')) return;
      card.classList.toggle('flipped');
    }, true);
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.flashcard');
      if (!card || card.classList.contains('hidden')) return;
      e.preventDefault();
      card.classList.toggle('flipped');
    });

    document.querySelectorAll('.flashcards-carousel').forEach(car => {
      if (car.__inited) return;
      car.__inited = true;
      const cards = car.querySelectorAll('.flashcard');
      const prevBtn = car.querySelector('.fc-prev');
      const nextBtn = car.querySelector('.fc-next');
      const counterCurrent = car.querySelector('.fc-current');
      const moduleSlug = car.getAttribute('data-modulo');
      const total = cards.length;
      const viewed = new Set();
      viewed.add(0);
      let idx = 0;

      function show(i) {
        cards.forEach((c, n) => {
          if (n === i) c.classList.remove('hidden'); else c.classList.add('hidden');
          if (n !== i) c.classList.remove('flipped');
        });
        if (counterCurrent) counterCurrent.textContent = (i + 1).toString();
        if (prevBtn) prevBtn.disabled = i === 0;
        if (nextBtn) nextBtn.disabled = i === total - 1;
        viewed.add(i);
        // Vincolo rafforzato: TUTTE le carte viste
        if (viewed.size >= total) {
          setItemCompleted(moduleSlug, 'ripassare-flashcard');
        }
      }
      if (prevBtn) prevBtn.addEventListener('click', (e) => { e.stopPropagation(); if (idx > 0) { idx--; show(idx); } });
      if (nextBtn) nextBtn.addEventListener('click', (e) => { e.stopPropagation(); if (idx < total - 1) { idx++; show(idx); } });
      show(0);
    });
  }

  // ============ DISPENSA (scroll tracking) ============
  function initDispensaTracking() {
    const dispensa = document.querySelector('[data-reading-content]');
    if (!dispensa || dispensa.__inited) return;
    dispensa.__inited = true;
    const moduleSlug = currentModuleSlug();
    let triggered = false;
    function check() {
      if (triggered) return;
      const rect = dispensa.getBoundingClientRect();
      // Vincolo rafforzato: scroll al 95% del contenuto della dispensa
      const scrolledPast = rect.top + rect.height * 0.95 - window.innerHeight;
      if (scrolledPast <= 0) {
        triggered = true;
        setItemCompleted(moduleSlug, 'leggere-dispensa');
      }
    }
    window.addEventListener('scroll', check, { passive: true });
    check();  // first check
  }

  // ============ GLOSSARIO / RISORSE / OBIETTIVI (intersection observer) ============
  function initSectionViewTracking() {
    const moduleSlug = currentModuleSlug();
    if (!moduleSlug) return;
    const triggerMap = {
      'consultare-glossario': 'consultare-glossario',
    };
    if (!('IntersectionObserver' in window)) return;
    const obs = new IntersectionObserver((entries) => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const id = e.target.id;
        if (triggerMap[id]) {
          setItemCompleted(moduleSlug, triggerMap[id]);
        }
      });
    }, { threshold: 0.4 });
    Object.keys(triggerMap).forEach(id => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });

  }

  // ============ MODULE COMPLETION (checkbox) ============
  function initCompletion() {
    document.querySelectorAll('.module-completion input[type=checkbox]').forEach(cb => {
      if (cb.__inited) return;
      cb.__inited = true;
      const slug = cb.getAttribute('data-modulo');
      const wrap = cb.closest('.module-completion');
      const p = getProgress();
      if (p[slug] && p[slug].completed) { cb.checked = true; wrap.classList.add('done'); }
      cb.addEventListener('change', () => {
        setModuleCompleted(slug, cb.checked);
        wrap.classList.toggle('done', cb.checked);
      });
    });
  }

  // ============ HOMEPAGE PROGRESS ============
  function initHomepageProgress() {
    const cards = document.querySelectorAll('.mooc-module-card');
    if (cards.length === 0) return;
    const p = getProgress();
    let done = 0;
    cards.forEach(card => {
      const slug = card.getAttribute('data-modulo');
      const fill = card.querySelector('.card-progress-fill');
      const modProg = p[slug] || {};
      if (modProg.completed) {
        card.classList.add('completed');
        done++;
        if (fill) fill.style.width = '100%';
      } else if (modProg.items) {
        // Calcola % attività completate
        const nDone = Object.keys(modProg.items).length;
        const def = ((window.MOOC_MANIFEST || {}).modules || []).find(m => m.slug === slug);
        const tot = (def && def.items.length) || 1;
        const pct = Math.min(100, Math.round(nDone / tot * 100));
        if (fill) fill.style.width = pct + '%';
      }
    });
    const ofill = document.getElementById('overall-progress-fill');
    const ostats = document.getElementById('overall-progress-stats');
    const pct = cards.length ? (done / cards.length * 100) : 0;
    if (ofill) ofill.style.width = pct + '%';
    if (ostats) ostats.textContent = `${done} di ${cards.length} moduli completati`;
  }

  // ============ READING TIME ============
  function initReadingTime() {
    const content = document.querySelector('[data-reading-content]');
    const target = document.querySelector('[data-read]');
    if (!content || !target) return;
    const text = content.textContent || '';
    const words = text.trim().split(/\s+/).length;
    const minutes = Math.max(1, Math.round(words / 200));
    target.textContent = `~${minutes} min di lettura`;
  }

  // ============ PREV / NEXT MODULO ============
  function initModuleNav() {
    const navEl = document.querySelector('[data-modulo-nav]');
    if (!navEl) return;
    const links = Array.from(document.querySelectorAll('.md-nav--primary .md-nav__link'))
      .filter(a => {
        const href = a.getAttribute('href') || '';
        return href && href.match(/\d{2}-[a-z]/) && !href.startsWith('#');
      });
    let curIdx = -1;
    const here = location.pathname.replace(/\/$/, '');
    links.forEach((a, i) => {
      const linkHref = (a.getAttribute('href') || '').replace(/\/$/, '');
      if (linkHref && here.endsWith(linkHref)) curIdx = i;
    });
    const prev = navEl.querySelector('[data-prev]');
    const next = navEl.querySelector('[data-next]');
    if (curIdx > 0 && prev) {
      const a = links[curIdx - 1];
      prev.href = a.getAttribute('href');
      prev.style.display = 'inline-block';
    }
    if (curIdx >= 0 && curIdx < links.length - 1 && next) {
      const a = links[curIdx + 1];
      next.href = a.getAttribute('href');
      next.style.display = 'inline-block';
    }
  }

  function ensureToolbar() {
    let bar = document.getElementById('mooc-toolbar');
    if (bar && document.body.contains(bar)) return bar;
    bar = document.createElement('div');
    bar.id = 'mooc-toolbar';
    bar.className = 'mooc-toolbar';
    document.body.appendChild(bar);
    return bar;
  }

  // Azzera le attività completate. Le schede compilate restano: si cancellano dal portfolio.
  function resetProgressWithConfirm() {
    if (!window.confirm('Azzerare le attività segnate come completate?\n\nLe schede che hai compilato restano nel portfolio.')) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    window.location.reload();
  }

  // ============ FONT-SIZE TOGGLE (A− / A+) ============
  const FONT_STEPS = [0.875, 1.0, 1.125, 1.25, 1.4];
  const FONT_KEY = CORSO + ':testo';

  function getFontStep() {
    const raw = parseInt(localStorage.getItem(FONT_KEY) || '1', 10);
    return Math.max(0, Math.min(FONT_STEPS.length - 1, isNaN(raw) ? 1 : raw));
  }
  function applyFontStep(step) {
    document.documentElement.style.setProperty('--mooc-font-scale', FONT_STEPS[step]);
    document.documentElement.setAttribute('data-mooc-font-step', step.toString());
    localStorage.setItem(FONT_KEY, step.toString());
    const lbl = document.getElementById('mooc-fs-label');
    if (lbl) lbl.textContent = Math.round(FONT_STEPS[step] * 100) + '%';
  }

  function initFontSizeToggle() {
    const toolbar = ensureToolbar();
    let host = document.getElementById('mooc-fs-toggle');
    if (host && toolbar.contains(host)) {
      applyFontStep(getFontStep());
      return;
    }
    if (host) host.remove();
    host = document.createElement('div');
    host.id = 'mooc-fs-toggle';
    host.className = 'mooc-fs-toggle';
    host.innerHTML =
      '<button class="fs-btn fs-minus" aria-label="Riduci dimensione testo" title="Riduci testo">A−</button>' +
      '<span class="fs-label" id="mooc-fs-label">100%</span>' +
      '<button class="fs-btn fs-plus" aria-label="Aumenta dimensione testo" title="Aumenta testo">A+</button>' +
      '<button class="fs-btn fs-reset" aria-label="Azzera i progressi" title="Azzera i progressi">↺</button>';
    toolbar.appendChild(host);
    host.querySelector('.fs-reset').addEventListener('click', resetProgressWithConfirm);

    host.querySelector('.fs-minus').addEventListener('click', () => {
      const s = getFontStep();
      if (s > 0) applyFontStep(s - 1);
    });
    host.querySelector('.fs-plus').addEventListener('click', () => {
      const s = getFontStep();
      if (s < FONT_STEPS.length - 1) applyFontStep(s + 1);
    });
    applyFontStep(getFontStep());
  }

  // ============ GLOSSARIO SEARCH (pagina glossario.html) ============
  function initGlossarioSearch() {
    const input = document.getElementById('gloss-search');
    const list = document.getElementById('gloss-list');
    const count = document.getElementById('gloss-count');
    if (!input || !list) return;

    const entries = Array.from(list.querySelectorAll('.gloss-entry'));
    const letters = Array.from(list.querySelectorAll('.gloss-letter'));
    const total = entries.length;

    function normalize(s) {
      return (s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '');  // rimuove accenti
    }

    function update() {
      const q = normalize(input.value.trim());
      if (!q) {
        entries.forEach(e => e.classList.remove('hidden'));
        letters.forEach(l => l.classList.remove('hidden'));
        if (count) count.textContent = total + ' termini';
        return;
      }
      let shown = 0;
      const lettersWithMatch = new Set();
      entries.forEach(e => {
        const term = normalize(e.getAttribute('data-term') || '');
        const desc = normalize(e.querySelector('.gloss-desc')?.textContent || '');
        const match = term.includes(q) || desc.includes(q);
        e.classList.toggle('hidden', !match);
        if (match) {
          shown++;
          // Trova la lettera di appartenenza (h2.gloss-letter precedente)
          let p = e.previousElementSibling;
          while (p && !p.classList.contains('gloss-letter')) p = p.previousElementSibling;
          if (p) lettersWithMatch.add(p.id);
        }
      });
      // Nascondi le lettere senza match
      letters.forEach(l => l.classList.toggle('hidden', !lettersWithMatch.has(l.id)));
      if (count) count.textContent = shown + ' su ' + total + ' termini';
    }

    input.addEventListener('input', update);
    update();
  }

  // ============ INIT ============
  function init() {
    initFontSizeToggle();
    initGlossarioSearch();
    buildCustomSidebar();
    initQuiz();
    initFlashcards();
    initDispensaTracking();
    initSectionViewTracking();
    initCompletion();
    initHomepageProgress();
    initReadingTime();
    initModuleNav();
    refreshSidebar();
  }

  // Usato da laboratorio.js per segnare esercizi e schede.
  window.MOOC = { corso: CORSO, completa: setItemCompleted, modulo: currentModuleSlug };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  if (window.document$) window.document$.subscribe(init);
})();

/* ===================== DURABLE FIX: gloss-tooltip (popup glossario non clippato) ===================== */
(function () {
  function ready(fn){ if(document.readyState!=='loading') fn(); else document.addEventListener('DOMContentLoaded',fn); }
  ready(function () {
    var pop = document.getElementById('gloss-pop');
    if (!pop) { pop = document.createElement('div'); pop.id = 'gloss-pop'; document.body.appendChild(pop); }
    function show(el){
      var def = el.getAttribute('data-def'); if(!def) return;
      pop.textContent = def; pop.classList.add('show');
      var r = el.getBoundingClientRect();
      var pw = pop.offsetWidth, ph = pop.offsetHeight;
      var left = Math.max(8, Math.min(r.left + r.width/2 - pw/2, window.innerWidth - pw - 8));
      var top = r.top - ph - 8; if (top < 8) top = r.bottom + 8;
      pop.style.left = left + 'px'; pop.style.top = top + 'px';
    }
    function hide(){ pop.classList.remove('show'); }
    function term(t){ return t && t.closest ? t.closest('.g-term') : null; }
    document.addEventListener('mouseover', function(e){ var t = term(e.target); if(t) show(t); });
    document.addEventListener('mouseout', function(e){ if(term(e.target)) hide(); });
    document.addEventListener('click', function(e){ var t = term(e.target); if(t) show(t); });
    document.addEventListener('focusin', function(e){ var t = term(e.target); if(t) show(t); });
    document.addEventListener('focusout', function(e){ if(term(e.target)) hide(); });
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
  });
})();
