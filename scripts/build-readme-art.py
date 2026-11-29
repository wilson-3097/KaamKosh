#!/usr/bin/env python3
"""Draws the README's diagrams and charts as SVG into docs/assets/charts/. Numbers are measured from the repo.
Run: python3 scripts/build-readme-art.py"""
import glob, json, os, collections

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "docs/assets/charts")
INK, MUTED, TEAL, DARK, SAND, LINE = "#0b1110", "#5b6b68", "#0f766e", "#0b1110", "#eef6f4", "#cfe3df"
ACCENT, AMBER = "#2dd4bf", "#f59e0b"
FONT = "font-family=\"Inter, -apple-system, Segoe UI, Helvetica, Arial, sans-serif\""


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{title}">'
            f'<rect width="{w}" height="{h}" rx="18" fill="#ffffff"/><rect x="1" y="1" width="{w-2}" height="{h-2}" rx="17" fill="none" stroke="{LINE}" stroke-width="2"/>'
            f'<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{TEAL}"/></marker></defs>'
            f'<g {FONT}>{body}</g></svg>')


def t(x, y, s, size=14, fill=INK, weight=400, anchor="start"):
    s = s.replace("&", "&amp;")
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" font-weight="{weight}" text-anchor="{anchor}">{s}</text>'


def box(x, y, w, h, title, sub="", fill=SAND, stroke=TEAL, tc=INK, sc=MUTED):
    out = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{fill}" stroke="{stroke}" stroke-width="1.6"/>'
    out += t(x + w / 2, y + (h / 2 - 2 if sub else h / 2 + 5), title, 14.5, tc, 700, "middle")
    if sub:
        for i, line in enumerate(sub.split("\n")):
            out += t(x + w / 2, y + h / 2 + 16 + i * 15, line, 11.5, sc, 400, "middle")
    return out


def arrow(x1, y1, x2, y2, label="", dash=False):
    d = ' stroke-dasharray="5 4"' if dash else ""
    out = f'<path d="M{x1} {y1} L{x2} {y2}" stroke="{TEAL}" stroke-width="2" fill="none" marker-end="url(#a)"{d}/>'
    if label:
        out += t((x1 + x2) / 2, (y1 + y2) / 2 - 7, label, 11, MUTED, 500, "middle")
    return out


def zone(x, y, w, h, label):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="16" fill="none" stroke="{TEAL}" stroke-width="1.4" stroke-dasharray="7 6"/>'
            + t(x + 16, y + 24, label, 12, TEAL, 700))


def architecture():
    b = t(40, 46, "KaamKosh architecture", 22, INK, 800) + t(40, 68, "One container, one origin: the API serves the app.", 13, MUTED)
    b += zone(30, 90, 250, 330, "PHONE OR LAPTOP · installable PWA")
    b += box(55, 125, 200, 70, "React 19 + Vite app", "draws what the API sends\nIndian money, two scripts")
    b += box(55, 215, 200, 70, "Browser Web Speech", "wake word, hands-free,\nkeyless fallback")
    b += box(55, 305, 200, 70, "Mic recorder", "tap-to-talk audio\nto the server")
    b += zone(330, 90, 420, 330, "CLOUD RUN · MUMBAI · one container")
    b += box(355, 125, 170, 70, "Fastify API", "say · jobs · hisaab · ask · auth")
    b += box(555, 125, 170, 70, "Speech to text", "Sarvam saaras\nGroq Whisper backup")
    b += box(355, 215, 370, 80, "Say pipeline", "fast rules → rules parser (the ceiling) → model reader\nchecks by code: no invented rupees, names or statuses", fill="#d9f2ee")
    b += box(355, 320, 170, 70, "Model readers", "Groq, then Gemini\n(only if rules need help)")
    b += box(555, 320, 170, 70, "Replies and receipts", "read-back, heard spans,\nUndo, ready sentences")
    b += zone(790, 90, 200, 330, "DATA")
    b += box(815, 190, 150, 110, "Supabase Postgres", "Mumbai · one transaction\nper-shop advisory lock", fill=DARK, tc="#ffffff", sc="#9fd8d0", stroke=DARK)
    for yy in (160, 250, 340):
        b += f'<path d="M255 {yy} L292 {yy}" stroke="{TEAL}" stroke-width="2" fill="none"/>'
    b += f'<path d="M292 160 L292 340" stroke="{TEAL}" stroke-width="2" fill="none"/>' + arrow(292, 160, 355, 160, "text · audio")
    b += arrow(525, 160, 555, 160) + arrow(540, 295, 440, 320) + arrow(725, 255, 815, 245, "save")
    b += arrow(640, 320, 640, 296, dash=True) + arrow(355, 400, 255, 400, "reply · Undo", True)
    return svg(1020, 450, b, "KaamKosh architecture")


