"""Build the IA proposal prototype from snapshots of the live app.

Reads git-ignored raw snapshots in _raw/, swaps real data for sample data,
and writes:
  frags/<page>.html  the content area of each page (inside <main class="_content_172vb_134">)
  frags/shell.html   the app shell (sidebar, project header, tabs) with an empty content area
  frags/menu.html    the open create menu
Run: python3 build.py
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, '_raw')
OUT = os.path.join(HERE, 'frags')
os.makedirs(OUT, exist_ok=True)

# real text -> sample text lives next to the raw snapshots (git-ignored), since it names real data
_MAP = json.load(open(os.path.join(RAW, 'sample_map.json')))
GLOBAL = _MAP['GLOBAL']
PER_FILE = _MAP['PER_FILE']


def sanitize(name, t):
    t = re.sub(r'<script\b[\s\S]*?</script>', '', t)
    t = re.sub(r'<!--(SHEETS|URL)[^>]*-->\n?', '', t)
    for a, b in PER_FILE.get(name, {}).items():
        t = t.replace(a, b)
    for a, b in GLOBAL.items():
        t = t.replace(a, b)
    if name == 'p_agents':
        names = iter(['Event planner', 'Newsletter writer', 'SEO helper', 'Lead router', 'Brand voice checker', 'Meeting notes'])
        t = re.sub(r'(data-test-id="agent-card-name">)Untitled ', lambda m: m.group(1) + next(names, 'Untitled') + ' ', t)
    # links and ids that point at real workflows, projects and chats
    t = t.replace('"../assets/', '"assets/').replace('"../static/', '"static/')
    t = re.sub(r'href="/[^"]*"', 'href="#"', t)
    t = re.sub(r'<a ([^>]*?)href="https?://[^"]*"', r'<a \1href="#"', t)
    t = re.sub(r'data-resourceid="[^"]*"', 'data-resourceid="x"', t)
    t = re.sub(r'\bid="(De4kFCzQwobACrpg|DJ2TIJTBdXTupf07)"', 'id="project"', t)
    t = re.sub(r'(assistant-agent-thread|agent-n8n-chat-thread)-[0-9a-f-]{36}', r'\1', t)
    t = re.sub(r'/(projects|workflow|folders|agents)/[A-Za-z0-9]{12,20}', r'/\1/x', t)
    return t


# ---------- element extraction by matching tags ----------
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
TAG = re.compile(r'<(/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*?)(/?)>')


def element_at(t, start):
    """Return (start, end) of the element whose open tag begins at `start`."""
    depth = 0
    for m in TAG.finditer(t, start):
        close, name, _, selfclose = m.groups()
        name = name.lower()
        if close:
            depth -= 1
        elif not selfclose and name not in VOID:
            depth += 1
        if depth == 0:
            return start, m.end()
    raise ValueError('unclosed element')


def find_open(t, needle, frm=0):
    i = t.find(needle, frm)
    if i < 0:
        return -1
    return t.rfind('<', 0, i)


def inner(t, open_start):
    s, e = element_at(t, open_start)
    gt = t.find('>', s) + 1
    close = t.rfind('</', s, e)
    return t[gt:close]


def page_main(t):
    """The inner <main id="content"> (the page area right of the sidebar)."""
    ms = [m.start() for m in re.finditer(r'<main id="content"', t)]
    return ms[1]


pages = {}
for f in sorted(os.listdir(RAW)):
    if f.endswith('.html'):
        n = f[:-5]
        pages[n] = sanitize(n, open(os.path.join(RAW, f)).read())

# page fragments: everything inside the page area
for n, t in pages.items():
    open(os.path.join(OUT, n + '.html'), 'w').write(inner(t, page_main(t)))

# create menu (teleported dropdown with the action-* items)
t = pages['t_createmenu']
i = t.find('data-test-id="action-credential"')
o = t.rfind('role="menu"', 0, i)
o = t.rfind('<', 0, o)
s, e = element_at(t, o)
open(os.path.join(OUT, 'menu.html'), 'w').write(t[s:e])

# shell: personal workflows page with the page area emptied, overlays removed
t = pages['p_workflows']
o = page_main(t)
s, e = element_at(t, o)
gt = t.find('>', s) + 1
close = t.rfind('</', s, e)
shell = t[:gt] + '<div id="ia-view"></div>' + t[close:]
for tid in ['banner-stack', 'ask-assistant-sidebar', 'nps-survey-modal', 'version-updates-panel']:
    j = shell.find('data-test-id="%s"' % tid)
    if j >= 0:
        a = shell.rfind('<', 0, j)
        a2, b2 = element_at(shell, a)
        shell = shell[:a2] + shell[b2:]
# every page's stylesheets, so composed views (agent cards, data tables, settings) are styled
have = set(re.findall(r'<link[^>]*rel="stylesheet"[^>]*>', shell[:shell.find('</head>')]))
extra = []
for t in pages.values():
    for l in re.findall(r'<link[^>]*rel="stylesheet"[^>]*>', t[:t.find('</head>')]):
        if l not in have:
            have.add(l)
            extra.append(l)
shell = shell.replace('</head>', ''.join(extra) + '</head>', 1)
V = str(int(__import__('time').time()))  # cache-bust our own files on every build
shell = shell.replace('</body>', '<link rel="stylesheet" href="ia.css?v=' + V + '"><script>window.onerror=function(m,s,l){(window.__err=window.__err||[]).push(m+" @"+l)}</script><script src="icons.js?v=' + V + '"></script><script src="app.js?v=' + V + '"></script></body>')
shell = re.sub(r'<title>[^<]*</title>', '<title>IA proposal: Projects</title>', shell)
# standards mode, like the live app (quirks mode stops tables inheriting font size)
open(os.path.join(HERE, 'index.html'), 'w').write('<!doctype html>\n' + shell)

for k in sorted(os.listdir(OUT)):
    print(k, os.path.getsize(os.path.join(OUT, k)))
