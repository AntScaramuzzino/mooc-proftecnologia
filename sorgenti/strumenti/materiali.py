"""Genera slide e PDF scaricabili di un corso, a partire dai file dei moduli.

    python3 sorgenti/strumenti/materiali.py giochi-didattici

Per ogni modulo scrive slide/NN.webp (da slide.yaml) e risorse/ con dispensa, slide e
scheda vuota in PDF. Serve Node con Playwright. I file generati si committano: la
pubblicazione del corso non li rifà.
"""
import html
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import markdown
import yaml

QUI = Path(__file__).parent
FONT = QUI / "mooc_builder" / "templates" / "assets" / "font"


def e(t):
    return html.escape(str(t), quote=False)


def grassetti(t):
    return re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", e(t))


def carattere():
    return "".join(
        f"@font-face{{font-family:'Source Sans 3';font-style:{s};font-weight:200 900;"
        f"src:url('{(FONT / f'source-sans-3-latin-wght-{f}.woff2').as_uri()}')}}"
        for s, f in (("normal", "normal"), ("italic", "italic")))


# ---------------------------------------------------------------- slide

CSS_SLIDE = """
@page{size:1600px 900px;margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Source Sans 3',sans-serif;color:#1F1F1F;-webkit-print-color-adjust:exact;print-color-adjust:exact}
section{width:1600px;height:900px;position:relative;overflow:hidden;background:#fff;padding:92px 110px 96px;display:flex;flex-direction:column;break-after:page}
footer{position:absolute;left:110px;right:110px;bottom:36px;display:flex;justify-content:space-between;font-size:22px;color:#5A5A5A}
h1{font-size:66px;line-height:1.1;font-weight:700;letter-spacing:-.01em;text-wrap:balance}
.corpo{flex:1;display:flex;flex-direction:column;justify-content:center;padding:30px 0}
.nota{font-size:29px;color:#5A5A5A;line-height:1.35;text-wrap:balance}
.copertina{background:#0056D2;color:#fff;flex-direction:row;padding:0}
.copertina .t{width:800px;padding:0 60px 0 110px;display:flex;flex-direction:column;justify-content:center;gap:30px}
.copertina .n{font-size:32px;font-weight:600}.copertina h1{font-size:80px}.copertina p{font-size:34px;line-height:1.35}
.copertina .f{flex:1;display:flex;align-items:center;background:#003E9C}.copertina .f img{width:100%;display:block}
.copertina footer{color:#fff;right:auto;gap:40px}
.frase{background:#F2F6FC}.frase .s{font-size:32px;font-weight:600;color:#0056D2}
.frase .corpo{gap:44px;max-width:1280px}.frase h1{font-size:84px}.frase .nota{font-size:36px;color:#1F1F1F;max-width:1120px}
.passi ol{list-style:none;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:44px}
.passi li{border-top:6px solid #0056D2;padding-top:26px}
.passi .k{font-size:34px;font-weight:700;color:#0056D2}.passi b{display:block;font-size:42px;line-height:1.12;margin:12px 0 16px}.passi li span{font-size:33px;line-height:1.3}
.passi.n5 ol{gap:30px}.passi.n5 b{font-size:36px}.passi.n5 li span:last-child{font-size:30px}
table{border-collapse:collapse;width:100%}th{text-align:left;font-size:28px;color:#0056D2;padding:0 30px 16px 0;border-bottom:4px solid #0056D2}
td{font-size:35px;line-height:1.25;padding:22px 30px 22px 0;border-bottom:1px solid #C9D3E0;vertical-align:top}td:first-child{font-weight:700}
.confronto .due{display:grid;grid-template-columns:1fr 1fr;gap:44px}.due>div{padding:44px 48px;border-radius:12px;background:#F1F2F4}.due>div+div{background:#E7F1FE}
.due h2{font-size:42px;margin-bottom:22px}.due>div+div h2{color:#003E9C}.due li{font-size:35px;line-height:1.28;margin:0 0 18px 30px}
.esempio .due2{display:grid;grid-template-columns:760px 1fr;gap:56px;align-items:center}.esempio img{width:100%;border-radius:12px;display:block;border:1px solid #C9D3E0}
.esempio p{font-size:34px;line-height:1.3;margin-bottom:28px}.esempio p:last-child{margin:0}
.griglia ol{list-style:none;display:grid;grid-template-columns:1fr 1fr;column-gap:70px;grid-auto-flow:column}
.griglia li{font-size:37px;padding:19px 0;border-bottom:1px solid #C9D3E0;display:flex;gap:26px}.griglia li b{color:#0056D2;width:46px}
"""


