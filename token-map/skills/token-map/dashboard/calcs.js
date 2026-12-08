const T = window.TM = {};
T.fmt = (n) => { n = +n || 0; const a = Math.abs(n); return a >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(Math.round(n)); };
T.pct = (x) => ((+x || 0) * 100).toFixed(1) + '%';
T.STATUS = ['useful', 'resent', 'capped', 'duplicate', 'ping'];
T.LABEL = { useful: 'Useful work', resent: 'Re-sent history', capped: 'Cut off (at risk)', duplicate: 'Repeat calls', ping: 'Test pings' };
T.COLOR = { useful: '#2A9D8F', resent: '#E8743B', capped: '#E9B44C', duplicate: '#8E7CC3', ping: '#8A96A3' };
T.modelColor = (m) => { m = String(m); return m.includes('opus') ? '#E8743B' : m.includes('sonnet') ? '#4A90C2' : m.includes('haiku') ? '#5BAA6A' : m.includes('fable') ? '#8E7CC3' : '#8A96A3'; };
T.short = (m) => String(m).replace(/^anthropic · /, '').replace(/^claude-/, '');
T.PROJ = { 'Chats and other': '#8A96A3' };
T.projColor = (p) => { if (T.PROJ[p]) return T.PROJ[p]; let h = 0; for (const ch of String(p)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return T.PROJ[p] = ['#E8743B', '#2A9D8F', '#8E7CC3', '#4A90C2', '#E9B44C', '#5BAA6A', '#D64545'][h % 7]; };
T.PALETTE = ['#E8743B', '#2A9D8F', '#4A90C2', '#8E7CC3', '#E9B44C', '#5BAA6A', '#D64545', '#8A96A3'];

dash.calc('filtered', {
  title: 'Calls in view',
  description: 'API calls left after the page filters, with each call\'s tokens split by outcome.',
  inputs: ['api_calls'],
  fn: (calls) => {
    const p = dash.params();
    return calls.map((r) => {
      const input = +r.input || 0, output = +r.output || 0, total = input + output;
      const flags = String(r.flags || 'clean').split(' ');
      let ping = 0, duplicate = 0, resent = 0, capped = 0, useful = 0;
      if (flags.includes('ping')) ping = total;
      else if (flags.includes('duplicate')) duplicate = total;
      else {
        if (flags.includes('resent')) resent = Math.min(+r.waste_tokens || 0, total);
        if (flags.includes('capped')) capped = total - resent; else useful = total - resent;
      }
      const outcome = flags.includes('ping') ? 'ping' : flags.includes('duplicate') ? 'duplicate' : flags.includes('resent') ? 'resent' : flags.includes('capped') ? 'capped' : 'useful';
      const tags = flags.map((f) => (f === 'clean' ? 'useful' : f)).join(' ');
      return { call: +r.call, date: r.date, time: r.time, hour: +String(r.time).slice(0, 2),
        weekday: new Date(r.date + 'T00:00:00Z').getUTCDay(), model: r.model, provider: r.provider, project: r.project || 'untagged', builder: r.builder || 'Not logged by a builder',
        input, output, total, ping, duplicate, resent, capped, useful, outcome, tags };
    }).filter((r) => (!p.model || r.model === p.model) && (!p.from || r.date >= p.from) && (!p.to || r.date <= p.to)
      && (!p.status || r.tags.split(' ').includes(p.status)) && (!p.project || r.project === p.project)
      && (!p.provider || r.provider === p.provider) && p.source !== 'plan');
  }
});

dash.calc('totals', {
  title: 'Totals', description: 'Sums over the calls in view.', inputs: ['filtered'],
  fn: (rows) => {
    const s = (k) => d3.sum(rows, (r) => r[k]);
    const tokens = s('total'), waste = s('resent') + s('duplicate') + s('ping');
    const days = d3.rollups(rows, (v) => d3.sum(v, (r) => r.total), (r) => r.date).sort((a, b) => b[1] - a[1]);
    return [{ tokens, calls: rows.length, days: days.length, input: s('input'), output: s('output'), useful: s('useful'), waste,
      capped: s('capped'), capped_calls: rows.filter((r) => r.tags.split(' ').includes('capped')).length,
      useful_pct: tokens ? s('useful') / tokens : 0, waste_pct: tokens ? waste / tokens : 0,
      avg: rows.length ? Math.round(tokens / rows.length) : 0, peak_day: days.length ? days[0][0] : '—', peak_tokens: days.length ? days[0][1] : 0 }];
  }
});

dash.calc('outcome', {
  title: 'Tokens by outcome', description: 'Each call\'s tokens split into useful work, re-sent history, cut-off answers, repeats and pings.', inputs: ['filtered'],
  fn: (rows) => T.STATUS.map((status) => ({ status, label: T.LABEL[status], tokens: d3.sum(rows, (r) => r[status]),
    calls: rows.filter((r) => r.tags.split(' ').includes(status)).length }))
});

dash.calc('by_model', {
  title: 'Tokens by model', description: 'Tokens and calls per model in view.', inputs: ['filtered'],
  fn: (rows) => d3.rollups(rows, (v) => ({ tokens: d3.sum(v, (r) => r.total), calls: v.length }), (r) => r.model)
    .map(([model, s]) => ({ model, ...s })).sort((a, b) => b.tokens - a.tokens)
});

dash.calc('io', {
  title: 'Input vs output', description: 'Tokens sent to the model and tokens it sent back.', inputs: ['filtered'],
  fn: (rows) => [{ part: 'Sent (input)', tokens: d3.sum(rows, (r) => r.input) }, { part: 'Received (output)', tokens: d3.sum(rows, (r) => r.output) }]
});

dash.calc('by_day', {
  title: 'Tokens by day', description: 'Per Sydney day: input, output, waste and a running total.', inputs: ['filtered'],
  fn: (rows) => {
    let cum = 0, cumWaste = 0;
    return d3.rollups(rows, (v) => ({ input: d3.sum(v, (r) => r.input), output: d3.sum(v, (r) => r.output),
      waste: d3.sum(v, (r) => r.resent + r.duplicate + r.ping), calls: v.length }), (r) => r.date)
      .sort((a, b) => d3.ascending(a[0], b[0]))
      .map(([date, s]) => { cum += s.input + s.output; cumWaste += s.waste; return { date, ...s, total: s.input + s.output, cum, cum_waste: cumWaste }; });
  }
});

dash.calc('heat', {
  title: 'Tokens by weekday and hour', description: 'Tokens and calls per weekday and hour, Sydney time.', inputs: ['filtered'],
  fn: (rows) => d3.rollups(rows, (v) => ({ tokens: d3.sum(v, (r) => r.total), calls: v.length }), (r) => r.weekday, (r) => r.hour)
    .flatMap(([weekday, hs]) => hs.map(([hour, s]) => ({ weekday, hour, ...s })))
});

dash.calc('flow', {
  title: 'Token flow', description: 'API tokens from each project to each outcome.', inputs: ['filtered'],
  fn: (rows) => d3.rollups(rows, (v) => v, (r) => r.project).flatMap(([source, v]) =>
    T.STATUS.map((status) => ({ source, status, tokens: d3.sum(v, (r) => r[status]) })).filter((l) => l.tokens > 0))
});

dash.calc('api_by_builder', {
  title: 'API tokens by builder', description: 'API tokens and calls per builder, by day from builder logs.', inputs: ['filtered'],
  fn: (rows) => d3.rollups(rows, (v) => ({ project: v[0].project, tokens: d3.sum(v, (r) => r.total), calls: v.length,
    waste: d3.sum(v, (r) => r.resent + r.duplicate + r.ping) }), (r) => r.builder)
    .map(([builder, s]) => ({ builder, ...s })).sort((a, b) => b.tokens - a.tokens)
});

dash.calc('day_project', {
  title: 'API tokens by day and project', description: 'Tokens per Sydney day, split by project.', inputs: ['filtered'],
  fn: (rows) => d3.rollups(rows, (v) => d3.sum(v, (r) => r.total), (r) => r.date, (r) => r.project)
    .flatMap(([date, ps]) => ps.map(([project, tokens]) => ({ date, project, tokens }))).sort((a, b) => d3.ascending(a.date, b.date))
});

dash.calc('top_pieces', {
  title: 'Costliest pieces', description: 'Backlog pieces with the most API tokens, as each builder logged them.', inputs: ['api_pieces'],
  fn: (pieces) => {
    const p = dash.params();
    return d3.rollups(pieces.filter((r) => !p.project || r.project === p.project), (v) => ({ project: v[0].project, builder: v[0].builder,
      tokens: d3.sum(v, (r) => +r.tokens || 0), calls: d3.sum(v, (r) => +r.calls || 0), runs: v.length }), (r) => r.piece || 'no id')
      .map(([piece, s]) => ({ piece, ...s })).sort((a, b) => b.tokens - a.tokens).slice(0, 15);
  }
});

dash.calc('proj_builders', {
  title: 'Builders in view', description: 'Scheduled builders, for the chosen project or all.', inputs: ['builders'],
  fn: (bs) => { const p = dash.params(); return bs.filter((b) => !p.project || b.project === p.project); }
});

dash.calc('by_project', {
  title: 'Tokens by project', description: 'Tokens and calls per project tag.', inputs: ['filtered'],
  fn: (rows) => d3.rollups(rows, (v) => ({ tokens: d3.sum(v, (r) => r.total), calls: v.length }), (r) => r.project)
    .map(([project, s]) => ({ project, ...s })).sort((a, b) => b.tokens - a.tokens)
});

dash.calc('top_calls', {
  title: 'Biggest calls', description: 'The 25 calls in view with the most tokens.', inputs: ['filtered'],
  fn: (rows) => [...rows].sort((a, b) => b.total - a.total).slice(0, 25)
    .map((r) => ({ call: r.call, date: r.date, time: r.time, model: r.model, input: r.input, output: r.output, total: r.total, outcome: r.tags }))
});

dash.calc('days_all', {
  title: 'Days logged', description: 'Every day in the API log, for the day filters.', inputs: ['api_calls'],
  fn: (calls) => [...new Set(calls.map((r) => r.date))].sort().map((date) => ({ date }))
});

dash.calc('models_all', {
  title: 'Models used', description: 'Every model in the API log, for the model filter.', inputs: ['api_calls'],
  fn: (calls) => [...new Set(calls.map((r) => r.model))].sort().map((model) => ({ model }))
});

dash.calc('app_parts', {
  title: 'Claude app by part', description: 'Token estimates per part of Claude, summed over logged app sessions.', inputs: ['app_sessions'],
  fn: (sessions) => {
    const names = { system: 'System prompt', tools_mcp: 'Tools + MCP', skills: 'Skills', memory: 'Memory', file_reads: 'File reads', tool_output: 'Tool output', replies: 'Claude replies' };
    if (!sessions.length) return [];
    return Object.keys(names).map((k) => ({ part: names[k], tokens: d3.sum(sessions, (s) => +s[k] || 0) })).filter((r) => r.tokens > 0).sort((a, b) => b.tokens - a.tokens);
  }
});

dash.calc('proj_totals', {
  title: 'All projects', description: 'Sums over every project card.', inputs: ['projects'],
  fn: (ps) => {
    const real = ps.filter((p) => p.project !== 'Chats and other'), s = (k) => d3.sum(real, (p) => +p[k] || 0);
    return [{ projects: real.length, builders_on: s('builders_on'), builders_total: s('builders_total'), agents: s('agents'), merged_prs: s('merged_prs'),
      api_tokens: d3.sum(ps, (p) => +p.api_tokens || 0), pieces_done: s('pieces_done'), pieces_total: s('pieces_total'), code_lines: s('code_lines') }];
  }
});
