"""Build the agent nodes prototype from snapshots of the live app.

Reads git-ignored raw snapshots in _raw/ (one per screen state, captured from a real
workflow with an AI Agent node and a Message an Agent node), swaps real data for sample
data, and writes:
  states/<state>.html  the page body for each state
  index.html           the canvas, with every stylesheet the states need
Run: python3 build.py
"""
import json
import os
import re
import time

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, '_raw')
OUT = os.path.join(HERE, 'states')
os.makedirs(OUT, exist_ok=True)

# state -> raw snapshot. The Message an Agent node is version 4 (latest) except the two open
# dropdowns, captured on 3.1: its panel is identical apart from the version line in Settings.
STATES = {
    'canvas': 'ia-snap-wf4_canvas.html',
    'agent': 'ia-snap-wf_agent_params.html',
    'agent_settings': 'ia-snap-wf_agent_settings.html',
    'msg': 'ia-snap-wf4_msg_params.html',
    'msg_settings': 'ia-snap-wf4_msg_settings.html',
    'msg_list': 'ia-snap-wf_msg_agentlist.html',
    'msg_mode': 'ia-snap-wf_msg_mode.html',
}

# real text -> sample text lives next to the raw snapshots (git-ignored), since it names real data
GLOBAL = json.load(open(os.path.join(RAW, 'sample_map.json')))
# real project, workflow and agent ids from the captures, also kept out of git
_IDS = os.path.join(RAW, 'real_ids.json')
REAL_IDS = json.load(open(_IDS)) if os.path.exists(_IDS) else []


# values read from the live panels (input.value), keyed by the wrapper's data-test-id
SELECT_VALUES = {
    'rlc-mode-selector': 'From list',
    'parameter-input-onError': 'Stop Workflow',
    'parameter-input-promptType': 'Connected Chat Trigger Node',
}


def sanitize(t):
    t = re.sub(r'<script\b[\s\S]*?</script>', '', t)
    t = re.sub(r'<!--(SHEETS|URL)[^>]*-->\n?', '', t)
    for a, b in GLOBAL.items():
        t = t.replace(a, b)
    t = t.replace('>MP<', '>AK<')
    t = t.replace('"../assets/', '"assets/').replace('"../static/', '"static/')
    t = t.replace('src="/icons/', 'src="icons/')
    t = re.sub(r'href="/[^"]*"', 'href="#"', t)
    t = re.sub(r'<a ([^>]*?)href="https?://[^"]*"', r'<a \1href="#"', t)
    t = re.sub(r'Session: [0-9a-f]{4,}', 'Session: 3f9c2…', t)
    t = re.sub(r'/(projects|workflow|folders|agents)/[A-Za-z0-9]{12,20}', r'/\1/x', t)
    if REAL_IDS:
        t = re.sub(r'\b(' + '|'.join(map(re.escape, REAL_IDS)) + r')\b', 'x', t)
    # select labels are set by script, so the snapshot shows placeholders: write in the live values
    for tid, val in SELECT_VALUES.items():
        for m in list(re.finditer('data-test-id="%s"' % tid, t))[::-1]:
            j = t.find('<input', m.start())
            k = t.find('>', j)
            if j > 0 and 'value=' not in t[j:k]:
                t = t[:j] + '<input value="%s"' % val + t[j + 6:]
    return t


def body_inner(t):
    a = t.find('>', t.find('<body')) + 1
    b = t.rfind('</body>')
    return t[a:b]


sheets = []
for state, fn in STATES.items():
    raw = open(os.path.join(RAW, fn)).read()
    for u in json.loads(re.match(r'<!--SHEETS (\[.*?\]) -->', raw).group(1)):
        local = ('static/' if '/static/' in u else 'assets/') + u.split('/')[-1]
        if local not in sheets:
            sheets.append(local)
    open(os.path.join(OUT, state + '.html'), 'w').write(sanitize(body_inner(raw)))

# index: the canvas page, every stylesheet any state uses, then our layer
canvas = sanitize(open(os.path.join(RAW, STATES['canvas'])).read())
head_end = canvas.find('</head>')
head = canvas[:head_end]
head = re.sub(r'<link[^>]+rel="stylesheet"[^>]*>', '', head)
head = re.sub(r'<title>[^<]*</title>', '<title>Agent nodes</title>', head)
# runtime.css: styles the code editor (CodeMirror) adds at runtime, read from the live page
links = ''.join('<link rel="stylesheet" href="%s">' % h for h in sheets + ['runtime.css'])
V = str(int(time.time()))
tail = ('<script>window.onerror=function(m,s,l){(window.__err=window.__err||[]).push(m+" @"+l)}</script>'
        '<script src="app.js?v=%s"></script>') % V
body = canvas[canvas.find('<body'):]
body = body.replace('</body>', tail + '</body>')
links += '<link rel="stylesheet" href="proto.css?v=%s">' % V
open(os.path.join(HERE, 'index.html'), 'w').write('<!doctype html>\n' + head + links + '</head>' + body)
print('states:', ', '.join(STATES), '| sheets:', len(sheets))
