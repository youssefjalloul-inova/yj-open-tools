#!/usr/bin/env python3
"""Build project, builder and API-attribution data for the Token Map.

Usage: python3 -I build_projects.py <workdir>
<workdir> holds: api_calls.json (from build_token_map.py), apilog.json (from parse_builder_api_logs.py),
config.json ({"repos_root": "/home/claude", "projects": {name: {repo, dir, what, people}},
             "attribution": [{"from": "YYYY-MM-DD", "to": "YYYY-MM-DD", "project": ..., "builder": ...}]}),
builders_in.json ([{"project","builder","lane","kind","on","schedule"}], written from list_triggers).
Writes api_calls.json (with project and builder), projects.json, builders.json, api_pieces.json."""
import json, subprocess, glob, re, os, collections, sys
W=sys.argv[1] if len(sys.argv)>1 else '.'
os.chdir(W)
CFG=json.load(open('config.json'))
R=CFG.get('repos_root','/home/claude')
builders=[dict(project=b['project'],builder=b['builder'],lane=b.get('lane',''),kind=b.get('kind','Claude plan'),status='on' if b.get('on') else 'off',schedule=b.get('schedule','')) for b in json.load(open('builders_in.json'))]
P=CFG['projects']
def sh(d,c): return subprocess.run(c,shell=True,cwd=f'{R}/{d}',capture_output=True,text=True).stdout
calls=json.load(open('api_calls.json'))
rows=calls['rows']
def attribute(r):
    for a in CFG.get('attribution', []):
        if a['from'] <= r['date'] <= a['to']: return a['project'], a['builder']
    if r.get('project') and r['project'] != 'untagged': return r['project'], r.get('builder') or 'Tagged call'
    return 'Chats and other','Not logged by a builder'
for r in rows:
    r['project'],r['builder']=attribute(r)
calls['meta']=[m for m in calls['meta'] if m.get('type')!='code']+[
  {'label':'build_projects.py','value':open(__file__).read(),'type':'code','lang':'python'},
  {'label':'How calls get a project','value':'From the project tag API Looper writes on each call, or else by day, from the attribution ranges in config.json (which builder used the API key on which days).'}]
json.dump(calls,open('api_calls.json','w'))
api_by=collections.Counter(); 
for r in rows: api_by[r['project']]+=r['total']
logged=json.load(open('apilog.json'))
log_by=collections.Counter(); 
for o in logged: log_by[o['project']]+=o['tokens']
projects=[]
for name,p in P.items():
    d=p['dir']; st=collections.Counter(); lanes=collections.Counter()
    for f in glob.glob(f'{R}/{d}/docs/backlog/*.md'):
        t=open(f,errors='ignore').read(3000)
        m=re.search(r'^status:\s*(\S+)',t,re.M); 
        if m: st[m.group(1)]+=1
        m=re.search(r'^lane:\s*(\S+)',t,re.M)
        if m: lanes[m.group(1)]+=1
    if os.path.exists(f'{R}/{d}/docs/backlog.md'):
        txt=open(f'{R}/{d}/docs/backlog.md').read()
        for s in re.findall(r'\|\s*(done|todo|blocked|waiting_on_youssef|in_progress)\s*\|',txt): st[s]+=1
    agents=sorted(os.path.splitext(x)[0] for x in os.listdir(f'{R}/{d}/.claude/agents')) if os.path.isdir(f'{R}/{d}/.claude/agents') else []
    parts=[]
    for k in ('apps','services','workers','packages'):
        if os.path.isdir(f'{R}/{d}/{k}'): parts.append(f"{k}: "+', '.join(sorted(os.listdir(f'{R}/{d}/{k}'))))
    adr=len(glob.glob(f'{R}/{d}/docs/adr/*.md'))
    merged=len([s for s in sh(d,'git log --since=2026-11-15 --format=%s').splitlines() if re.search(r'\(#\d+\)$',s)])
    code=int(sh(d,"git ls-files '*.ts' '*.tsx' '*.sql' | xargs -r cat | wc -l").strip() or 0)
    bs=[b for b in builders if b['project']==name]
    done=st['done']; you=st['waiting_on_youssef']; todo=st['todo']+st['in_progress']; blocked=st['blocked']; parked=st['parked']
    projects.append(dict(project=name,repo=p['repo'],what=p['what'],people=p['people'],
      builders_on=sum(b['status']=='on' for b in bs),builders_total=len(bs),
      builders_api=sum(b['kind']=='API key' for b in bs),agents=len(agents),agent_names=', '.join(agents) or 'none in repo',
      adrs=adr,lanes=', '.join(f'{k} {v}' for k,v in lanes.most_common()) or '—',structure=' · '.join(parts) or 'single app (src/, supabase/)',
      pieces_done=done,pieces_todo=todo,pieces_you=you,pieces_blocked=blocked,pieces_parked=parked,
      pieces_total=done+todo+you+blocked,merged_prs=merged,code_lines=code,
      api_tokens=api_by.get(name,0),api_logged=log_by.get(name,0),
      status='building' if any(b['status']=='on' for b in bs) else (p.get('status') or 'paused')))
projects.append(dict(project='Chats and other',repo='',what='API calls no builder logged: your own chats and tests',people='You',builders_on=0,builders_total=0,builders_api=0,agents=0,agent_names='',adrs=0,lanes='',structure='',pieces_done=0,pieces_todo=0,pieces_you=0,pieces_blocked=0,pieces_parked=0,pieces_total=0,merged_prs=0,code_lines=0,api_tokens=api_by.get('Chats and other',0),api_logged=0,status='—'))
meta=[{'label':'build_projects.py','value':open(__file__).read(),'type':'code','lang':'python'},{'label':'Sources','value':'GitHub repos (develop branch, 8 Dec 2026), scheduled tasks list, API Looper usage log, builder progress logs'}]
json.dump({'rows':projects,'meta':meta},open('projects.json','w'))
json.dump({'rows':builders,'meta':meta},open('builders.json','w'))
lg=[dict(o, builder=o['builder'] or 'Builder (not named in the log)') for o in logged if o['tokens']>0]
json.dump({'rows':lg,'meta':meta+[{'label':'Input','value':'Lines starting "API:" in docs/progress-log.md of each repo'}]},open('api_pieces.json','w'))
for p in projects: print(p['project'],p['builders_on'],p['builders_total'],p['agents'],p['pieces_done'],p['pieces_total'],p['merged_prs'],p['code_lines'],p['api_tokens'],p['api_logged'])
