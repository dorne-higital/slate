# Wide hero backgrounds for danhorne: busy edges, calm middle for the words. Drawn at 1600x900, rendered at 1.5x.
W, H = 1600, 900
OUT = 'scripts/sites/danhorne-art/' # run from the repo root

def sparkle(x, y, r, fill, op=1):
    return f'<path transform="translate({x} {y}) scale({r/50})" d="M0 -50 C6 -14 14 -6 50 0 C14 6 6 14 0 50 C-6 14 -14 6 -50 0 C-14 -6 -6 -14 0 -50 Z" fill="{fill}" opacity="{op}"/>'

def squiggle(x, y, s, stroke, op=1, w=14):
    return f'<path transform="translate({x} {y}) scale({s})" d="M0 0 q40 -50 80 0 t80 0 t80 0" fill="none" stroke="{stroke}" stroke-width="{w/s}" stroke-linecap="round" opacity="{op}"/>'

def browser(x, y, w, h, rot, frame, bar, body, accent, line, op=1):
    r = 22
    return f'''<g transform="rotate({rot} {x + w/2} {y + h/2})" opacity="{op}">
  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{frame}"/>
  <path d="M{x} {y + r} a{r} {r} 0 0 1 {r} -{r} h{w - 2*r} a{r} {r} 0 0 1 {r} {r} v26 h-{w} z" fill="{bar}"/>
  <circle cx="{x + 26}" cy="{y + 24}" r="7" fill="{accent}"/><circle cx="{x + 48}" cy="{y + 24}" r="7" fill="{line}"/><circle cx="{x + 70}" cy="{y + 24}" r="7" fill="{line}"/>
  <rect x="{x + 22}" y="{y + 70}" width="{w*0.45}" height="18" rx="9" fill="{body}"/>
  <rect x="{x + 22}" y="{y + 100}" width="{w*0.32}" height="18" rx="9" fill="{body}"/>
  <rect x="{x + 22}" y="{y + 136}" width="{w*0.38}" height="9" rx="4.5" fill="{line}"/>
  <rect x="{x + 22}" y="{y + 154}" width="{w*0.3}" height="9" rx="4.5" fill="{line}"/>
  <rect x="{x + 22}" y="{y + 180}" width="{w*0.16}" height="26" rx="13" fill="{accent}"/>
  <rect x="{x + w*0.58}" y="{y + 64}" width="{w*0.36}" height="{min(h - 90, 150)}" rx="14" fill="{line}"/>
</g>'''

def phone(x, y, w, rot, frame, screen, top, lines, op=1):
    h = w * 2
    return f'''<g transform="rotate({rot} {x + w/2} {y + h/2})" opacity="{op}">
  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{w*0.17}" fill="{frame}"/>
  <rect x="{x + 9}" y="{y + 9}" width="{w - 18}" height="{h - 18}" rx="{w*0.12}" fill="{screen}"/>
  <path d="M{x + 9} {y + 9 + w*0.12} a{w*0.12} {w*0.12} 0 0 1 {w*0.12} -{w*0.12} h{w - 18 - 2*w*0.12} a{w*0.12} {w*0.12} 0 0 1 {w*0.12} {w*0.12} v{h*0.28} h-{w - 18} z" fill="{top}"/>
  <rect x="{x + w*0.2}" y="{y + h*0.12}" width="{w*0.55}" height="12" rx="6" fill="{lines}"/>
  <rect x="{x + w*0.2}" y="{y + h*0.12 + 22}" width="{w*0.4}" height="12" rx="6" fill="{lines}"/>
  <rect x="{x + w*0.14}" y="{y + h*0.42}" width="{w*0.72}" height="{h*0.18}" rx="12" fill="{lines}" opacity=".5"/>
  <rect x="{x + w*0.14}" y="{y + h*0.64}" width="{w*0.72}" height="{h*0.18}" rx="12" fill="{lines}" opacity=".5"/>
</g>'''

def cursor(x, y, rot, fill, edge, s=1):
    return f'<g transform="translate({x} {y}) rotate({rot}) scale({s})"><path d="M0 0 L0 92 L24 70 L42 110 L60 101 L42 63 L74 60 Z" fill="{fill}" stroke="{edge}" stroke-width="8" stroke-linejoin="round"/></g>'

