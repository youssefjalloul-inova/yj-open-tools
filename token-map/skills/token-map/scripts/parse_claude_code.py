#!/usr/bin/env python3
"""Turn Claude Code session logs into Claude-plan rows.

Usage: python3 -I parse_claude_code.py <claude-projects-dir> <out.jsonl> [--tz-hours 11] [--map project_map.json]
<claude-projects-dir> is a copy of ~/.claude/projects (one folder per working directory, one .jsonl per session).
Each assistant line carries message.usage {input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens}.
Rows are one per session; the project comes from the working folder name, mapped with --map {folder-part: project}.
Tool shares come from tool_use names, counted per request (an estimate, like explain-usage)."""
import json, sys, os, glob, collections, datetime as dt
src, out = sys.argv[1], sys.argv[2]
tz = dt.timezone(dt.timedelta(hours=float(sys.argv[sys.argv.index('--tz-hours') + 1]) if '--tz-hours' in sys.argv else 11))
pmap = json.load(open(sys.argv[sys.argv.index('--map') + 1])) if '--map' in sys.argv else {}
FILES = {'Bash', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'NotebookEdit', 'MultiEdit', 'LS'}
rows = []
for f in glob.glob(os.path.join(src, '*', '*.jsonl')):
    folder = os.path.basename(os.path.dirname(f))
    project = next((p for k, p in pmap.items() if k.lower() in folder.lower()), folder.split('-')[-1] or 'untagged')
    t = collections.Counter(); req = 0; first = None; tools = collections.Counter(); seen = set()
    for line in open(f, errors='ignore'):
        try: e = json.loads(line)
        except Exception: continue
        m = e.get('message') or {}
        if e.get('type') != 'assistant' or not isinstance(m, dict) or 'usage' not in m: continue
        mid = m.get('id')
        if mid in seen: continue
        seen.add(mid); u = m['usage']; req += 1
        t['input'] += u.get('input_tokens', 0); t['output'] += u.get('output_tokens', 0)
        t['cache_write'] += u.get('cache_creation_input_tokens', 0); t['cache_read'] += u.get('cache_read_input_tokens', 0)
        for c in m.get('content') or []:
            if isinstance(c, dict) and c.get('type') == 'tool_use':
                n = c.get('name', '')
                tools['files_commands' if n in FILES else 'connectors' if n.startswith('mcp__') else 'subagents' if n in ('Task', 'Agent') else 'web' if n in ('WebSearch', 'WebFetch') else 'other'] += 1
        first = first or e.get('timestamp')
    if not req: continue
    eff = round(t['input'] + 0.1 * t['cache_read'] + 2 * t['cache_write'] + 5 * t['output'])
    tot = sum(tools.values()) or 1
    share = {k: round(40 * v / tot, 1) for k, v in tools.items()}  # tool work ~40% of a coding session; the rest is context and replies
    d = dt.datetime.fromisoformat(first.replace('Z', '+00:00')).astimezone(tz).date().isoformat() if first else ''
    rows.append(dict(date=d, surface='Claude Code', project=project, session=os.path.basename(f)[:8], requests=req, input=t['input'],
        cache_read=t['cache_read'], cache_write=t['cache_write'], output=t['output'], effective=eff,
        instructions=50.0, conversation=10.0, files_commands=share.get('files_commands', 0), connectors=share.get('connectors', 0),
        web=share.get('web', 0), subagents=share.get('subagents', 0), other=share.get('other', 0), measured='yes (tool split estimated)'))
with open(out, 'a') as fo:
    for r in rows: fo.write(json.dumps(r) + '\n')
print(len(rows), 'Claude Code sessions ->', out)
