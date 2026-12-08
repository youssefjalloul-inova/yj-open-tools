const T = window.TM;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const mark = (e, source, field, where) => { e.dataset.source = source; e.dataset.field = field; if (where) e.dataset.where = where; return e; };
const enc = (v) => String(v).replace(/[%&=]/g, encodeURIComponent);
const PART = { instructions: 'Claude\'s instructions', connectors: 'Connectors', files_commands: 'Files and commands', conversation: 'The conversation', web: 'Web research', subagents: 'Subagents', other: 'Everything else' };
const PART_C = { instructions: '#4A90C2', connectors: '#8E7CC3', files_commands: '#2A9D8F', conversation: '#E9B44C', web: '#5BAA6A', subagents: '#E8743B', other: '#8A96A3' };
const SURF_C = { 'Claude app': '#E8743B', 'Cowork': '#8E7CC3', 'Claude Code': '#2A9D8F' };

dash.calc('plan_rows', {
  title: 'Claude plan sessions in view', description: 'Measured Claude-plan sessions after the date and project filters.', inputs: ['plan_sessions'],
  fn: (rows) => {
    const p = dash.params();
    return rows.map((r) => ({ ...r, requests: +r.requests || 0, input: +r.input || 0, output: +r.output || 0, cache_read: +r.cache_read || 0, cache_write: +r.cache_write || 0, effective: +r.effective || 0 }))
      .filter((r) => (!p.from || r.date >= p.from) && (!p.to || r.date <= p.to) && (!p.project || r.project === p.project) && (!p.surface || r.surface === p.surface) && p.source !== 'api' && !p.provider);
  }
});
dash.calc('plan_totals', {
  title: 'Claude plan totals', description: 'Sums over the Claude-plan sessions in view.', inputs: ['plan_rows'],
  fn: (rows) => {
    const s = (k) => d3.sum(rows, (r) => r[k]);
    return [{ sessions: rows.length, requests: s('requests'), effective: s('effective'), input: s('input'), output: s('output'), cache_read: s('cache_read'), cache_write: s('cache_write'),
      per_session: rows.length ? Math.round(s('effective') / rows.length) : 0 }];
  }
});
dash.calc('plan_parts', {
  title: 'Claude plan by part', description: 'Effective tokens per part of Claude, from each session\'s measured shares.', inputs: ['plan_rows'],
  fn: (rows) => Object.keys(PART).map((k) => ({ part: PART[k], key: k, tokens: Math.round(d3.sum(rows, (r) => r.effective * (+r[k] || 0) / 100)) })).filter((r) => r.tokens > 0).sort((a, b) => b.tokens - a.tokens)
});
dash.calc('plan_kinds', {
  title: 'Claude plan by token kind', description: 'Effective tokens from fresh input, cache reads, cache writes and output.', inputs: ['plan_rows'],
  fn: (rows) => [['Fresh input', 'input', 1], ['Cache reads (re-read context)', 'cache_read', 0.1], ['Cache writes (new context)', 'cache_write', 2], ['Output (replies and code)', 'output', 5]]
    .map(([kind, k, w]) => ({ kind, raw: d3.sum(rows, (r) => r[k]), tokens: Math.round(w * d3.sum(rows, (r) => r[k])) }))
});
dash.calc('plan_by_surface', {
  title: 'Claude plan by surface', description: 'Effective tokens per surface: Claude app, Cowork, Claude Code.', inputs: ['plan_rows'],
  fn: (rows) => d3.rollups(rows, (v) => ({ tokens: d3.sum(v, (r) => r.effective), sessions: v.length }), (r) => r.surface).map(([surface, s]) => ({ surface, ...s })).sort((a, b) => b.tokens - a.tokens)
});
dash.calc('source_compare', {
  title: 'API vs Claude plan by project', description: 'API tokens and Claude-plan effective tokens per project.', inputs: ['filtered', 'plan_rows'],
  fn: (api, plan) => {
    const m = new Map();
    api.forEach((r) => { const o = m.get(r.project) || { project: r.project, api: 0, plan: 0 }; o.api += r.total; m.set(r.project, o); });
    plan.forEach((r) => { const o = m.get(r.project) || { project: r.project, api: 0, plan: 0 }; o.plan += r.effective; m.set(r.project, o); });
    return [...m.values()].sort((a, b) => (b.api + b.plan) - (a.api + a.plan));
  }
});
dash.calc('providers_all', {
  title: 'APIs used', description: 'Every API provider in the log, for the API filter.', inputs: ['api_calls'],
  fn: (calls) => [...new Set(calls.map((r) => r.provider || 'unknown'))].sort().map((provider) => ({ provider }))
});