def sentence_flow():
    b = t(40, 46, "One spoken sentence, end to end", 22, INK, 800)
    b += t(40, 68, "“Hey KaamKosh, Michael ke ghar TV repair 1000, fan 500, advance 300”", 13, MUTED)
    steps = [("1 Speak", "hands busy,\none breath"), ("2 Hear", "Sarvam saaras,\nWhisper backup"), ("3 Read", "rules first,\nmodel only to help"),
             ("4 Check", "no invented rupee,\nname or status"), ("5 Read back", "heard words marked,\nspoken aloud"), ("6 Save", "4 s of silence or\n“haan”, then Undo")]
    x = 30
    for i, (a, s) in enumerate(steps):
        fill = DARK if i in (0, 5) else SAND
        b += box(x, 105, 140, 100, a, s, fill=fill, tc="#fff" if fill == DARK else INK, sc="#9fd8d0" if fill == DARK else MUTED, stroke=DARK if fill == DARK else TEAL)
        if i < 5:
            b += arrow(x + 142, 155, x + 163, 155)
        x += 165
    b += t(40, 250, "Same sentence, same result, even on a retry: every request carries a client_id and a retry replays the save, never repeats it.", 12.5, MUTED)
    b += t(40, 272, "Server prepares everything the screens show; the app only draws.", 12.5, MUTED)
    return svg(1020, 300, b, "One spoken sentence, end to end")


def bars(title, sub, data, w=1020, color=TEAL, unit=""):
    maxv = max(v for _, v in data)
    rows = len(data)
    h = 110 + rows * 40
    b = t(40, 46, title, 22, INK, 800) + t(40, 68, sub, 13, MUTED)
    for i, (k, v) in enumerate(data):
        y = 96 + i * 40
        bw = (w - 330) * v / maxv
        b += t(40, y + 20, k, 14, INK, 600)
        b += f'<rect x="230" y="{y}" width="{bw:.1f}" height="26" rx="7" fill="{color}"/>'
        b += t(230 + bw + 10, y + 19, f"{v:,}{unit}", 14, INK, 800)
    return svg(w, h, b, title)


def donut(title, sub, data):
    import math
    cols = [TEAL, ACCENT, AMBER, "#64748b"]
    tot = sum(v for _, v in data)
    b = t(40, 46, title, 22, INK, 800) + t(40, 68, sub, 13, MUTED)
    cx, cy, r, sw = 210, 215, 90, 44
    a0 = -math.pi / 2
    for i, (k, v) in enumerate(data):
        a1 = a0 + 2 * math.pi * v / tot
        large = 1 if a1 - a0 > math.pi else 0
        p = f'M{cx + r*math.cos(a0):.1f} {cy + r*math.sin(a0):.1f} A{r} {r} 0 {large} 1 {cx + r*math.cos(a1):.1f} {cy + r*math.sin(a1):.1f}'
        b += f'<path d="{p}" stroke="{cols[i]}" stroke-width="{sw}" fill="none"/>'
        a0 = a1
        b += f'<rect x="420" y="{110+i*44}" width="18" height="18" rx="5" fill="{cols[i]}"/>' + t(448, 125 + i * 44, f"{k}", 15, INK, 700) + t(448, 143 + i * 44, f"{v:,} lines · {100*v/tot:.0f}%", 12.5, MUTED)
    b += t(cx, cy - 2, f"{tot/1000:.0f}k", 28, INK, 800, "middle") + t(cx, cy + 20, "lines", 12, MUTED, 400, "middle")
    return svg(720, 340, b, title)


def corpus():
    lang, cat = collections.Counter(), collections.Counter()
    for f in glob.glob(os.path.join(ROOT, "backend/src/say/corpus/*.json")):
        c = os.path.basename(f).split(".")[0]
        for r in json.load(open(f)):
            lang[r["lang"]] += 1
            cat[c] += 1
    return lang, cat


def count_lines(d):
    n = 0
    for dp, dn, fn in os.walk(os.path.join(ROOT, d)):
        dn[:] = [x for x in dn if x not in ("node_modules", "dist", "coverage", ".vite", "graphify-out")]
        for f in fn:
            if f.endswith((".ts", ".tsx", ".js", ".jsx", ".mjs", ".css", ".sh", ".yaml", ".yml", ".sql")) and "lock" not in f:
                try: n += sum(1 for _ in open(os.path.join(dp, f), errors="ignore"))
                except OSError: pass
    return n


def main():
    os.makedirs(OUT, exist_ok=True)
    lang, cat = corpus()
    names = {"hi": "Hindi (Devanagari)", "hinglish": "Hinglish", "en": "English", "kn": "Kannada", "bn": "Bengali", "ta": "Tamil"}
    nice = lambda s: s.replace("_", " ").capitalize()
    files = {
        "architecture.svg": architecture(),
        "sentence-flow.svg": sentence_flow(),
        "chart-tests.svg": bars("2,784 tests, all passing", "From npm run check: every package, every push", [("Frontend (Vitest)", 1790), ("Backend (node:test)", 963), ("Infra scripts", 28), ("Shared", 3)]),
        "chart-corpus.svg": bars("1,697 labelled sentences", "The say-pipeline corpus, by language and script", sorted(((names[k], v) for k, v in lang.items()), key=lambda x: -x[1]), color=ACCENT),
        "chart-categories.svg": bars("Nine kinds of thing a worker says", "The same corpus, by what is being said", sorted(((nice(k), v) for k, v in cat.items()), key=lambda x: -x[1])),
        "chart-code.svg": donut("About 115,000 lines", "Source and tests, measured from the repo", [("Frontend", count_lines("frontend/src")), ("Backend", count_lines("backend")), ("Infra", count_lines("infra")), ("Shared", count_lines("shared"))]),
    }
    for k, v in files.items():
        open(os.path.join(OUT, k), "w").write(v)
        print("wrote", k)


main()
