"""Writes src/modules/ffb/styles/ffb-dark.css from ffb-portal.css: dark-mode overrides for every light colour.

Run from the portal folder: python scripts/ffb_dark_css.py src/modules/ffb/styles/ffb-portal.css src/modules/ffb/styles/ffb-dark.css
"""
import re, sys
src, out = sys.argv[1], sys.argv[2]
css = open(src, encoding="utf-8").read()
css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)

def norm(h):
    h = h.lower()
    if len(h) == 4:
        h = "#" + "".join(c * 2 for c in h[1:])
    return h

BG = {"#ffffff": "#131C18", "#f8fafc": "#18231E", "#f1f5f9": "#1E2B25", "#f9fafb": "#18231E", "#f3f8ef": "#17301F",
      "#f7f9f8": "#18231E", "#fef2f2": "#3A1A1A", "#fee2e2": "#4A2020", "#fffbeb": "#33280F", "#fef3c7": "#3D300F",
      "#fff7ed": "#33240F", "#e2e8f0": "#263630", "#cbd5e1": "#3A4D44", "#ecfdf5": "#17301F", "#f0fdf4": "#17301F",
      "#eff6ff": "#142636", "#f8f9fa": "#18231E", "#f5f5f5": "#18231E", "#fafafa": "#18231E", "#e5e7eb": "#263630",
      "#f3f4f6": "#1E2B25", "#dbeafe": "#142636", "#dcfce7": "#17301F", "#e8f5e9": "#17301F", "#fde68a": "#4A3A12",
      "#fecaca": "#4A2020", "#fff1f2": "#3A1A1A", "#ffe4e6": "#4A2020", "#d1fae5": "#17301F"}
TX = {"#0f172a": "#F0F5F1", "#1e293b": "#E3EAE5", "#334155": "#D2DDD6", "#475569": "#ADBDB3", "#64748b": "#93A59A",
      "#94a3b8": "#7D8F84", "#000000": "#F0F5F1", "#223029": "#E3EAE5", "#2d3e35": "#D2DDD6", "#111827": "#F0F5F1",
      "#374151": "#D2DDD6", "#4b5563": "#ADBDB3", "#6b7280": "#93A59A", "#3f8432": "#8FD18B", "#2d6a2c": "#8FD18B",
      "#991b1b": "#FF9C93", "#b91c1c": "#FF9C93", "#dc2626": "#FF8C80", "#92400e": "#F2C066", "#b45309": "#F2C066",
      "#1d4ed8": "#8EC5FF", "#be123c": "#FF9CB0", "#166534": "#8FD18B", "#15803d": "#8FD18B", "#065f46": "#8FD18B"}
BD = {"#e2e8f0": "#2A3A33", "#cbd5e1": "#3A4D44", "#f1f5f9": "#22302A", "#e5e7eb": "#2A3A33", "#d1d5db": "#3A4D44",
      "#fca5a5": "#7A2E2E", "#fecaca": "#7A2E2E", "#ffffff": "#2A3A33", "#f3f4f6": "#22302A"}
