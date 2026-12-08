"""Read the "API: N calls, N tokens" lines builders write in docs/progress-log.md.
Usage: python3 -I parse_builder_api_logs.py <workdir>  (reads <workdir>/config.json, writes <workdir>/apilog.json)"""
import re,sys,json,collections,os
W=sys.argv[1] if len(sys.argv)>1 else '.'
CFG=json.load(open(os.path.join(W,'config.json')))
out=[]
for proj,p in CFG['projects'].items():
    path=os.path.join(CFG.get('repos_root','/home/claude'),p['dir'],'docs/progress-log.md')
    if not os.path.exists(path): continue
    txt=open(path).read()
    # split entries by headings or bullet starts
    entries=re.split(r'\n(?=## |- \d{1,2} \w{3} 20\d\d|### )',txt)
    for e in entries:
        m=re.search(r'API:\s*([\d,]+)\s*calls?,\s*(?:about\s*)?([\d,\.]+)\s*(k|K|M|million|thousand)?\s*tokens',e)
        if not m: continue
        calls=int(m.group(1).replace(',',''))
        tok=float(m.group(2).replace(',',''))
        u=m.group(3)
        if u in('k','K','thousand'): tok*=1e3
        if u in('M','million'): tok*=1e6
        d=re.search(r'(\d{1,2} (?:Nov|Dec) 2026)',e) or re.search(r'(2026-\d\d-\d\d)',e)
        who=re.search(r'((?:[A-Z][\w]*\s){0,3}(?:API\s)?[Bb]uilder(?:\s[A-Z0-9]\b)?)',e)
        pid=re.search(r'\b(PR-[0-9A-Za-z-]+)',e)
        out.append(dict(project=proj,date=d.group(1) if d else '',calls=calls,tokens=int(tok),builder=(who.group(1).strip() if who else ''),piece=pid.group(1) if pid else ''))
json.dump(out,open(os.path.join(W,'apilog.json'),'w'),indent=0)
s=collections.defaultdict(lambda:[0,0,0])
for o in out: s[o['project']][0]+=1;s[o['project']][1]+=o['calls'];s[o['project']][2]+=o['tokens']
print(dict(s)); print(sum(o['tokens'] for o in out))
b=collections.Counter(); 
for o in out: b[(o['project'],o['builder'])]+=o['tokens']
for k,v in b.most_common(20): print(k,v)
d=collections.Counter()
for o in out: d[o['date']]+=o['tokens']
print(sorted(d.items()))
