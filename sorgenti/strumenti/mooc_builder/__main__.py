"""CLI entry point for mooc-builder."""
import sys
from pathlib import Path
import argparse

from .build import build_mooc, scaffold_new


def main():
    parser = argparse.ArgumentParser(
        prog="mooc-builder",
        description="Genera un MOOC statico (MkDocs Material) da una cartella di materiali strutturati."
    )
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_build = sub.add_parser("build", help="Genera il sito MOOC dalla cartella corso/")
    p_build.add_argument("corso_dir", type=Path, help="Cartella radice del corso (contenente corso.yaml e moduli/)")
    p_build.add_argument("--output", "-o", type=Path, default=None,
                         help="Cartella di output (default: <corso_dir>/site)")
    p_build.add_argument("--serve", action="store_true",
                         help="Dopo la build, avvia un server di anteprima locale")

    p_serve = sub.add_parser("serve", help="Avvia il server di anteprima del sito già buildato")
    p_serve.add_argument("corso_dir", type=Path)
    p_serve.add_argument("--port", "-p", type=int, default=8000)

    p_new = sub.add_parser("new", help="Crea uno scheletro vuoto di corso pronto da riempire")
    p_new.add_argument("corso_dir", type=Path, help="Path della nuova cartella corso da creare")
    p_new.add_argument("--moduli", "-m", type=int, default=5, help="Numero di moduli (default 5)")

    args = parser.parse_args()

    if args.cmd == "build":
        out = args.output or args.corso_dir / "site"
        site_dir = build_mooc(args.corso_dir, out)
        print(f"\n✓ Sito generato in: {site_dir}")
        if args.serve:
            _serve(args.corso_dir, port=8000)
    elif args.cmd == "serve":
        _serve(args.corso_dir, port=args.port)
    elif args.cmd == "new":
        scaffold_new(args.corso_dir, n_moduli=args.moduli)
        print(f"\n✓ Scheletro creato in: {args.corso_dir}")
        print("  Modifica corso.yaml e i file in moduli/ per inserire i contenuti.")


def _serve(corso_dir: Path, port: int = 8000):
    """Serve la cartella site/ via http.server."""
    import http.server, socketserver, os
    site = corso_dir / "site"
    if not site.exists():
        print(f"⚠ Sito non ancora buildato. Esegui prima: mooc-builder build {corso_dir}")
        sys.exit(1)
    os.chdir(site)
    Handler = http.server.SimpleHTTPRequestHandler
    with socketserver.TCPServer(("", port), Handler) as httpd:
        print(f"\n→ Sito in ascolto su http://localhost:{port}")
        print("  Premi Ctrl+C per fermare.")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n✓ Server fermato.")


if __name__ == "__main__":
    main()