def slide_html(s, m, n, img):
    def corpo(dentro):
        nota = f'<p class="nota">{e(s["nota"])}</p>' if s.get("nota") else ""
        return f'<h1>{e(s["titolo"])}</h1><div class="corpo">{dentro}</div>{nota}'

    tipo, classe = s["tipo"], s["tipo"]
    if tipo == "copertina":
        dentro = (f'<div class="t"><div class="n">Modulo {n}</div><h1>{e(m["titolo"].split(" — ")[-1])}</h1>'
                  f'<p>{e(m["sommario"])}</p></div><div class="f"><img src="{(img / m["figura"]["file"]).as_uri()}"></div>')
    elif tipo == "frase":
        dentro = (f'<div class="s">{e(s["sopra"])}</div><div class="corpo"><h1>{e(s["titolo"])}</h1>'
                  f'<p class="nota">{e(s.get("nota", ""))}</p></div>')
    elif tipo == "passi":
        classe += f' n{len(s["voci"])}'
        dentro = corpo("<ol>" + "".join(f'<li><span class="k">{i}</span><b>{e(a)}</b><span>{e(b)}</span></li>'
                                        for i, (a, b) in enumerate(s["voci"], 1)) + "</ol>")
    elif tipo == "tabella":
        dentro = corpo("<table><tr>" + "".join(f"<th>{e(c)}</th>" for c in s["colonne"]) + "</tr>" + "".join(
            "<tr>" + "".join(f"<td>{e(c)}</td>" for c in r) + "</tr>" for r in s["righe"]) + "</table>")
    elif tipo == "confronto":
        dentro = corpo('<div class="due">' + "".join(
            f'<div><h2>{e(x["titolo"])}</h2><ul>' + "".join(f"<li>{e(v)}</li>" for v in x["voci"]) + "</ul></div>"
            for x in (s["a"], s["b"])) + "</div>")
    elif tipo == "esempio":
        dentro = corpo(f'<div class="due2"><img src="{(img / s["img"]).as_uri()}"><div>'
                       + "".join(f"<p>{grassetti(v)}</p>" for v in s["voci"]) + "</div></div>")
    elif tipo == "griglia":
        righe = (len(s["voci"]) + 1) // 2
        dentro = corpo(f'<ol style="grid-template-rows:repeat({righe},auto)">' + "".join(
            f"<li><b>{i}</b>{e(v)}</li>" for i, v in enumerate(s["voci"], 1)) + "</ol>")
    else:
        raise ValueError(f"tipo di slide sconosciuto: {tipo}")
    return f'<section class="{classe}">{dentro}<footer><span>© 2026 Antonio Scaramuzzino</span><span>Modulo {n}</span></footer></section>'


# ---------------------------------------------------------------- documenti A4

CSS_DOC = """
*{box-sizing:border-box}body{font-family:'Source Sans 3',sans-serif;font-size:11pt;line-height:1.45;color:#1F1F1F;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sopra{color:#0056D2;font-weight:600;margin:0}h1{font-size:25pt;line-height:1.1;margin:2pt 0 8pt}h2{font-size:15pt;margin:20pt 0 6pt;color:#003E9C;break-after:avoid}h3{font-size:12.5pt;break-after:avoid;margin:14pt 0 4pt}
a{color:#0056D2}table{border-collapse:collapse;width:100%;margin:8pt 0;font-size:10pt}tr{break-inside:avoid}th,td{border:1px solid #C9D3E0;padding:5pt 7pt;text-align:left;vertical-align:top}th{background:#E7F1FE}
.admonition,details{background:#F2F6FC;border-radius:6pt;padding:8pt 12pt;margin:10pt 0}.admonition-title,summary{font-weight:700;margin:0 0 4pt;list-style:none;break-after:avoid}summary::-webkit-details-marker{display:none}
p>img{display:block;width:100%;max-width:150mm;margin:6pt auto;break-inside:avoid}
.campo{margin:9pt 0;break-inside:avoid}.et{font-weight:600}.aiuto{color:#5A5A5A;font-size:9.5pt}.righe div{border-bottom:1px solid #8A8F98;height:20pt}.q{display:inline-block;width:10pt;height:10pt;border:1.2px solid #1F1F1F;margin-right:6pt;vertical-align:-1pt}.op{margin:3pt 0}.vuota td{height:22pt}
"""


def dispensa_html(testo, img):
    testo = testo.replace("../assets/img/", img.as_uri() + "/")
    testo = testo.replace("../portfolio.md", "https://mooc.proftecnologia.it/giochi-didattici/portfolio.html")
    r = markdown.markdown(testo, extensions=["admonition", "tables", "attr_list", "md_in_html", "pymdownx.details", "pymdownx.superfences"])
    return r.replace("<details", "<details open")


