#!/usr/bin/env python3
"""Turn API Looper's usage.jsonl into token-map rows with waste flags.

Usage: python3 -I build_token_map.py <usage.jsonl> <out.json> [--tz-hours 11]
Each output row is one API call. Flags:
  ping      - tiny health-check call (input <= 20 and output <= 10)
  capped    - output hit a round max_tokens limit, so the answer was likely cut off
  resent    - call sent soon after a bigger one and re-sent its history
  duplicate - same model and same input size as the call just before, within 2 minutes
waste_tokens is an estimate of tokens that did no new work.
"""
import json, sys, datetime as dt

CAPS = {1024, 2048, 4000, 4096, 8000, 8192, 16000, 16384, 32000, 32768, 64000}

def main():
    src, out = sys.argv[1], sys.argv[2]
    tzh = 11.0
    if '--tz-hours' in sys.argv:
        tzh = float(sys.argv[sys.argv.index('--tz-hours') + 1])
    tz = dt.timezone(dt.timedelta(hours=tzh))
    calls = []
    with open(src) as f:
        for line in f:
            line = line.strip()
            if line:
                calls.append(json.loads(line))
    calls.sort(key=lambda r: r['ts'])
    rows = []
    prev = None
    for i, c in enumerate(calls):
        inp, outp = int(c.get('input') or 0), int(c.get('output') or 0)
        flags, waste = [], 0
        if inp <= 20 and outp <= 10:
            flags.append('ping'); waste += inp + outp
        if outp in CAPS:
            flags.append('capped')
        if prev:
            gap = c['ts'] - prev['ts']
            pin, pout = int(prev.get('input') or 0), int(prev.get('output') or 0)
            if gap < 120000 and inp == pin and c.get('model') == prev.get('model') and inp > 20:
                flags.append('duplicate'); waste += inp + outp
            elif gap < 300000 and pin > 5000 and inp >= pin + 0.8 * pout:
                flags.append('resent'); waste += pin
        d = dt.datetime.fromtimestamp(c['ts'] / 1000, tz)
        rows.append({
            'call': i + 1,
            'date': d.strftime('%Y-%m-%d'),
            'time': d.strftime('%H:%M'),
            'source': 'API Looper',
            'provider': c.get('provider') or 'unknown',
            'model': c.get('model') or 'unknown',
            'tier': c.get('tier') or 'not set',
            'project': c.get('project') or 'untagged',
            'input': inp,
            'output': outp,
            'total': inp + outp,
            'seconds': round((c.get('ms') or 0) / 1000, 1),
            'flags': ' '.join(flags) or 'clean',
            'waste_tokens': min(waste, inp + outp),
        })
        prev = c
    code = open(__file__).read()
    meta = [
        {'label': 'build_token_map.py', 'value': code, 'type': 'code', 'lang': 'python'},
        {'label': 'Input', 'value': 'usage.jsonl from ~/.api-looper'},
        {'label': 'Calls', 'value': str(len(rows))},
        {'label': 'Built', 'value': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds')},
    ]
    with open(out, 'w') as f:
        json.dump({'rows': rows, 'meta': meta}, f)
    print(len(rows), 'rows ->', out)

if __name__ == '__main__':
    main()