HEX = re.compile(r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b")
NAMED = {"white": "#ffffff", "black": "#000000"}       # colour words the stylesheet uses as well as hex
WORD = re.compile(r"(?<![\w-])(white|black)(?![\w-])", re.I)

def prefix(sel):
    sel = sel.strip()
    if not sel or sel.startswith(("@", ":root", "html", "body")):
        return None
    return f"html.fi-dark {sel}" if ".ffb-portal" in sel else f"html.fi-dark .ffb-portal {sel}"

def decls_for(body):
    outs = []
    for d in body.split(";"):
        if ":" not in d:
            continue
        prop, val = d.split(":", 1)
        prop, val = prop.strip().lower(), val.strip()
        if "gradient" in val or "var(" in val and not HEX.search(val):
            continue
        hexes = [norm(h) for h in HEX.findall(val)] or [NAMED[w.lower()] for w in WORD.findall(val)]
        if not hexes:
            continue
        h = hexes[0]
        if prop in ("background", "background-color") and h in BG:
            outs.append(f"background-color: {BG[h]} !important")
        elif prop == "color" and h in TX:
            outs.append(f"color: {TX[h]} !important")
        elif prop in ("fill",) and h in TX:
            outs.append(f"fill: {TX[h]} !important")
        elif prop.startswith("border") and h in BD:
            side = prop.replace("-color", "")
            side = side if side in ("border-top", "border-bottom", "border-left", "border-right") else "border"
            outs.append(f"{side}-color: {BD[h]} !important")
        elif prop in ("outline", "outline-color") and h in BD:
            outs.append(f"outline-color: {BD[h]} !important")
    return outs

rules = []
def walk(text, media=None):
    i = 0
    while i < len(text):
        j = text.find("{", i)
        if j < 0:
            break
        head = text[i:j].strip()
        depth, k = 1, j + 1
        while k < len(text) and depth:
            depth += {"{": 1, "}": -1}.get(text[k], 0)
            k += 1
        body = text[j + 1:k - 1]
        if head.startswith("@media"):
            walk(body, head)
        elif head.startswith("@"):
            pass                                   # keyframes, font-face, supports: left alone
        else:
            ds = decls_for(body)
            sels = [p for p in (prefix(s) for s in head.split(",")) if p]
            if ds and sels:
                rules.append((media, ",\n".join(sels), ds))
        i = k
walk(css)

lines = ["/*", " * The FFB counter (Plantation360) in dark mode (owner, 26 Dec 2026: dark mode on every page). Generated from",
         " * ffb-portal.css: every light background, dark text and pale border of its rules, then the same colours where the",
         " * pages set them inline (the browser writes them as rgb()). Only under html.fi-dark: the light look is unchanged.",
         " * Regenerate when ffb-portal.css changes: python scripts/ffb_dark_css.py (the colour mapping is in it).", " */",
         "html.fi-dark .ffb-portal {", "  --bg-page: #0C1210; --bg-panel: #131C18; --bg-sidebar: #131C18; --bg-topbar: #131C18;",
         "  --text-main: #F0F5F1; --text-sub: #D2DDD6; --text-muted: #ADBDB3; --text-on-dark: #F0F5F1;",
         "  --border-subtle: #2A3A33; --border-accent: #2A3A33; --clr-brand-light: #17301F;",
         "  --shadow-flat: none; --shadow-panel: none; --shadow-card: none; --shadow-hover: 0 4px 12px 0 rgba(0, 0, 0, 0.4);",
         "  /* the second set of colours the later pages use (polish.css) */",
         "  --bg-body: #0C1210; --surface-0: #0C1210; --surface-1: #131C18; --surface-2: #18231E; --surface-3: #1E2B25;",
         "  --text-strong: #F0F5F1; --text-body: #D2DDD6; --border-soft: #2A3A33; --border-strong: #3A4D44;",
         "  --shadow-soft: none; --shadow-overlay: 0 24px 56px -24px rgba(0, 0, 0, 0.68);",
         "  color-scheme: dark;", "}"]
for media, sel, ds in rules:
    block = f"{sel} {{ {'; '.join(dict.fromkeys(ds))}; }}"
    lines.append(f"{media} {{\n{block}\n}}" if media else block)

def rgb(h):
    h = norm(h)
    return f"rgb({int(h[1:3], 16)}, {int(h[3:5], 16)}, {int(h[5:7], 16)})"
lines.append("/* the same colours set inline by the pages */")
for h, dark in BG.items():
    r = rgb(h)
    lines.append(f'html.fi-dark .ffb-portal [style*="background: {r}"], html.fi-dark .ffb-portal [style*="background-color: {r}"] {{ background-color: {dark} !important; }}')
lines.append('html.fi-dark .ffb-portal [style*="background: white"], html.fi-dark .ffb-portal [style*="background-color: white"] { background-color: #131C18 !important; }')
for h, dark in TX.items():
    r = rgb(h)
    lines.append(f'html.fi-dark .ffb-portal [style^="color: {r}"], html.fi-dark .ffb-portal [style*="; color: {r}"] {{ color: {dark} !important; }}')
for h, dark in BD.items():
    r = rgb(h)
    lines.append(f'html.fi-dark .ffb-portal [style*="solid {r}"], html.fi-dark .ffb-portal [style*="border-color: {r}"] {{ border-color: {dark} !important; }}')
lines.append("html.fi-dark .ffb-portal input, html.fi-dark .ffb-portal select, html.fi-dark .ffb-portal textarea { background-color: #131C18; color: #F0F5F1; border-color: #2A3A33; }")
lines.append("html.fi-dark .ffb-portal .select-input, html.fi-dark .ffb-portal .date-input, html.fi-dark .ffb-portal .search-input, "
             "html.fi-dark .ffb-portal .review-comment-input { background-color: #18231E !important; color: #F0F5F1 !important; }")
lines.append("html.fi-dark .ffb-portal input::placeholder, html.fi-dark .ffb-portal textarea::placeholder { color: #7D8F84; }")
lines.append("html.fi-dark .ffb-portal .leaflet-container { background: #0C1210; }")
open(out, "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")
print(len(rules), "rules from the stylesheet")