def campo_html(c):
    t = c["tipo"]
    vuota = lambda n: '<div class="righe">' + "<div></div>" * n + "</div>"
    if t in ("gioco", "text", "data"):
        d = vuota(1)
    elif t == "area":
        d = vuota(c.get("righe", 3))
    elif t in ("radio", "spunte"):
        voci = [o["t"] for o in c["opzioni"]] if t == "radio" else c["voci"]
        d = "".join(f'<div class="op"><span class="q"></span>{e(v)}</div>' for v in voci)
    elif t == "minuti":
        d = "<table><tr>" + "".join(f"<th>{e(v)}</th>" for v in c["voci"]) + "<th>Totale</th></tr><tr class=vuota>" + "<td></td>" * (len(c["voci"]) + 1) + "</tr></table>"
    elif t == "tabella":
        d = "<table><tr>" + "".join(f"<th>{e(k['t'])}</th>" for k in c["colonne"]) + "</tr>" + ("<tr class=vuota>" + "<td></td>" * len(c["colonne"]) + "</tr>") * c.get("righe", 4) + "</table>"
    elif t == "scala":
        d = "<table><tr><th></th>" + "".join(f"<th>{e(x)}</th>" for x in c["livelli"]) + "</tr>" + "".join(
            f"<tr><td>{e(v)}</td>" + '<td><span class="q"></span></td>' * len(c["livelli"]) + "</tr>" for v in c["voci"]) + "</table>"
    elif t == "primadopo":
        d = "<table><tr><th>Domanda</th><th>Corrette prima</th><th>Presenti</th><th>Corrette dopo</th><th>Presenti</th></tr>" + "".join(
            f"<tr class=vuota><td>{i}</td><td></td><td></td><td></td><td></td></tr>" for i in range(1, 6)) + "</table>"
    else:
        raise ValueError(f"tipo di campo sconosciuto: {t}")
    aiuto = f'<div class="aiuto">{e(c["aiuto"])}</div>' if c.get("aiuto") else ""
    return f'<div class="campo"><div class="et">{e(c["label"])}</div>{aiuto}{d}</div>'


def scheda_html(s):
    out = f"<p>{e(s['intro'])}</p>"
    for z in s["sezioni"]:
        out += f"<h2>{e(z['titolo'])}</h2>" + "".join(campo_html(c) for c in z["campi"])
    if s.get("criteri"):
        out += "<h2>Prima di chiudere, controlla</h2>" + "".join(f'<div class="op"><span class="q"></span>{e(c)}</div>' for c in s["criteri"])
    return out


def pagina(css, corpo):
    return f'<!DOCTYPE html><html lang="it"><meta charset="utf-8"><style>{carattere()}{css}</style><body>{corpo}</body></html>'


def main(corso):
    radice = QUI.parent / corso
    img = radice / "img"
    with tempfile.TemporaryDirectory() as t:
        t, lavori = Path(t), []
        for n, d in enumerate(sorted(p for p in (radice / "moduli").iterdir() if p.is_dir()), 1):
            y = lambda f: yaml.safe_load((d / f).read_text(encoding="utf-8"))
            m, titolo = y("modulo.yaml"), None
            titolo = m["titolo"].split(" — ")[-1]
            for c in ("slide", "risorse"):
                shutil.rmtree(d / c, ignore_errors=True)
                (d / c).mkdir()
            testa = lambda che, h: f'<p class="sopra">Giocare per imparare la Tecnologia. {che} del modulo {n}</p><h1>{e(h)}</h1>'
            scheda = y("laboratorio.yaml")["scheda"]
            for nome, contenuto in (
                ("slide", pagina(CSS_SLIDE, "".join(slide_html(s, m, n, img) for s in y("slide.yaml")))),
                ("dispensa", pagina(CSS_DOC, testa("Dispensa", titolo) + dispensa_html((d / "dispensa.md").read_text(encoding="utf-8"), img))),
                ("scheda", pagina(CSS_DOC, testa("Scheda", scheda["titolo"]) + scheda_html(scheda))),
            ):
                f = t / f"{n}-{nome}.html"
                f.write_text(contenuto, encoding="utf-8")
                lavori.append({"tipo": nome, "html": f.as_uri(), "slide": str(d / "slide"),
                               "pdf": str(d / "risorse" / f"{nome}-modulo-{n}.pdf")})
        (t / "lavori.json").write_text(json.dumps(lavori))
        subprocess.run(["node", str(QUI / "materiali.js"), str(t / "lavori.json")], check=True)


if __name__ == "__main__":
    main(sys.argv[1])
