/* Esercizi, schede da compilare e portfolio.
   Tutto resta in localStorage: nessuna risposta lascia il browser. */
(function () {
  'use strict';
  const CORSO = (window.MOOC_MANIFEST && window.MOOC_MANIFEST.corso) || 'mooc';
  const K_SCHEDE = CORSO + ':schede';
  const K_PROVE = CORSO + ':esercizi';

  function leggi(k) {
    try {
      const v = JSON.parse(localStorage.getItem(k) || '{}');
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) { return {}; }
  }
  function scrivi(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
  }

  /** Crea un elemento. I testi passano sempre da textContent. */
  function el(tag, attr, ...figli) {
    const n = document.createElement(tag);
    Object.entries(attr || {}).forEach(([k, v]) => {
      if (v === false || v == null) return;
      if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'value') n.value = v;
      else if (k === 'checked') n.checked = !!v;
      else n.setAttribute(k, v === true ? '' : v);
    });
    figli.flat(Infinity).forEach(f => { if (f != null && f !== false) n.append(f); });
    return n;
  }
  const numero = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n >= 0 ? n : null; };
  const base = location.pathname.match(/\/\d{2}-[^/]+\//) ? '../' : '';

  let promessaGiochi;
  function giochi() {
    promessaGiochi = promessaGiochi || fetch(base + 'assets/giochi.json').then(r => r.json()).catch(() => []);
    return promessaGiochi;
  }

  // ================= PROVA =================
  function prova(dati, slug) {
    const box = document.getElementById('lab-prova');
    if (!box) return;
    const tutte = leggi(K_PROVE);
    const stato = tutte[slug] = tutte[slug] || {};
    box.replaceChildren();

    function salva() {
      scrivi(K_PROVE, tutte);
      const fatti = dati.esercizi.every(e => Object.keys(stato[e.id] || {}).length >= e.voci.length);
      if (fatti && (!dati.aperta || stato._aperta_vista)) window.MOOC && window.MOOC.completa(slug, 'provare-esercizi');
    }

    if (dati.intro) box.append(el('p', {}, dati.intro));
    (dati.gioca || []).forEach(g => box.append(
      el('div', { class: 'lab-gioca' },
        el('div', {}, el('strong', {}, g.nome), el('span', { class: 'lab-min' }, g.minuti), el('p', {}, g.nota)),
        el('a', { class: 'learn-btn learn-btn-primary', href: g.url, target: '_blank', rel: 'noopener' }, 'Apri'))));
    if (dati.caso) box.append(caso(dati.caso));
    dati.esercizi.forEach(e => box.append(esercizio(e, stato, salva)));
    if (dati.aperta) box.append(aperta(dati.aperta, stato, salva));
  }

  function esercizio(es, stato, salva) {
    const risposte = stato[es.id] = stato[es.id] || {};
    const sez = el('section', { class: 'lab-es' });
    function disegna() {
      const punti = el('p', { class: 'lab-punti', 'aria-live': 'polite' });
      const voci = es.voci.map((v, i) => es.opzioni ? smista(v, i) : scelta(v, i));
      sez.replaceChildren(
        el('h4', { class: 'lab-tit' }, es.titolo), el('p', {}, es.consegna), ...voci,
        el('div', { class: 'lab-piede' }, punti,
          el('button', { type: 'button', class: 'lab-link', onclick: () => { Object.keys(risposte).forEach(k => delete risposte[k]); salva(); disegna(); } }, 'Ricomincia')));
      conta();

      function conta() {
        const n = Object.keys(risposte).length;
        const ok = es.voci.filter((v, i) => risposte[i] != null && giusto(v, risposte[i])).length;
        punti.textContent = n < es.voci.length ? n + ' risposte su ' + es.voci.length : ok + ' giuste su ' + es.voci.length;
        sez.querySelector('.lab-link').hidden = n === 0;
      }
      function giusto(v, r) { return es.opzioni ? r === v.giusta : !!(v.opzioni[r] && v.opzioni[r].ok); }

      function carta(v, i, opzioni, spiega, verticale) {
        const esito = el('p', { class: 'lab-esito', 'aria-live': 'polite' });
        const bottoni = opzioni.map((t, k) => el('button', { type: 'button', class: 'lab-op', 'aria-pressed': 'false', onclick: () => { risposte[i] = k; mostra(); conta(); salva(); } }, t));
        const nodo = el('div', { class: 'lab-voce', role: 'group', 'aria-label': v.testo },
          el('p', { class: 'lab-testo' }, v.testo),
          el('div', { class: 'lab-ops' + (verticale ? ' lab-ops-v' : '') }, bottoni), esito);
        function mostra() {
          const r = risposte[i];
          if (r == null) return;
          const ok = giusto(v, r);
          bottoni.forEach((b, k) => {
            b.setAttribute('aria-pressed', String(k === r));
            b.classList.toggle('si', k === r && ok);
            b.classList.toggle('no', k === r && !ok);
          });
          nodo.classList.toggle('ok', ok); nodo.classList.toggle('ko', !ok);
          esito.replaceChildren(el('strong', {}, ok ? 'Giusto. ' : 'Non proprio. '), spiega(r));
        }
        mostra();
        return nodo;
      }
      function smista(v, i) { return carta(v, i, es.opzioni, r => (r === v.giusta ? '' : es.opzioni[v.giusta] + ': ') + (r === v.giusta ? v.perche : v.perche.charAt(0).toLowerCase() + v.perche.slice(1)), false); }
      function scelta(v, i) { return carta(v, i, v.opzioni.map(o => o.t), r => v.opzioni[r].perche, true); }
    }
    disegna();
    return sez;
  }

  function caso(c) {
    const pc = n => Math.round(n / c.totale * 100) + '%';
    return el('section', { class: 'lab-es lab-caso' },
      el('h4', { class: 'lab-tit' }, c.titolo), el('p', { class: 'lab-avviso' }, c.avviso), el('p', {}, c.testo),
      el('div', { class: 'lab-scorri' }, el('table', { class: 'lab-tab' },
        el('thead', {}, el('tr', {}, ['Domanda', 'Prima', 'Dopo'].map(t => el('th', { scope: 'col' }, t)))),
        el('tbody', {}, c.righe.map(r => el('tr', {},
          el('th', { scope: 'row' }, r[0] + ' · ' + r[1]), el('td', {}, r[2] + ' (' + pc(r[2]) + ')'), el('td', {}, r[3] + ' (' + pc(r[3]) + ')')))))),
      el('p', {}, el('strong', {}, 'Che cosa sappiamo d’altro')),
      el('ul', {}, c.note.map(n => el('li', {}, n))));
  }

  function aperta(a, stato, salva) {
    const area = el('textarea', { rows: 5, id: 'lab-aperta', value: stato._aperta || '', oninput: e => { stato._aperta = e.target.value; btn.disabled = !e.target.value.trim(); salva(); } });
    const traccia = el('div', { class: 'lab-traccia', 'aria-live': 'polite' });
    const btn = el('button', { type: 'button', class: 'learn-btn', onclick: () => { stato._aperta_vista = true; mostra(); salva(); } }, 'Confronta con la traccia');
    btn.disabled = !(stato._aperta || '').trim();
    function mostra() { if (stato._aperta_vista) traccia.replaceChildren(el('strong', {}, 'Una risposta possibile. '), a.traccia); }
    mostra();
    return el('section', { class: 'lab-es' }, el('h4', { class: 'lab-tit' }, 'La tua decisione'),
      el('label', { for: 'lab-aperta' }, a.domanda), area, btn, traccia);
  }

  // ================= COSTRUISCI =================
  function pieno(c, v) {
    if (v == null) return false;
    if (c.tipo === 'tabella') return v.some && v.some(r => (r || []).some(x => (x || '').trim()));
    if (typeof v === 'string') return v.trim() !== '';
    return true;
  }

  function scheda(dati, slug) {
    const box = document.getElementById('lab-scheda');
    if (!box) return;
    const tutte = leggi(K_SCHEDE);
    const val = tutte[slug] = tutte[slug] && typeof tutte[slug] === 'object' ? tutte[slug] : {};
    const sc = dati.scheda;
    const campi = sc.sezioni.flatMap(s => s.campi);
    campi.forEach(c => {
      if (!c.eredita || pieno(c, val[c.id])) return;
      const [mod, id] = c.eredita.split(':');
      const da = Object.keys(tutte).find(k => k.startsWith(mod + '-'));
      if (da && da !== slug && typeof tutte[da][id] === 'string') val[c.id] = tutte[da][id];
    });
    const stato = el('p', { class: 'lab-stato', 'aria-live': 'polite' });
    let t;
    function salva() {
      campi.forEach(c => { if (c.tipo === 'minuti' && !val[c.id]) val[c.id] = {}; });  // i tempi proposti valgono come scelti
      const ok = scrivi(K_SCHEDE, tutte);
      const mancano = campi.filter(c => c.obbligatorio && !pieno(c, val[c.id])).length;
      if (!mancano) window.MOOC && window.MOOC.completa(slug, 'costruire-scheda');
      clearTimeout(t);
      t = setTimeout(() => {
        stato.textContent = !ok ? 'Non riesco a salvare: il browser blocca la memoria del sito. Copia il testo altrove.'
          : mancano === 0 ? 'Salvata. I campi essenziali ci sono tutti.'
          : 'Salvata. ' + (mancano === 1 ? 'Manca un campo essenziale.' : 'Mancano ' + mancano + ' campi essenziali.');
      }, 400);
    }
    const set = (id, v) => { val[id] = v; salva(); };

    box.replaceChildren(
      el('p', {}, sc.intro),
      el('p', { class: 'lab-nota' }, 'I campi con l’asterisco sono essenziali. Si salva da sola, solo in questo browser. Non scrivere nomi di studenti.'),
      ...sc.sezioni.map(s => el('section', { class: 'lab-sez' }, el('h4', { class: 'lab-tit' }, s.titolo), s.campi.map(c => campo(c, val, set)))),
      el('section', { class: 'lab-sez lab-criteri' }, el('h4', { class: 'lab-tit' }, 'Prima di chiudere, controlla'),
        spunte({ id: '_criteri', voci: sc.criteri }, val, set)),
      el('div', { class: 'lab-piede' }, stato, el('a', { class: 'learn-btn learn-btn-primary', href: base + 'portfolio.html' }, 'Vai al portfolio')));
  }

  const idDi = c => 'campo-' + c.id;
  function etichetta(c, per) {
    return [el(per ? 'label' : 'legend', per ? { for: per } : {}, c.label, c.obbligatorio ? el('span', { class: 'lab-ast', title: 'essenziale' }, ' *') : null),
      c.aiuto ? el('p', { class: 'lab-aiuto', id: idDi(c) + '-aiuto' }, c.aiuto) : null];
  }

  function campo(c, val, set) {
    const id = idDi(c), v = val[c.id];
    const comuni = { id, placeholder: c.esempio ? 'Esempio: ' + c.esempio : null, 'aria-describedby': c.aiuto ? id + '-aiuto' : null, value: typeof v === 'string' ? v : '', oninput: e => set(c.id, e.target.value) };
    const riga = (...f) => el('div', { class: 'lab-campo' }, ...f);
    const gruppo = (...f) => el('fieldset', { class: 'lab-campo' }, ...f);
    switch (c.tipo) {
      case 'text': return riga(etichetta(c, id), el('input', { type: 'text', ...comuni }));
      case 'data': return riga(etichetta(c, id), el('input', { type: 'date', class: 'lab-data', ...comuni }));
      case 'area': return riga(etichetta(c, id), el('textarea', { rows: c.righe || 3, ...comuni }));
      case 'gioco': return sceltaGioco(c, val, set, riga);
      case 'radio': {
        const msg = el('p', { class: 'lab-msg', 'aria-live': 'polite' });
        const dico = i => { const o = c.opzioni[i]; msg.textContent = o ? o.msg : ''; msg.classList.toggle('male', !!o && !o.ok); };
        dico(c.opzioni.findIndex(o => o.t === v));
        return gruppo(etichetta(c), c.opzioni.map((o, i) => el('label', { class: 'lab-riga' },
          el('input', { type: 'radio', name: id, checked: o.t === v, onchange: () => { set(c.id, o.t); dico(i); } }), el('span', {}, o.t))), msg);
      }
      case 'spunte': return gruppo(etichetta(c), spunte(c, val, set));
      case 'scala': return scala(c, val, set, gruppo);
      case 'minuti': return minuti(c, val, set, gruppo);
      case 'tabella': return tabella(c, val, set, gruppo);
      case 'primadopo': return primaDopo(c, val, set, gruppo);
    }
    return null;
  }

  function spunte(c, val, set) {
    return c.voci.map(t => el('label', { class: 'lab-riga' },
      el('input', { type: 'checkbox', checked: (val[c.id] || []).includes(t), onchange: e => {
        const ora = new Set(val[c.id] || []);
        if (e.target.checked) ora.add(t); else ora.delete(t);
        set(c.id, c.voci.filter(x => ora.has(x)));
      } }), el('span', {}, t)));
  }

  function scala(c, val, set, gruppo) {
    return gruppo(etichetta(c), c.voci.map((t, i) => el('div', { class: 'lab-scala', role: 'radiogroup', 'aria-label': t }, el('span', {}, t),
      el('span', { class: 'lab-livelli' }, c.livelli.map(l => el('label', {},
        el('input', { type: 'radio', name: idDi(c) + i, checked: (val[c.id] || {})[i] === l, onchange: () => set(c.id, { ...(val[c.id] || {}), [i]: l }) }), el('span', {}, l)))))));
  }

  function statoMinuti(c, v) {
    v = v || {};
    const q = c.voci.map((_, i) => numero(v[i]) != null ? numero(v[i]) : c.valori[i]);
    const disp = numero(v.disponibili) != null ? numero(v.disponibili) : (c.disponibili || 60);
    return { q, disp, tot: q.reduce((a, b) => a + b, 0) };
  }
  function minuti(c, val, set, gruppo) {
    const s0 = statoMinuti(c, val[c.id]);
    const msg = el('p', { class: 'lab-msg', 'aria-live': 'polite' });
    function dico() {
      const s = statoMinuti(c, val[c.id]);
      const resto = s.disp - s.tot;
      const deb = s.q[c.voci.indexOf('Debriefing')];
      msg.textContent = 'Totale ' + s.tot + ' minuti. ' + (resto < 0 ? 'Superi di ' + -resto + ': distribuisci il lavoro su due lezioni o accorcia la partita, non il debriefing.' : resto === 0 ? 'Entra giusto.' : 'Ne restano ' + resto + '.')
        + (deb < 10 ? ' Il debriefing è troppo breve: servono almeno 10 minuti.' : '');
      msg.classList.toggle('male', resto < 0 || deb < 10);
    }
    const riga = (t, k, v) => el('label', { class: 'lab-minuto' }, el('span', {}, t),
      el('input', { type: 'number', min: 0, max: 600, inputmode: 'numeric', value: v, oninput: e => { set(c.id, { ...(val[c.id] || {}), [k]: e.target.value }); dico(); } }));
    dico();
    return gruppo(etichetta(c), c.voci.map((t, i) => riga(t, i, s0.q[i])), riga('Minuti che ho davvero', 'disponibili', s0.disp), msg);
  }

  function tabella(c, val, set, gruppo) {
    const righe = Array.from({ length: c.righe }, (_, r) => ((val[c.id] || [])[r] || []).slice());
    const cambia = (r, k) => e => { righe[r][k] = e.target.value; set(c.id, righe.map(x => Array.from(x, y => y || ''))); };
    return gruppo(etichetta(c), righe.map((riga, r) => el('div', { class: 'lab-rigat' }, c.colonne.map((col, k) => {
      const nome = col.t + ', riga ' + (r + 1);
      return el('label', { class: col.larga ? 'larga' : '' }, el('span', {}, col.t), col.opzioni
        ? selezione(nome, ['', ...col.opzioni], riga[k], cambia(r, k))
        : el('input', { type: 'text', 'aria-label': nome, value: riga[k] || '', oninput: cambia(r, k) }));
    }))));
  }
  function selezione(nome, opz, v, fn, id) {
    const s = el('select', { 'aria-label': nome, id, onchange: fn }, opz.map(o => Array.isArray(o) ? el('option', { value: o[0] }, o[1]) : el('option', { value: o }, o || '—')));
    s.value = v || '';
    return s;
  }

  // Scarto fino a un decimo della classe = domanda ferma (regola pratica del corso)
  function lettura(v) {
    const tot = numero((v || {}).totale);
    return Array.from({ length: 5 }, (_, i) => {
      const p = numero((v || {})['p' + i]), d = numero((v || {})['d' + i]);
      if (!tot || p == null || d == null) return null;
      if (p > tot || d > tot) return { p, d, esito: 'numero più alto degli studenti', male: true };
      const scarto = d - p;
      return { p, d, pc: Math.round(p / tot * 100), dc: Math.round(d / tot * 100), esito: Math.abs(scarto) <= tot / 10 ? 'ferma' : scarto > 0 ? 'migliorata' : 'peggiorata' };
    });
  }
  function primaDopo(c, val, set, gruppo) {
    const v = val[c.id] || {};
    const esiti = Array.from({ length: 5 }, () => el('td', { class: 'lab-esito-pd' }));
    const dico = () => lettura(val[c.id]).forEach((r, i) => { esiti[i].textContent = !r ? '' : r.male ? r.esito : r.pc + '% → ' + r.dc + '%, ' + r.esito; });
    const inp = (k, nome) => el('input', { type: 'number', min: 0, max: 200, inputmode: 'numeric', 'aria-label': nome, value: v[k] == null ? '' : v[k], oninput: e => { set(c.id, { ...(val[c.id] || {}), [k]: e.target.value }); dico(); } });
    dico();
    return gruppo(etichetta(c),
      el('label', { class: 'lab-minuto' }, el('span', {}, 'Studenti presenti a entrambe le prove'), inp('totale', 'Studenti presenti a entrambe le prove')),
      el('div', { class: 'lab-scorri' }, el('table', { class: 'lab-tab lab-pd' },
        el('thead', {}, el('tr', {}, ['Domanda', 'Prima', 'Dopo', 'Lettura'].map(t => el('th', { scope: 'col' }, t)))),
        el('tbody', {}, esiti.map((e, i) => el('tr', {}, el('th', { scope: 'row' }, String(i + 1)),
          el('td', {}, inp('p' + i, 'Domanda ' + (i + 1) + ', prima')), el('td', {}, inp('d' + i, 'Domanda ' + (i + 1) + ', dopo')), e))))),
      el('p', { class: 'lab-aiuto' }, 'Una domanda è «ferma» se cambia per non più di un decimo degli studenti. È una regola pratica di questo corso, non un test statistico.'));
  }

  function sceltaGioco(c, val, set, riga) {
    const info = el('p', { class: 'lab-msg', 'aria-live': 'polite' });
    const posto = el('div', { class: 'lab-gioco' }, 'Carico il catalogo…');
    giochi().then(lista => {
      if (!lista.length) {
        posto.replaceChildren(el('input', { type: 'text', id: idDi(c), value: val[c.id] || '', oninput: e => set(c.id, e.target.value) }));
        return;
      }
      const cl = [...new Set(lista.map(g => String(g.c)))].sort(), ar = [...new Set(lista.map(g => g.a))].sort();
      let fc = '', fa = '';
      const sel = selezione('Gioco', [], '', e => { set(c.id, e.target.value); dico(); }, idDi(c));
      function riempi() {
        const ok = lista.filter(g => (!fc || String(g.c) === fc) && (!fa || g.a === fa) || g.t === val[c.id]).sort((a, b) => a.t.localeCompare(b.t, 'it'));
        sel.replaceChildren(el('option', { value: '' }, 'Scegli tra ' + ok.length + ' giochi'), ...ok.map(g => el('option', { value: g.t }, g.t)));
        sel.value = val[c.id] || '';
      }
      function dico() {
        const g = lista.find(x => x.t === val[c.id]);
        if (!g) { info.textContent = ''; return; }
        info.replaceChildren(g.mc + ', ' + g.mt + '. Meccanica: ' + g.m.toLowerCase() + '. ',
          el('a', { href: 'https://book.proftecnologia.it/giochi/' + g.s, target: '_blank', rel: 'noopener' }, 'Apri la scheda del gioco'),
          (g.d || []).length ? el('span', { class: 'lab-durate' }, g.d.map(d => d.filter(Boolean).join(', ')).join(' · ')) : null);
      }
      posto.replaceChildren(
        el('div', { class: 'lab-filtri' },
          selezione('Filtra per classe', [['', 'Tutte le classi'], ...cl.map(x => [x, /^\d$/.test(x) ? 'Classe ' + x + 'ª' : x])], '', e => { fc = e.target.value; riempi(); }),
          selezione('Filtra per area', [['', 'Tutte le aree'], ...ar.map(x => [x, x])], '', e => { fa = e.target.value; riempi(); })), sel, info);
      riempi(); dico();
    });
    return riga(etichetta(c, idDi(c)), posto);
  }

  // ================= PORTFOLIO =================
  /** Righe di testo di un campo compilato; vuoto se non c'è nulla. */
  function righeDi(c, v) {
    switch (c.tipo) {
      case 'spunte': return Array.isArray(v) ? v.map(x => '✓ ' + x) : [];
      case 'scala': return c.voci.map((t, i) => v && v[i] ? t + ' → ' + v[i] : null).filter(Boolean);
      case 'minuti': { if (!v) return []; const s = statoMinuti(c, v); return c.voci.map((t, i) => t + ': ' + s.q[i] + ' min').concat('Totale ' + s.tot + ' minuti su ' + s.disp); }
      case 'tabella': return (Array.isArray(v) ? v : []).filter(r => (r || []).some(Boolean)).map(r => r.filter(Boolean).join(' · '));
      case 'primadopo': return lettura(v).map((r, i) => r && !r.male ? 'Domanda ' + (i + 1) + ': da ' + r.p + ' a ' + r.d + ' risposte corrette su ' + numero(v.totale) + ' (' + r.pc + '% → ' + r.dc + '%), ' + r.esito : null).filter(Boolean);
      case 'data': return /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? [v.split('-').reverse().join('/')] : [];
      default: return typeof v === 'string' && v.trim() ? v.trim().split('\n') : [];
    }
  }

  function scarica(nome, testo, tipo) {
    const a = el('a', { href: URL.createObjectURL(new Blob([testo], { type: tipo })), download: nome });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function portfolio() {
    const box = document.getElementById('portfolio');
    if (!box) return;
    fetch('assets/schede.json').then(r => r.json()).then(schede => {
      const esito = el('p', { class: 'lab-msg', 'aria-live': 'polite' });
      const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: importa });
      const corpo = el('div', {});
      const oggi = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };

      function sezioni() {
        const tutte = leggi(K_SCHEDE);
        return schede.map(s => {
          const v = tutte[s.slug] && typeof tutte[s.slug] === 'object' ? tutte[s.slug] : {};
          return { ...s, parti: s.scheda.sezioni.map(z => ({ titolo: z.titolo, campi: z.campi.map(c => ({ label: c.label.replace(/^\d+\. /, ''), righe: righeDi(c, v[c.id]) })).filter(c => c.righe.length) })).filter(z => z.campi.length) };
        });
      }
      function disegna() {
        const u = window.MOOC && window.MOOC.utente();
        corpo.replaceChildren(...(u && u.name ? [el('p', { class: 'pf-autore' }, u.name + (u.school ? ', ' + u.school : ''))] : []), ...sezioni().map(s => el('article', { class: 'pf-scheda' + (s.parti.length ? '' : ' vuota') },
          el('p', { class: 'cph-eyebrow' }, s.modulo.split(' — ')[0].toUpperCase()),
          el('h2', {}, s.scheda.titolo),
          s.parti.length ? s.parti.map(z => [el('h3', {}, z.titolo), el('dl', {}, z.campi.map(c => [el('dt', {}, c.label), el('dd', {}, c.righe.map(r => el('div', {}, r)))]))])
            : el('p', { class: 'lab-aiuto' }, 'Non ancora compilata.'),
          el('a', { class: 'pf-vai', href: s.slug + '/index.html#costruire-scheda' }, s.parti.length ? 'Modifica la scheda' : 'Compila la scheda'))));
      }
      function testo() {
        return 'IL MIO PORTFOLIO\nGiocare per imparare la Tecnologia\n\n' + sezioni().filter(s => s.parti.length).map(s =>
          s.modulo.toUpperCase() + '\n' + s.scheda.titolo + '\n\n' + s.parti.map(z => z.titolo + '\n' + z.campi.map(c => '- ' + c.label + '\n  ' + c.righe.join('\n  ')).join('\n')).join('\n\n')).join('\n\n----------\n\n') + '\n';
      }
      function importa() {
        const f = file.files[0];
        if (!f) return;
        f.text().then(t => {
          const d = JSON.parse(t);
          if (!d || d.corso !== CORSO || !d.schede || typeof d.schede !== 'object') throw new Error();
          const ora = leggi(K_SCHEDE);
          if (Object.keys(ora).length && !confirm('Le schede già presenti in questo browser saranno sostituite da quelle del file. Continuo?')) return;
          const noti = schede.map(s => s.slug);
          scrivi(K_SCHEDE, Object.fromEntries(Object.entries(d.schede).filter(([k, v]) => noti.includes(k) && v && typeof v === 'object')));
          disegna(); esito.textContent = 'Schede importate.';
        }).catch(() => { esito.textContent = 'Il file non è un portfolio di questo corso.'; }).finally(() => { file.value = ''; });
      }
      const b = (t, fn, pr) => el('button', { type: 'button', class: 'learn-btn' + (pr ? ' learn-btn-primary' : ''), onclick: fn }, t);
      box.replaceChildren(
        el('div', { class: 'pf-azioni' },
          b('Stampa o salva in PDF', () => window.print(), true),
          b('Scarica il testo', () => scarica('portfolio-' + oggi() + '.txt', testo(), 'text/plain;charset=utf-8')),
          b('Esporta', () => scarica('portfolio-' + oggi() + '.json', JSON.stringify({ corso: CORSO, schede: leggi(K_SCHEDE) }), 'application/json')),
          b('Importa', () => file.click()),
          b('Cancella tutto', () => { if (confirm('Cancellare da questo browser tutte le schede compilate? Non si possono recuperare.')) { localStorage.removeItem(K_SCHEDE); disegna(); esito.textContent = 'Schede cancellate.'; } }),
          file),
        el('p', { class: 'lab-aiuto pf-azioni' }, '«Esporta» crea un file da importare su un altro dispositivo.'), esito, corpo);
      disegna();
    });
  }

  // ================= QUIZ FINALE =================
  function finale() {
    const box = document.getElementById('domande-finali');
    if (!box) return;
    const K = CORSO + ':quiz-finale';
    const domande = [...box.querySelectorAll('.quiz-question')];
    const soglia = Number(box.dataset.soglia);
    const trova = c => box.querySelector(c);
    const [verifica, riprova, punti, avviso, esito] = ['.quiz-check', '.quiz-retry', '.quiz-score', '#finale-avviso', '#finale-esito'].map(trova);
    const scelta = d => d.querySelector('input:checked');
    const giusta = d => { const s = scelta(d); return !!s && s.value === d.dataset.correct; };

    function superato(r) {
      const attestato = box.dataset.attestato;
      return [
        el('h2', {}, 'Quiz finale superato'),
        el('p', {}, 'Hai risposto bene a ' + r.punti + ' domande su ' + domande.length + ', il ' + new Date(r.data).toLocaleDateString('it-IT') + '.'),
        el('p', { class: 'finale-azioni' },
          attestato && el('a', { class: 'learn-btn learn-btn-primary', href: attestato, target: '_blank', rel: 'noopener' }, 'Chiedi l’attestato →'),
          el('a', { class: 'learn-btn', href: 'portfolio.html' }, 'Apri il portfolio'))];
    }

    verifica.addEventListener('click', () => {
      const vuote = domande.filter(d => !scelta(d));
      if (vuote.length) {
        avviso.textContent = vuote.length === 1 ? 'Manca una risposta.' : 'Mancano ' + vuote.length + ' risposte.';
        vuote[0].scrollIntoView({ block: 'center' });
        vuote[0].querySelector('input').focus({ preventScroll: true });
        return;
      }
      avviso.textContent = '';
      const moduli = {};
      domande.forEach(d => {
        const ok = giusta(d), m = moduli[d.dataset.modulo] = moduli[d.dataset.modulo] || { ok: 0, su: 0 };
        m.su++; if (ok) m.ok++;
        d.querySelectorAll('input').forEach(i => {
          i.disabled = true;
          i.closest('label').classList.toggle('correct-pick', i.value === d.dataset.correct);
          i.closest('label').classList.toggle('wrong-pick', i.checked && !ok);
        });
        const f = d.querySelector('.quiz-feedback');
        f.style.display = 'block';
        f.classList.toggle('correct', ok); f.classList.toggle('wrong', !ok);
        d.querySelector('.quiz-result').textContent = ok ? '✓ Corretto' : '✗ Non corretto: la risposta giusta è evidenziata';
      });
      const n = domande.filter(giusta).length, r = { punti: n, data: Date.now() };
      punti.textContent = 'Punteggio: ' + n + ' / ' + domande.length;
      punti.style.display = 'inline-block';
      verifica.style.display = 'none'; riprova.style.display = 'inline-block';
      if (n >= soglia) scrivi(K, r);
      const deboli = Object.entries(moduli).filter(([, m]) => m.ok < m.su);
      const slug = i => window.MOOC_MANIFEST.modules[i - 1].slug;
      esito.replaceChildren(...(n >= soglia ? superato(r) : [el('h2', {}, 'Non ancora'), el('p', {}, 'Servono ' + soglia + ' risposte corrette. Riguarda i moduli qui sotto e riprova quando vuoi.')]),
        ...(deboli.length ? [el('h3', {}, 'Da ripassare'), el('ul', {}, deboli.map(([i, m]) => el('li', {}, el('a', { href: slug(i) + '/index.html' }, 'Modulo ' + i), ': ' + m.ok + ' giuste su ' + m.su)))] : []));
      esito.scrollIntoView({ block: 'center' });
    });

    riprova.addEventListener('click', () => {
      domande.forEach(d => {
        d.querySelectorAll('input').forEach(i => { i.disabled = false; i.checked = false; i.closest('label').classList.remove('correct-pick', 'wrong-pick'); });
        d.querySelector('.quiz-feedback').style.display = 'none';
      });
      esito.replaceChildren();
      punti.style.display = riprova.style.display = 'none'; verifica.style.display = 'inline-block';
      domande[0].scrollIntoView({ block: 'center' });
    });

    const prima = leggi(K);
    if (prima.punti >= soglia) esito.replaceChildren(...superato(prima));
  }

  function avvia() {
    portfolio();
    finale();
    const src = document.getElementById('lab-dati');
    if (!src) return;
    const dati = JSON.parse(src.textContent);
    const slug = document.querySelector('.course-page-header').getAttribute('data-modulo');
    if (dati.esercizi) prova(dati, slug);
    if (dati.scheda) scheda(dati, slug);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia); else avvia();
})();