const ptile = (name, field, f) => dash.draw(name, (e) => {
  const d = dash.data('plan_totals'); if (d.status === 'loading') return;
  e.classList.remove('dash-skeleton'); e.textContent = d.status === 'ok' && d.data[0] ? f(d.data[0][field]) : '—';
});
ptile('pt-eff', 'effective', T.fmt); ptile('pt-sessions', 'sessions', String); ptile('pt-req', 'requests', String); ptile('pt-per', 'per_session', T.fmt);
ptile('pt-read', 'cache_read', T.fmt); ptile('pt-out', 'output', T.fmt);

dash.draw('plan-parts', (box) => {
  const d = dash.data('plan_parts'); if (d.status !== 'ok' || !d.data.length) return T.msg(box, d, 'No Claude-plan sessions in view yet.');
  T.donut(box, d.data, { value: 'tokens', key: (r) => r.part, keyField: 'part', source: 'plan_parts', label: (r) => r.part, color: (r) => PART_C[r.key], aria: 'Claude plan tokens by part', animate: true, centerLabel: 'effective' });
});
dash.draw('plan-kinds', (box) => {
  const d = dash.data('plan_kinds'); if (d.status !== 'ok' || !d3.sum(d.data, (r) => r.tokens)) return T.msg(box, d, 'No Claude-plan sessions in view yet.');
  T.donut(box, d.data, { value: 'tokens', key: (r) => r.kind, keyField: 'kind', source: 'plan_kinds', label: (r) => r.kind, color: (r) => ['#8A96A3', '#4A90C2', '#8E7CC3', '#E8743B'][d.data.indexOf(r)], aria: 'Claude plan tokens by kind', centerLabel: 'effective' });
});
dash.draw('plan-surface', (box) => {
  const d = dash.data('plan_by_surface'); if (d.status !== 'ok' || !d.data.length) return T.msg(box, d, 'No Claude-plan sessions in view yet.');
  T.donut(box, d.data, { value: 'tokens', key: (r) => r.surface, keyField: 'surface', source: 'plan_by_surface', label: (r) => r.surface, color: (r) => SURF_C[r.surface] || '#8A96A3',
    selected: dash.params().surface, onClick: (r) => T.toggle('surface', r.surface), aria: 'Claude plan tokens by surface', centerLabel: 'effective' });
});
dash.draw('plan-rows', (tb) => {
  const d = dash.data('plan_rows'); tb.replaceChildren();
  if (d.status !== 'ok') return;
  [...d.data].sort((a, b) => b.effective - a.effective).forEach((r) => {
    const tr = el('tr'); tr.dataset.key = enc(r.session);
    tr.append(el('td', null, r.date), el('td', null, r.surface), el('td', null, r.project), el('td', null, r.session), el('td', 'num', String(r.requests)),
      el('td', 'num', r.cache_read.toLocaleString('en-AU')), el('td', 'num', r.output.toLocaleString('en-AU')), el('td', 'num', r.effective.toLocaleString('en-AU')));
    tb.appendChild(tr);
  });
});
dash.draw('compare', (box) => {
  const d = dash.data('source_compare'); if (d.status !== 'ok' || !d.data.length) return T.msg(box, d);
  box.replaceChildren();
  const max = d3.max(d.data, (r) => Math.max(r.api, r.plan)) || 1;
  d.data.forEach((r) => {
    const row = el('div', 'tm-cmp'); row.style.setProperty('--pc', T.projColor(r.project));
    const lab = el('b', null, r.project);
    const bars = el('div', 'tm-cmp-bars');
    [['api', 'API keys', '#E8743B'], ['plan', 'Claude plan', '#4A90C2']].forEach(([k, label, c]) => {
      const line = el('div', 'tm-cmp-line'); const bar = el('span'); bar.style.width = (100 * r[k] / max) + '%'; bar.style.background = c;
      const n = mark(el('small', null, `${label} ${T.fmt(r[k])}`), 'source_compare', k, 'project=' + enc(r.project));
      line.append(bar, n); bars.appendChild(line);
    });
    row.append(lab, bars); row.addEventListener('click', () => T.toggle('project', r.project)); box.appendChild(row);
  });
});
