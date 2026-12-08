#!/usr/bin/env python3
"""Add one measured Claude-plan session (Claude app or Cowork chat) to the plan log and write plan_sessions.json.

Usage: python3 -I add_plan_session.py <plan_sessions.jsonl> <out.json> '<json>'
<json> = {"date", "surface" ("Claude app" | "Cowork"), "project", "session",
          "usage": <the measured usage JSON from the explain-usage skill: requests, tokens{input,cacheWrite,cacheRead,output}, groups[]>}
Groups become parts: instructions; connectors (other mcp__ groups); files_commands (Bash, Read, Write, Edit, mcp__container...);
conversation (person, claude, summary); web (WebSearch, WebFetch); subagents (Agent); other.
Effective tokens = input + 0.1 x cache reads + 2 x cache writes + 5 x output."""
import json, sys, datetime as dt
log, out, raw = sys.argv[1], sys.argv[2], sys.argv[3]
a = json.loads(raw); u = a['usage']; t = u.get('tokens', {})
FILES = {'Bash', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'NotebookEdit', 'mcp__container'}
parts = dict(instructions=0.0, connectors=0.0, files_commands=0.0, conversation=0.0, web=0.0, subagents=0.0, other=0.0)
for g in u.get('groups', []):
    n, pc = g['group'], float(g.get('percent') or 0)
    k = ('instructions' if n == 'instructions' else 'conversation' if n in ('person', 'claude', 'summary') else
         'web' if n in ('WebSearch', 'WebFetch') else 'subagents' if n == 'Agent' else
         'files_commands' if n in FILES else 'connectors' if n.startswith('mcp__') else 'other')
    parts[k] += pc
row = dict(date=a.get('date') or dt.date.today().isoformat(), surface=a.get('surface', 'Claude app'), project=a.get('project', 'untagged'),
           session=a.get('session', 'chat'), requests=int(u.get('requests', 0)), input=int(t.get('input', 0)), cache_read=int(t.get('cacheRead', 0)),
           cache_write=int(t.get('cacheWrite', 0)), output=int(t.get('output', 0)), **{k: round(v, 1) for k, v in parts.items()}, measured='yes')
row['effective'] = round(row['input'] + 0.1 * row['cache_read'] + 2 * row['cache_write'] + 5 * row['output'])
with open(log, 'a') as f: f.write(json.dumps(row) + '\n')
rows = list({(r['surface'], r['session'], r['date']): r for r in (json.loads(l) for l in open(log) if l.strip())}.values())  # latest wins
meta = [{'label': 'add_plan_session.py', 'value': open(__file__).read(), 'type': 'code', 'lang': 'python'},
        {'label': 'Effective tokens', 'value': 'input + 0.1 x cache reads + 2 x cache writes + 5 x output'}]
json.dump({'rows': rows, 'meta': meta}, open(out, 'w'))
print(len(rows), 'sessions ->', out)