def svg(bg, body, defs=''):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs>{defs}</defs>{bg}{body}</svg>'

files = {}

# 1. Navy night: dark navy, UI pieces at the corners, a soft glow in the middle. White words need no overlay.
files['hero-bg-navy'] = svg(
    '<rect width="1600" height="900" fill="#1B1F3B"/><rect width="1600" height="900" fill="url(#glow)"/>',
    ''.join([
        '<circle cx="1480" cy="120" r="210" fill="#262B4F"/>',
        '<circle cx="90" cy="860" r="240" fill="#262B4F"/>',
        browser(-60, 70, 420, 280, -9, '#262B4F', '#30365E', '#3A416F', '#D43C28', '#3A416F'),
        phone(1310, 470, 170, 10, '#2E3460', '#262B4F', '#D43C28', '#3A416F'),
        browser(1180, -40, 380, 250, 7, '#262B4F', '#30365E', '#3A416F', '#FFC857', '#3A416F', .9),
        phone(80, 520, 140, -12, '#2E3460', '#262B4F', '#FFC857', '#3A416F', .9),
        sparkle(300, 470, 30, '#FFC857'), sparkle(1300, 360, 22, '#D43C28'), sparkle(1460, 780, 16, '#A8DADC'),
        sparkle(560, 110, 12, '#FFFFFF', .6), sparkle(1040, 820, 14, '#FFFFFF', .5),
        squiggle(470, 790, 1, '#D43C28', .9), squiggle(1010, 90, .8, '#A8DADC', .7),
        '<circle cx="1120" cy="760" r="10" fill="#FFC857" opacity=".8"/><circle cx="430" cy="250" r="8" fill="#A8DADC" opacity=".7"/>',
    ]),
    '<radialGradient id="glow" cx=".5" cy=".5" r=".45"><stop offset="0" stop-color="#2B3160"/><stop offset="1" stop-color="#1B1F3B" stop-opacity="0"/></radialGradient>'
)

# 2. Coral: the main colour, with pieces in deeper and lighter corals. White words read on it as they do on the buttons.
files['hero-bg-coral'] = svg(
    '<rect width="1600" height="900" fill="#D43C28"/>',
    ''.join([
        '<circle cx="1500" cy="100" r="240" fill="#C2341F"/>',
        '<circle cx="80" cy="880" r="260" fill="#C2341F"/>',
        browser(-80, 520, 440, 290, 8, '#B8301C', '#A92B19', '#E0614F', '#FFC857', '#C93A26'),
        browser(1220, 560, 420, 280, -8, '#B8301C', '#A92B19', '#E0614F', '#1B1F3B', '#C93A26'),
        phone(110, 40, 150, -14, '#1B1F3B', '#B8301C', '#FFC857', '#E0614F'),
        phone(1350, 60, 140, 12, '#1B1F3B', '#B8301C', '#FFFFFF', '#E0614F', .95),
        cursor(1130, 260, -14, '#1B1F3B', '#FFFFFF', .8),
        sparkle(420, 300, 26, '#FFC857'), sparkle(1180, 760, 20, '#FFFFFF', .9), sparkle(560, 830, 14, '#1B1F3B', .8),
        squiggle(1000, 110, .9, '#FFC857', .9), squiggle(420, 840, .7, '#1B1F3B', .5),
        '<circle cx="700" cy="70" r="10" fill="#FFFFFF" opacity=".5"/><circle cx="960" cy="840" r="12" fill="#FFC857" opacity=".8"/>',
    ])
)

