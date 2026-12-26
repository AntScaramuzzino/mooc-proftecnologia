"""Build engine: reads a corso/ folder and generates a MkDocs Material MOOC site."""
import hashlib
import shutil
import subprocess
import sys
from pathlib import Path
import yaml
import json
import re
from jinja2 import Environment, FileSystemLoader, select_autoescape


TEMPLATES_DIR = Path(__file__).parent / "templates"


# ---------------------------------------------------------------------------
# LOAD
# ---------------------------------------------------------------------------

def load_yaml(path: Path) -> dict:
    if not path.exists():
        return {}
    with open(path, encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def load_modules(corso_dir: Path):
    """Carica i moduli ordinati per nome cartella (es. 01_..., 02_...)."""
    mod_root = corso_dir / "moduli"
    if not mod_root.exists():
        return []
    modules = []
    for d in sorted(mod_root.iterdir()):
        if not d.is_dir(): continue
        meta_path = d / "modulo.yaml"
        dispensa_path = d / "dispensa.md"
        m = {
            "id": d.name,
            "slug": _slug(d.name),
            "path": d,
            "meta": load_yaml(meta_path),
            "has_dispensa": dispensa_path.exists(),
            "audio_file": ("audio.m4a" if (d / "audio.m4a").exists()
                           else "audio.mp3" if (d / "audio.mp3").exists()
                           else "audio.wav" if (d / "audio.wav").exists()
                           else None),
            "has_audio": (d / "audio.m4a").exists() or (d / "audio.mp3").exists() or (d / "audio.wav").exists(),
            "has_video": (d / "video.mp4").exists(),
            "slide_dir": d / "slide" if (d / "slide").exists() and any((d / "slide").iterdir()) else None,
            "videotutorial": load_yaml(d / "modulo.yaml").get("videotutorial") or [],
            "quiz": load_yaml(d / "quiz.yaml"),
            "flashcards": load_yaml(d / "flashcards.yaml"),
            "glossario": load_yaml(d / "glossario.yaml"),
            "laboratorio": load_yaml(d / "laboratorio.yaml"),
            "risorse_dir": d / "risorse" if (d / "risorse").exists() else None,
        }
        modules.append(m)
    return modules


def _slug(name: str) -> str:
    """01_titolo_modulo → 01-titolo-modulo (per URL pulito)"""
    return re.sub(r"[^a-z0-9-]+", "-", name.lower()).strip("-")


# ---------------------------------------------------------------------------
# RENDER
# ---------------------------------------------------------------------------

def setup_jinja():
    env = Environment(
        loader=FileSystemLoader(TEMPLATES_DIR),
        autoescape=select_autoescape(["html"]),
        keep_trailing_newline=True,
        trim_blocks=True, lstrip_blocks=True,
    )
    return env


def inject_glossary(md_text: str, glossary: dict) -> str:
    """Wrap glossary terms found in the dispensa with a span that triggers a definition popup.
    Only the first occurrence of each term is wrapped (across the whole dispensa), to avoid
    visual clutter. Skips code blocks, headings, AND already-wrapped glossary spans
    (per evitare match dentro data-def di altri termini).
    """
    if not glossary or not glossary.get("termini"):
        return md_text
    # Sort longest first so multi-word terms get matched before substrings
    terms = sorted(glossary["termini"], key=lambda t: -len(t.get("termine", "") or ""))
    # Split top-level su code blocks / inline code / headings — non vengono mai toccati
    parts = re.split(r"(```[\s\S]*?```|`[^`]+`|^#{1,6} .*$|^(?:!!!|\?\?\?).*$|\[[^\]]*\]\([^)]*\))", md_text, flags=re.MULTILINE)

    def is_skip_block(s: str) -> bool:
        return s.startswith("```") or (s.startswith("`") and s.endswith("`")) or bool(re.match(r"^(?:#{1,6} |!!!|\?\?\?|\[[^\]]*\]\()", s))

    # Regex per riconoscere span già iniettati: questi blocchi diventano off-limits
    EXISTING_SPAN_RE = re.compile(r'<span\s+class="g-term"\s+[^>]*>[^<]*</span>')

    used = set()
    for term in terms:
        termine = (term.get("termine") or "").strip()
        definizione = (term.get("definizione") or "").strip()
        if not termine or len(termine) < 2 or termine.lower() in used or not definizione:
            continue
        # HTML-escape della definizione: " ' < > & — così non rompe mai l'attributo
        def_safe = (definizione
                    .replace("&", "&amp;")
                    .replace('"', "&quot;")
                    .replace("'", "&#39;")
                    .replace("<", "&lt;")
                    .replace(">", "&gt;")
                    .replace("\n", " "))
        # Match della parola intera, NON dentro attributi o tag
        pattern = re.compile(
            r"(?<![\w])(?:" + "|".join(
                r"[ \t]*\n?[ \t]*".join(re.escape(w) for w in f.split())
                for f in sorted(term.get("forme") or [termine], key=len, reverse=True)
            ) + r")(?![\w])",
            re.IGNORECASE,
        )
        wrapped = False  # primo match in TUTTA la dispensa

        for i, part in enumerate(parts):
            if wrapped:
                break
            if is_skip_block(part):
                continue
            # Spezza la part in segmenti separati dagli span GIÀ esistenti.
            # Tenta il wrap SOLO nei segmenti non-span.
            segments = EXISTING_SPAN_RE.split(part)
            spans_between = EXISTING_SPAN_RE.findall(part)
            # ricostruisci alternando: seg, span, seg, span, ..., seg
            rebuilt = []
            for j, seg in enumerate(segments):
                if not wrapped:
                    new_seg, n = pattern.subn(
                        lambda m, d=def_safe: f'<span class="g-term" data-def="{d}" tabindex="0">{m.group(0)}</span>',
                        seg,
                        count=1,
                    )
                    if n > 0:
                        wrapped = True
                        rebuilt.append(new_seg)
                    else:
                        rebuilt.append(seg)
                else:
                    rebuilt.append(seg)
                if j < len(spans_between):
                    rebuilt.append(spans_between[j])
            parts[i] = "".join(rebuilt)

        if wrapped:
            used.add(termine.lower())
    return "".join(parts)


def render_module(env, module: dict, output_dir: Path, idx: int = 0):
    """Renderizza la pagina di un modulo come Markdown MkDocs-friendly."""
    tmpl = env.get_template("modulo.md.j2")
    dispensa_md = ""
    if module["has_dispensa"]:
        dispensa_md = (module["path"] / "dispensa.md").read_text(encoding="utf-8")
        # Demote heading levels: h1->h3, h2->h4, h3->h5 (per non interferire con TOC integrate dei learn-card)
        import re as _re
        # Lavora dall'alto verso il basso per evitare doppie sostituzioni
        dispensa_md = _re.sub(r'^### ', '##### ', dispensa_md, flags=_re.MULTILINE)
        dispensa_md = _re.sub(r'^## ', '#### ', dispensa_md, flags=_re.MULTILINE)
        dispensa_md = _re.sub(r'^# ', '### ', dispensa_md, flags=_re.MULTILINE)
        # Inject glossary popups
        if module["glossario"]:
            dispensa_md = inject_glossary(dispensa_md, module["glossario"])

    # Copia eventuali asset (audio, video, risorse) nella docs/ con stesso path
    mod_out = output_dir / module["slug"]
    mod_out.mkdir(parents=True, exist_ok=True)
    for asset_name in ["audio.mp3", "audio.m4a", "audio.wav", "video.mp4"]:
        src = module["path"] / asset_name
        if src.exists():
            shutil.copy(src, mod_out / asset_name)
    if module["risorse_dir"]:
        ris_out = mod_out / "risorse"
        if ris_out.exists():
            shutil.rmtree(ris_out)
        shutil.copytree(module["risorse_dir"], ris_out)
        risorse_list = [
            {"file": p.name, "nome": f"{p.stem.replace('-', ' ').capitalize()} ({p.suffix[1:].upper()}, {max(1, round(p.stat().st_size / 1024))} KB)"}
            for p in sorted(module["risorse_dir"].iterdir()) if p.is_file()]
    else:
        risorse_list = []

    # Slide
    slide_list = []
    if module.get("slide_dir"):
        sl_out = mod_out / "slide"
        if sl_out.exists():
            shutil.rmtree(sl_out)
        shutil.copytree(module["slide_dir"], sl_out)
        testi = [t.get("titolo") or module["meta"]["titolo"] for t in load_yaml(module["path"] / "slide.yaml") or []]
        slide_list = [p.name for p in sorted(module["slide_dir"].iterdir()) if p.is_file() and p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")]
        slide_list = [{"file": f, "testo": testi[i] if i < len(testi) else module["meta"]["titolo"]} for i, f in enumerate(slide_list)]

    # Dati di esercizi e scheda, letti da assets/laboratorio.js (su una riga sola, per Markdown)
    lab_json = json.dumps(module["laboratorio"], ensure_ascii=False, default=str).replace("</", "<\\/")

    md = tmpl.render(
        m=module["meta"],
        slug=module["slug"],
        idx=idx,
        dispensa=dispensa_md,
        has_audio=module["has_audio"],
        audio_file=module.get("audio_file"),
        has_video=module["has_video"],
        quiz=module["quiz"],
        flashcards=module["flashcards"],
        glossario=module["glossario"],
        lab=module["laboratorio"],
        lab_json=lab_json,
        n_elementi=len(attivita(module)),
        risorse=risorse_list,
        slide=slide_list,
        videotutorial=module.get("videotutorial") or [],
    )
    (mod_out / "index.md").write_text(md, encoding="utf-8")

    # Render del quiz in pagina separata (anti Ctrl+F sulla dispensa)
    if module.get("quiz") and module["quiz"].get("domande"):
        quiz_tmpl = env.get_template("quiz.md.j2")
        quiz_md = quiz_tmpl.render(
            m=module["meta"],
            slug=module["slug"],
            idx=idx,
            quiz=module["quiz"],
        )
        (mod_out / "quiz.md").write_text(quiz_md, encoding="utf-8")


def funzioni_del_corso(modules: list) -> list:
    """Riquadri «Cosa trovi in ogni modulo»: solo ciò che il corso contiene davvero."""
    ha = lambda f: any(f(m) for m in modules)
    voci = [
        (True, "📖", "Dispensa", "Il testo del modulo, con le parole chiave spiegate sul posto."),
        (ha(lambda m: m["has_audio"]), "🎧", "Podcast", "Il modulo da ascoltare, anche lontano dallo schermo."),
        (ha(lambda m: m["slide_dir"]), "🖼️", "Slide", "Le idee del modulo in poche immagini, da sfogliare e ingrandire."),
        (ha(lambda m: m["videotutorial"]), "▶️", "Video tutorial", "Video scelti per approfondire i temi del modulo."),
        (ha(lambda m: m["laboratorio"].get("esercizi")), "🎲", "Esercizi", "Un gioco da provare e casi da decidere, con una spiegazione per ogni risposta."),
        (ha(lambda m: m["laboratorio"].get("scheda")), "📝", "Scheda", "Un documento per la tua classe, che entra nel portfolio."),
        (ha(lambda m: m["quiz"]), "❓", "Quiz", "5 domande autovalutative con feedback immediato e spiegazioni."),
        (ha(lambda m: m["flashcards"]), "🃏", "Flashcard", "Carte interattive per ripassare i concetti chiave."),
        (ha(lambda m: m["glossario"]), "📚", "Glossario", "I termini del corso, con la definizione a portata di clic."),
        (ha(lambda m: m["risorse_dir"]), "⬇️", "Risorse", "Dispensa, slide e scheda vuota in PDF, da scaricare e stampare."),
    ]
    return [v[1:] for v in voci if v[0]]


def render_homepage(env, corso: dict, modules: list, output_dir: Path):
    tmpl = env.get_template("home.md.j2")
    home_md_path = output_dir.parent / "homepage.md"
    homepage_extra = ""
    if home_md_path.exists():
        homepage_extra = home_md_path.read_text(encoding="utf-8")
    md = tmpl.render(
        corso=corso, modules=modules, homepage_extra=homepage_extra,
        n_domande=sum(len(m["quiz"].get("domande", [])) for m in modules),
        n_termini=len(termini_del_corso(modules)),
        n_slide=sum(len(list(m["slide_dir"].iterdir())) for m in modules if m["slide_dir"]),
        n_video=sum(len(m["videotutorial"]) for m in modules),
        funzioni=funzioni_del_corso(modules),
        finale=load_yaml(output_dir.parent / "quiz-finale.yaml"),
        n_schede=sum(1 for m in modules if m["laboratorio"].get("scheda")),
    )
    (output_dir / "index.md").write_text(md, encoding="utf-8")


def termini_del_corso(modules: list) -> list:
    """Termini di tutti i moduli, senza doppioni, in ordine alfabetico, con i moduli in cui compaiono."""
    voci = {}
    for i, m in enumerate(modules, start=1):
        for t in m["glossario"].get("termini", []):
            v = voci.setdefault(t["termine"], {"termine": t["termine"], "definizione": t["definizione"], "moduli": []})
            v["moduli"].append({"n": i, "slug": m["slug"]})
    return sorted(voci.values(), key=lambda v: v["termine"].lower())


def render_pagine_comuni(env, modules: list, output_dir: Path):
    """Glossario completo e portfolio (le schede compilate, lette dal browser)."""
    (output_dir / "glossario.md").write_text(
        env.get_template("glossario.md.j2").render(
            termini=termini_del_corso(modules),
            lettere=sorted({t["termine"][0].upper() for t in termini_del_corso(modules)})), encoding="utf-8")
    (output_dir / "portfolio.md").write_text(
        env.get_template("portfolio.md.j2").render(), encoding="utf-8")
    schede = [
        {"slug": m["slug"], "modulo": m["meta"].get("titolo", m["id"]), "scheda": m["laboratorio"]["scheda"]}
        for m in modules if m["laboratorio"].get("scheda")
    ]
    (output_dir / "assets" / "schede.json").write_text(json.dumps(schede, ensure_ascii=False), encoding="utf-8")


def render_about(env, corso: dict, modules: list, output_dir: Path):
    tmpl = env.get_template("about.md.j2")
    about_path = output_dir.parent / "about.md"
    about_extra = ""
    if about_path.exists():
        about_extra = about_path.read_text(encoding="utf-8")
    md = tmpl.render(corso=corso, modules=modules, about_extra=about_extra)
    (output_dir / "about.md").write_text(md, encoding="utf-8")


def attivita(m: dict) -> list:
    """Attività di un modulo, nell'ordine della pagina."""
    lab = m["laboratorio"]
    voci = [
        (m["has_audio"], {"id": "ascoltare-podcast", "label": "Ascoltare · Podcast"}),
        (m["slide_dir"], {"id": "guardare-slide", "label": "Guardare · Slide"}),
        (m["videotutorial"], {"id": "video-tutorial", "label": "Vedere · Video tutorial"}),
        (m["has_dispensa"], {"id": "leggere-dispensa", "label": "Leggere · Dispensa"}),
        (lab.get("esercizi"), {"id": "provare-esercizi", "label": "Provare · Esercizi"}),
        (lab.get("scheda"), {"id": "costruire-scheda", "label": "Costruire · Scheda"}),
        # Quiz in sotto-pagina dedicata: href esplicito invece dell'ancora
        (m["quiz"].get("domande"), {"id": "verificare-quiz", "label": "Verificare · Quiz", "href": "quiz.html"}),
        (m["flashcards"].get("carte"), {"id": "ripassare-flashcard", "label": "Ripassare · Flashcard"}),
        (m["risorse_dir"], {"id": "scaricare-risorse", "label": "Scaricare · Risorse"}),
    ]
    return [v for c, v in voci if c]


def write_manifest(corso_id: str, modules: list, output_dir: Path, has_bibliografia: bool = False, has_quiz_finale: bool = False, attestato: bool = False):
    """Scrive assets/manifest.js con lista moduli + items per la sidebar collassabile."""
    import json as _json
    items_data = []
    for m in modules:
        slug = m["slug"]
        title = m["meta"].get("titolo", m["id"])
        items_data.append({"slug": slug, "title": title, "items": attivita(m)})
    manifest = {
        "corso": corso_id,
        "hasGlossario": True,
        "hasPortfolio": True,
        "attestato": attestato,
        "modules": items_data,
        "hasBibliografia": has_bibliografia,
        "hasQuizFinale": has_quiz_finale,
    }
    assets_dir = output_dir / "assets"
    assets_dir.mkdir(exist_ok=True)
    (assets_dir / "manifest.js").write_text(
        f"window.MOOC_MANIFEST = {_json.dumps(manifest, ensure_ascii=False, indent=2)};",
        encoding="utf-8",
    )


def render_bibliografia(corso: dict, output_dir: Path) -> bool:
    """Copia bibliografia.md (se presente) in docs/. Ritorna True se esiste."""
    src = output_dir.parent / "bibliografia.md"
    if not src.exists():
        return False
    (output_dir / "bibliografia.md").write_text(src.read_text(encoding="utf-8"), encoding="utf-8")
    return True


def render_quiz_finale(env, corso: dict, modules: list, output_dir: Path) -> bool:
    """Pagina del quiz finale, da quiz-finale.yaml. Ritorna True se esiste."""
    finale = load_yaml(output_dir.parent / "quiz-finale.yaml")
    if not finale:
        return False
    (output_dir / "quiz-finale.md").write_text(
        env.get_template("quiz-finale.md.j2").render(corso=corso, modules=modules, finale=finale), encoding="utf-8")
    return True


def render_mkdocs_config(corso: dict, modules: list, output_dir: Path, has_bibliografia: bool = False, has_quiz_finale: bool = False):
    """Generates mkdocs.yml at the root of the build output."""
    nav = [{"Home": "index.md"}]
    for i, m in enumerate(modules, start=1):
        mod_title = m["meta"].get("titolo", m["id"])
        if m.get("quiz") and m["quiz"].get("domande"):
            # Modulo con sotto-pagine: index + quiz
            nav.append({mod_title: [
                {mod_title: f"{m['slug']}/index.md"},
                {f"Quiz del modulo {i}": f"{m['slug']}/quiz.md"},
            ]})
        else:
            nav.append({mod_title: f"{m['slug']}/index.md"})
    if has_quiz_finale:
        nav.append({"Quiz finale": "quiz-finale.md"})
    if has_bibliografia:
        nav.append({"Bibliografia": "bibliografia.md"})
    nav.append({"Il mio portfolio": "portfolio.md"})
    nav.append({"Glossario": "glossario.md"})
    nav.append({"Informazioni": "about.md"})

    config = {
        "site_name": corso.get("titolo", "MOOC"),
        "site_description": corso.get("descrizione", ""),
        "site_author": corso.get("autore", ""),
        "site_url": corso.get("url", ""),
        "docs_dir": "docs",
        "site_dir": "site",
        "use_directory_urls": False,
        "theme": {
            "name": "material",
            "language": "it",
            "palette": [
                {"scheme": "default",
                 "primary": "indigo",
                 "accent": "blue",
                 "toggle": {"icon": "material/brightness-7", "name": "Passa alla modalità scura"}},
                {"scheme": "slate",
                 "primary": "indigo",
                 "accent": "blue",
                 "toggle": {"icon": "material/brightness-4", "name": "Passa alla modalità chiara"}},
            ],
            "font": False,  # niente Google Fonts: il corso non fa richieste a terzi
            "favicon": "assets/img/icona.svg",
            "logo": "assets/img/icona.svg",
            "features": [
                "navigation.indexes",
                "navigation.top", "navigation.tracking", "navigation.footer",
                "content.code.copy", "content.tabs.link",
                "toc.follow",
                "search.suggest", "search.highlight",
            ],
        },
        "extra_css": ["assets/extra.css", "assets/laboratorio.css"],
        "extra_javascript": ["assets/manifest.js", "assets/extra.js", "assets/laboratorio.js"],
        "markdown_extensions": [
            "admonition", "attr_list", "md_in_html", "tables", "footnotes", "def_list",
            "pymdownx.details", "pymdownx.superfences", "pymdownx.tabbed",
            "pymdownx.tasklist", "pymdownx.caret", "pymdownx.tilde", "pymdownx.mark",
            "pymdownx.keys", "pymdownx.smartsymbols",
            {"pymdownx.tabbed": {"alternate_style": True}},
            {"toc": {"permalink": True}},
        ],
        "nav": nav,
        "copyright": f"© {corso.get('anno', '2026')} {corso.get('autore', '')}. Tutti i diritti riservati.",
    }

    out_path = output_dir.parent / "mkdocs.yml"
    with open(out_path, "w", encoding="utf-8") as f:
        yaml.dump(config, f, allow_unicode=True, sort_keys=False)


def copy_assets(output_dir: Path):
    """Copia i CSS/JS extra da templates/assets/ → docs/assets/"""
    src = TEMPLATES_DIR / "assets"
    dst = output_dir / "assets"
    if dst.exists():
        shutil.rmtree(dst)
    if src.exists():
        shutil.copytree(src, dst)


# ---------------------------------------------------------------------------
# BUILD (public API)
# ---------------------------------------------------------------------------

def build_mooc(corso_dir: Path, output_dir: Path) -> Path:
    corso_dir = corso_dir.resolve()
    if not (corso_dir / "corso.yaml").exists():
        raise FileNotFoundError(f"corso.yaml non trovato in {corso_dir}. Usa 'mooc-builder new <dir>' per creare uno scheletro.")

    corso = load_yaml(corso_dir / "corso.yaml")
    modules = load_modules(corso_dir)

    print(f"→ Caricato corso: {corso.get('titolo', '?')}")
    print(f"  Moduli trovati: {len(modules)}")
    for m in modules:
        bits = []
        if m["has_dispensa"]: bits.append("dispensa")
        if m["has_audio"]: bits.append("audio")
        if m["has_video"]: bits.append("video")
        if m["quiz"]: bits.append(f"quiz({len(m['quiz'].get('domande', []))})")
        if m["flashcards"]: bits.append(f"flashcards({len(m['flashcards'].get('carte', []))})")
        if m["glossario"]: bits.append(f"glossario({len(m['glossario'].get('termini', []))})")
        if m["risorse_dir"]: bits.append("risorse")
        print(f"  • {m['id']}: {', '.join(bits) or '(vuoto)'}")

    # Build output: corso_dir/build/docs/...
    build_root = output_dir.parent if output_dir.name == "site" else output_dir
    docs_dir = build_root / "docs"
    if docs_dir.exists():
        shutil.rmtree(docs_dir)
    docs_dir.mkdir(parents=True, exist_ok=True)

    env = setup_jinja()
    print("\n→ Rendering pagine...")
    render_homepage(env, corso, modules, docs_dir)
    for i, m in enumerate(modules, start=1):
        render_module(env, m, docs_dir, idx=i)
    render_about(env, corso, modules, docs_dir)
    has_biblio = render_bibliografia(corso, docs_dir)
    has_quiz = render_quiz_finale(env, corso, modules, docs_dir)
    copy_assets(docs_dir)
    if (corso_dir / "img").exists():
        # nel sito vanno le icone e le schermate citate in una dispensa; le altre servono solo a materiali.py
        testi = "".join((m["path"] / "dispensa.md").read_text(encoding="utf-8") for m in modules if (m["path"] / "dispensa.md").exists())
        shutil.copytree(corso_dir / "img", docs_dir / "assets" / "img",
                        ignore=lambda _, nomi: [n for n in nomi if n.endswith(".webp") and f"assets/img/{n}" not in testi])
    if (corso_dir / "dati").exists():
        for f in (corso_dir / "dati").iterdir():
            shutil.copy(f, docs_dir / "assets" / f.name)
    render_pagine_comuni(env, modules, docs_dir)
    write_manifest(corso.get("id") or corso_dir.name, modules, docs_dir, has_bibliografia=has_biblio, has_quiz_finale=has_quiz, attestato=bool(corso.get("attestato_url")))
    render_mkdocs_config(corso, modules, docs_dir, has_bibliografia=has_biblio, has_quiz_finale=has_quiz)

    # Build con MkDocs
    print("\n→ Build MkDocs...")
    res = subprocess.run(
        ["mkdocs", "build", "--clean", "--site-dir", str(output_dir)],
        cwd=build_root, capture_output=True, text=True
    )
    if res.returncode != 0:
        print("STDOUT:", res.stdout)
        print("STDERR:", res.stderr)
        raise RuntimeError("mkdocs build fallita")
    print((res.stdout + res.stderr)[-1500:])
    versiona_asset(output_dir)
    return output_dir


def versiona_asset(site: Path):
    """Aggiunge un'impronta al nome dei nostri css/js: il dominio li tiene in cache per un anno."""
    nomi = {}
    for nome in ("extra.css", "laboratorio.css", "manifest.js", "extra.js", "laboratorio.js"):
        f = site / "assets" / nome
        impronta = hashlib.sha256(f.read_bytes()).hexdigest()[:8]
        nuovo = f"{f.stem}.{impronta}{f.suffix}"
        f.rename(f.with_name(nuovo))
        nomi[f"assets/{nome}"] = f"assets/{nuovo}"
    for pagina in site.rglob("*.html"):
        testo = pagina.read_text(encoding="utf-8")
        for vecchio, nuovo in nomi.items():
            testo = testo.replace(vecchio, nuovo)
        pagina.write_text(testo, encoding="utf-8")
    # copia compressa della sitemap: non serve e cambia a ogni build
    (site / "sitemap.xml.gz").unlink(missing_ok=True)


def scaffold_new(corso_dir: Path, n_moduli: int = 5):
    """Crea uno scheletro vuoto di corso pronto da riempire."""
    corso_dir.mkdir(parents=True, exist_ok=True)
    # corso.yaml
    (corso_dir / "corso.yaml").write_text(
        "titolo: \"Titolo del corso\"\n"
        "sottotitolo: \"Sottotitolo (opzionale)\"\n"
        "descrizione: \"Breve descrizione del corso (1-2 frasi).\"\n"
        "autore: \"Nome Cognome\"\n"
        "anno: 2026\n"
        "durata_ore: 0\n"
        "lingua: it\n"
        "colore_primario: teal\n"
        "colore_accento: deep orange\n"
        "url: \"\"\n",
        encoding="utf-8"
    )
    (corso_dir / "homepage.md").write_text(
        "Testo della homepage del corso. Markdown libero.\n", encoding="utf-8"
    )
    (corso_dir / "about.md").write_text(
        "## Il formatore\n\nBreve presentazione del formatore.\n\n"
        "## Contatti\n\n- Email: \n- Sito: \n", encoding="utf-8"
    )
    mod_root = corso_dir / "moduli"
    mod_root.mkdir(exist_ok=True)
    for i in range(1, n_moduli + 1):
        n = f"{i:02d}_nuovo_modulo"
        d = mod_root / n
        d.mkdir(exist_ok=True)
        (d / "modulo.yaml").write_text(
            f"titolo: \"Modulo {i} — Titolo\"\n"
            f"sommario: \"Sommario di 1-2 frasi del modulo.\"\n"
            f"durata_minuti: 60\n"
            f"obiettivi:\n  - \"Primo obiettivo\"\n  - \"Secondo obiettivo\"\n",
            encoding="utf-8"
        )
        (d / "dispensa.md").write_text(f"# Modulo {i}\n\nTesto della dispensa del modulo.\n", encoding="utf-8")
        (d / "quiz.yaml").write_text(
            "domande:\n"
            "  - testo: \"Esempio di domanda?\"\n"
            "    opzioni:\n"
            "      - \"Opzione A\"\n"
            "      - \"Opzione B (corretta)\"\n"
            "      - \"Opzione C\"\n"
            "    corretta: 1\n"
            "    spiegazione: \"Spiegazione della risposta corretta.\"\n",
            encoding="utf-8"
        )
        (d / "flashcards.yaml").write_text(
            "carte:\n"
            "  - fronte: \"Termine o domanda\"\n"
            "    retro: \"Definizione o risposta\"\n",
            encoding="utf-8"
        )
        (d / "glossario.yaml").write_text(
            "termini:\n"
            "  - termine: \"Termine\"\n"
            "    definizione: \"Definizione del termine\"\n",
            encoding="utf-8"
        )
        (d / "risorse").mkdir(exist_ok=True)
