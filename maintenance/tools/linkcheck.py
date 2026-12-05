"""Check relative links in Markdown and HTML files.

    python maintenance/tools/linkcheck.py <file or dir>... [--html] [--quiet]

Markdown: `[text](target)` and `![alt](target)`, outside code fences; a `#anchor`
on a .md target must match one of its headings. With `--html`, also `href`/`src`
in .html files. URLs (`http:`, `mailto:` ...) and pure in-page anchors are skipped.
Prints one line per broken link and a summary; exits 1 when any link is broken.
"""
import pathlib, re, sys, urllib.parse

SKIP_DIRS = {".git", "node_modules", "__pycache__"}
MD_LINK = re.compile(r"!?\[[^\]]*\]\((<[^>]+>|[^)\s]+)(?:\s+\"[^\"]*\")?\)")
HTML_LINK = re.compile(r"""\b(?:href|src)\s*=\s*["']([^"']+)["']""", re.I)


def slug(h: str) -> str:
    h = re.sub(r"[`*]", "", h.strip()).lower()
    h = re.sub(r"[^\w一-鿿\- ]", "", h)
    return h.replace(" ", "-")


def files(roots, exts):
    for r in roots:
        p = pathlib.Path(r)
        if p.is_file():
            if p.suffix in exts:
                yield p
            continue
        for f in p.rglob("*"):
            if f.is_file() and f.suffix in exts and not SKIP_DIRS & set(f.parts):
                yield f


def links(f: pathlib.Path):
    text = f.read_text(encoding="utf-8", errors="replace")
    if f.suffix == ".md":
        body = re.sub(r"```.*?```", "", text, flags=re.S)
        for m in MD_LINK.finditer(body):
            yield m.group(1).strip("<>")
    else:
        for m in HTML_LINK.finditer(text):
            yield m.group(1)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    exts = {".md", ".html"} if "--html" in sys.argv else {".md"}
    quiet = "--quiet" in sys.argv
    total = bad = 0
    for f in files(args or ["."], exts):
        for href in links(f):
            if re.match(r"[a-zA-Z][a-zA-Z0-9+.-]*:", href) or href.startswith(("#", "//", "{", "$")):
                continue
            total += 1
            path, _, frag = href.partition("#")
            path = path.split("?")[0]
            target = (f.parent / urllib.parse.unquote(path)).resolve() if path else f.resolve()
            if not target.exists():
                bad += 1
                quiet or print("MISSING", f, href)
                continue
            if frag and target.suffix == ".md" and f.suffix == ".md":
                heads = [slug(h) for h in re.findall(r"^#+\s+(.+)$", target.read_text(encoding="utf-8"), flags=re.M)]
                if slug(urllib.parse.unquote(frag)) not in heads:
                    bad += 1
                    quiet or print("ANCHOR", f, href)
    print("links", total, "bad", bad)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