# 3. Sunny: the peach-to-yellow wash of the illustrations, shapes round the edges. For dark words (light overlay or none).
files['hero-bg-sunny'] = svg(
    '<rect width="1600" height="900" fill="url(#sun)"/>',
    ''.join([
        '<circle cx="1420" cy="180" r="260" fill="#FFC857" opacity=".75"/>',
        '<circle cx="140" cy="820" r="230" fill="#F4A792" opacity=".45"/>',
        browser(-70, 90, 400, 270, -8, '#FFFFFF', '#1B1F3B', '#1B1F3B', '#D43C28', '#E3F2F3'),
        phone(1330, 430, 160, 9, '#1B1F3B', '#FFFFFF', '#D43C28', '#FFF1CC'),
        '<g transform="rotate(-6 250 760)"><rect x="150" y="660" width="200" height="200" rx="22" fill="#A8DADC"/><path d="M196 760 l30 30 l60 -64" fill="none" stroke="#1B1F3B" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/></g>',
        sparkle(250, 470, 26, '#1B1F3B'), sparkle(1220, 300, 22, '#D43C28'), sparkle(1500, 820, 14, '#FFFFFF'),
        squiggle(1060, 800, 1, '#D43C28'), squiggle(470, 80, .8, '#1B1F3B', .8),
        '<circle cx="1240" cy="640" r="12" fill="#1B1F3B" opacity=".8"/><circle cx="560" cy="820" r="10" fill="#D43C28"/>',
    ]),
    '<linearGradient id="sun" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFEBC2"/><stop offset="1" stop-color="#FAD0C2"/></linearGradient>'
)

# 4. Blueprint: navy with a fine grid, outlined windows and a phone like a sketch, little coral and yellow notes.
grid = ''.join(f'<path d="M{x} 0 V900" stroke="#FFFFFF" stroke-opacity=".05"/>' for x in range(0, 1601, 40)) + ''.join(f'<path d="M0 {y} H1600" stroke="#FFFFFF" stroke-opacity=".05"/>' for y in range(0, 901, 40))
def outline_browser(x, y, w, h, rot, c):
    return f'''<g transform="rotate({rot} {x + w/2} {y + h/2})" fill="none" stroke="{c}" stroke-width="3" stroke-opacity=".55">
  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="20"/><path d="M{x} {y + 44} H{x + w}"/>
  <circle cx="{x + 24}" cy="{y + 22}" r="6"/><circle cx="{x + 44}" cy="{y + 22}" r="6"/><circle cx="{x + 64}" cy="{y + 22}" r="6"/>
  <rect x="{x + 26}" y="{y + 72}" width="{w*0.42}" height="16" rx="8"/><rect x="{x + 26}" y="{y + 100}" width="{w*0.3}" height="16" rx="8"/>
  <rect x="{x + w*0.58}" y="{y + 66}" width="{w*0.34}" height="{h - 100}" rx="12"/><path d="M{x + w*0.6} {y + h - 44} l{w*0.1} -{h*0.25} l{w*0.07} {h*0.12} l{w*0.06} -{h*0.06} l{w*0.08} {h*0.19}"/>
</g>'''
files['hero-bg-blueprint'] = svg(
    '<rect width="1600" height="900" fill="#1B1F3B"/>' + grid,
    ''.join([
        outline_browser(40, 80, 400, 280, -6, '#A8DADC'),
        outline_browser(1170, 520, 400, 280, 6, '#A8DADC'),
        '<g transform="rotate(10 1400 220)" fill="none" stroke="#A8DADC" stroke-width="3" stroke-opacity=".55"><rect x="1330" y="70" width="150" height="300" rx="26"/><path d="M1385 92 h40"/><rect x="1352" y="120" width="106" height="70" rx="10"/><rect x="1352" y="205" width="106" height="40" rx="10"/><rect x="1352" y="260" width="106" height="40" rx="10"/></g>',
        '<g transform="rotate(-8 230 720)"><rect x="150" y="620" width="170" height="170" rx="14" fill="#FFC857"/><rect x="176" y="660" width="110" height="10" rx="5" fill="#1B1F3B" opacity=".6"/><rect x="176" y="684" width="80" height="10" rx="5" fill="#1B1F3B" opacity=".6"/><rect x="176" y="708" width="96" height="10" rx="5" fill="#1B1F3B" opacity=".6"/></g>',
        '<g transform="rotate(6 1110 140)"><rect x="1040" y="70" width="140" height="140" rx="14" fill="#D43C28"/><path d="M1076 142 l20 20 l44 -46" fill="none" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g>',
        '<path d="M300 400 C 340 460, 260 520, 300 590" fill="none" stroke="#FFC857" stroke-width="4" stroke-dasharray="2 16" stroke-linecap="round" opacity=".8"/>',
        sparkle(1080, 760, 18, '#FFC857'), sparkle(560, 160, 14, '#D43C28'), sparkle(1500, 470, 12, '#FFFFFF', .7),
    ])
)

for name, s in files.items():
    open(OUT + name + '.svg', 'w').write(s)
print(list(files))
