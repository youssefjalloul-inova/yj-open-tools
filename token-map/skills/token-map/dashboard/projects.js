const T = window.TM;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const mark = (e, source, field, where) => { e.dataset.source = source; e.dataset.field = field; if (where) e.dataset.where = where; return e; };
const enc = (v) => String(v).replace(/[%&=]/g, encodeURIComponent);

// Alert and headline
dash.draw('alert', (box) => {
  const d = dash.data('by_project');
  box.replaceChildren();
  if (dash.params().source === 'plan') { box.appendChild(el('p', null, 'Showing Claude-plan usage: your chats in the Claude app and Cowork, and Claude Code sessions. Cloud builders on the plan do not report their tokens.')); return; }
  if (d.status !== 'ok' || !d.data.length) return;
  const tot = d3.sum(d.data, (r) => r.tokens), top = d.data[0];
  const p = el('p');
  p.append(`${top.project} used `, mark(el('b', null, T.fmt(top.tokens)), 'by_project', 'tokens', 'project=' + enc(top.project)),
    ` of your ${T.fmt(tot)} API tokens (${T.pct(top.tokens / tot)}). Tap any project or slice to look at it alone.`);
  box.appendChild(p);
});
dash.draw('hero-title', (h) => {
  const d = dash.data('by_project'), p = dash.params();
  if (p.source === 'plan') { h.textContent = 'Where your Claude plan goes'; return; }
  if (d.status !== 'ok' || !d.data.length) { h.textContent = '—'; return; }
  h.textContent = p.project ? `${p.project}: where its tokens go` : `${d.data[0].project} is where your API goes`;
});

// Project cards
dash.draw('pcards', (box) => {
  const d = dash.data('projects'), sel = dash.params().project;
  box.replaceChildren();
  if (d.status !== 'ok') return T.msg(box, d);
  const t = dash.data('proj_totals');
  if (t.status === 'ok' && t.data[0]) {
    const a = t.data[0];
    const all = el('div', 'tm-pcard tm-pcard-all' + (!sel ? ' is-sel' : ''));
    all.setAttribute('role', 'button'); all.tabIndex = 0; all.style.setProperty('--pc', 'var(--color-fg)');
    const head = el('div', 'tm-pc-head');
    head.append(el('i', 'tm-pc-dot'), el('h3', null, 'All projects'), el('span', 'tm-pill', sel ? 'tap to see all' : 'showing all'));
    const stats = el('div', 'tm-pc-stats');
    const stat = (num, label, field) => { const s = el('div'); const b = mark(el('b', null, num), 'proj_totals', field, null); b.dataset.row = '0'; s.append(b, el('small', null, label)); return s; };
    stats.append(stat(String(a.projects), 'projects', 'projects'), stat(`${a.builders_on}`, `builders on (of ${a.builders_total})`, 'builders_on'),
      stat(String(a.agents), 'agents', 'agents'), stat(String(a.merged_prs), 'PRs merged', 'merged_prs'),
      stat(T.fmt(a.api_tokens), 'API tokens', 'api_tokens'), stat(T.fmt(a.code_lines), 'code lines', 'code_lines'));
    const meter = el('div', 'tm-meter'); const fill = el('span'); fill.style.width = (a.pieces_total ? 100 * a.pieces_done / a.pieces_total : 0) + '%'; meter.appendChild(fill);
    const cap = el('small', 'tm-pc-cap'); const dn = mark(el('span', null, String(a.pieces_done)), 'proj_totals', 'pieces_done', null); dn.dataset.row = '0';
    cap.append(dn, ` of ${a.pieces_total} pieces done across all projects`);
    all.append(head, stats, meter, cap);
    const go = () => dash.setParams({ project: null });
    all.addEventListener('click', go);
    all.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
    box.appendChild(all);
  }
  d.data.forEach((r, i) => {
    const total = +r.pieces_total || 0, done = +r.pieces_done || 0;
    const card = el('div', 'tm-pcard' + (sel === r.project ? ' is-sel' : '') + (sel && sel !== r.project ? ' is-dim' : ''));
    card.setAttribute('role', 'button'); card.tabIndex = 0; card.style.setProperty('--pc', T.projColor(r.project));
    const head = el('div', 'tm-pc-head');
    head.append(el('i', 'tm-pc-dot'), el('h3', null, r.project), el('span', 'tm-pill tm-st-' + String(r.status).replace(/\W/g, ''), r.status));
    const what = el('p', 'tm-pc-what', r.what);
    const stats = el('div', 'tm-pc-stats');
    const stat = (num, label, field) => { const s = el('div'); const b = mark(el('b', null, num), 'projects', field, 'project=' + enc(r.project)); s.append(b, el('small', null, label)); return s; };
    if (r.project === 'Chats and other') {
      stats.append(stat(T.fmt(r.api_tokens), 'API tokens', 'api_tokens'));
    } else {
      stats.append(stat(`${r.builders_on}`, `builders on (of ${r.builders_total})`, 'builders_on'), stat(String(r.agents), 'agents', 'agents'),
        stat(String(r.merged_prs), 'PRs merged', 'merged_prs'), stat(T.fmt(r.api_tokens), 'API tokens', 'api_tokens'));
    }
    card.append(head, what, stats);
    if (total) {
      const meter = el('div', 'tm-meter'); const fill = el('span'); fill.style.width = (100 * done / total) + '%'; meter.appendChild(fill);
      const cap = el('small', 'tm-pc-cap'); cap.append(mark(el('span', null, String(done)), 'projects', 'pieces_done', 'project=' + enc(r.project)), ` of ${total} pieces done`);
      card.append(meter, cap);
    }
    card.addEventListener('click', () => T.toggle('project', r.project));
    card.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); T.toggle('project', r.project); } });
    box.appendChild(card);
  });
});

// Project structure diagram + detail
dash.draw('pdetail', (box) => {
  const pd = dash.data('projects'), bd = dash.data('proj_builders'), ab = dash.data('api_by_builder'), sel = dash.params().project;
  box.replaceChildren();
  if (pd.status !== 'ok' || bd.status !== 'ok') return T.msg(box, pd.status !== 'ok' ? pd : bd);
  const list = sel ? pd.data.filter((r) => r.project === sel) : pd.data.filter((r) => r.project !== 'Chats and other');
  const w = Math.max(box.clientWidth, 300);
  list.forEach((r) => {
    const sec = el('section', 'tm-struct'); sec.style.setProperty('--pc', T.projColor(r.project));
    const h = el('h3'); h.append(el('i', 'tm-pc-dot'), r.project, el('small', null, `  ${r.repo || ''}`)); sec.appendChild(h);
    const bs = bd.data.filter((b) => b.project === r.project);
    const agents = String(r.agent_names || '').split(', ').filter((a) => a && a !== 'none in repo');
    const parts = String(r.structure || '').split(' · ').filter(Boolean).map((s) => { const [k, v] = s.split(': '); return { k, v: (v || '').split(', ') }; });
    const people = String(r.people || '').split(', ').filter(Boolean);
    const cols = [
      { title: 'People', items: people.map((n) => ({ t: n, c: 'var(--color-fg)', on: true })) },
      { title: `Builders (${bs.filter((b) => b.status === 'on').length} on)`, items: bs.length ? bs.map((b) => ({ t: b.builder.replace(new RegExp('^' + r.project + ' '), ''), c: b.kind === 'API key' ? '#E8743B' : '#4A90C2', on: b.status === 'on', tip: `${b.builder} · ${b.kind} · ${b.lane} · ${b.status} · ${b.schedule}` })) : [{ t: 'Human team, no builders', c: '#8A96A3', on: true }] },
      { title: `Agents (${agents.length})`, items: agents.length ? agents.map((a) => ({ t: a, c: '#2A9D8F', on: true })) : [{ t: 'none in repo', c: '#8A96A3', on: false }] },
      { title: 'Code', items: parts.flatMap((p) => p.v.map((v) => ({ t: `${p.k.replace(/s$/, '')}/${v}`, c: '#8E7CC3', on: true }))).slice(0, 14) }
    ];
    const rowH = 26, top = 38, n = d3.max(cols, (c) => c.items.length) || 1, hh = top + n * rowH + 8;
    const cw = (w - 16) / cols.length;
    const svg = d3.select(sec).append('svg').attr('viewBox', `0 0 ${w} ${hh + 60}`).attr('height', hh + 60).attr('role', 'img')
      .attr('aria-label', `Structure of ${r.project}: people, builders, agents and code parts`);
    const hub = svg.append('g');
    hub.append('rect').attr('x', w / 2 - 90).attr('y', hh + 14).attr('width', 180).attr('height', 40).attr('rx', 20).style('fill', T.projColor(r.project));
    hub.append('text').attr('x', w / 2).attr('y', hh + 39).attr('text-anchor', 'middle').style('fill', '#fff').style('font-weight', 700).text(r.project);
    const tip = T.tip(sec);
    cols.forEach((c, ci) => {
      const x = 8 + ci * cw;
      svg.append('text').attr('class', 'tm-strong').attr('x', x + 4).attr('y', 18).text(c.title);
      svg.append('path').attr('d', `M${x + cw / 2},${top + c.items.length * rowH} C${x + cw / 2},${hh + 6} ${w / 2},${hh} ${w / 2},${hh + 14}`)
        .style('fill', 'none').style('stroke', T.projColor(r.project)).style('stroke-width', 2).style('opacity', 0.5);
      c.items.forEach((it, i) => {
        const g = svg.append('g').attr('transform', `translate(${x},${top + i * rowH})`);
        g.append('rect').attr('width', cw - 8).attr('height', rowH - 5).attr('rx', 8).style('fill', it.c).style('opacity', it.on ? 0.16 : 0.06)
          .style('stroke', it.c).style('stroke-opacity', it.on ? 0.6 : 0.25);
        g.append('circle').attr('cx', 10).attr('cy', (rowH - 5) / 2).attr('r', 4).style('fill', it.on ? it.c : 'none').style('stroke', it.c);
        const t = g.append('text').attr('x', 20).attr('y', (rowH - 5) / 2).attr('dy', '0.35em').style('opacity', it.on ? 1 : 0.6).text(it.t);
        let s = it.t; while (t.node().getComputedTextLength() > cw - 34 && s.length > 4) { s = s.slice(0, -2); t.text(s + '…'); }
        if (it.tip) g.on('pointermove', (ev) => tip.show(ev, it.tip.split(' · '))).on('pointerleave', () => tip.hide());
      });
    });
    const facts = el('div', 'tm-facts');
    const fact = (label, value, field) => { const f = el('div'); f.append(el('small', null, label), field ? mark(el('b', null, value), 'projects', field, 'project=' + enc(r.project)) : el('b', null, value)); return f; };
    facts.append(fact('Pieces done', `${r.pieces_done}`, 'pieces_done'), fact('Left for builders', `${r.pieces_todo}`, 'pieces_todo'),
      fact('Waiting on you', `${r.pieces_you}`, 'pieces_you'), fact('Decisions (ADRs)', `${r.adrs}`, 'adrs'), fact('Code lines', T.fmt(r.code_lines), 'code_lines'),
      fact('API tokens', T.fmt(r.api_tokens), 'api_tokens'));
    sec.appendChild(facts);
    if (r.lanes && r.lanes !== '—') { const l = el('p', 'tm-lanes'); l.append(el('b', null, 'Lanes: '), r.lanes); sec.appendChild(l); }
    const apiB = ab.status === 'ok' ? ab.data.filter((b) => b.project === r.project) : [];
    if (apiB.length) {
      const l = el('p', 'tm-lanes'); l.append(el('b', null, 'API spend by builder: '));
      apiB.forEach((b, i) => { l.append(`${i ? ' · ' : ''}${b.builder} `, mark(el('b', null, T.fmt(b.tokens)), 'api_by_builder', 'tokens', 'builder=' + enc(b.builder))); });
      sec.appendChild(l);
    }
    box.appendChild(sec);
  });
});

// Stacked API bars by day and project
dash.draw('stack-days', (box) => {
  const d = dash.data('day_project'); if (d.status !== 'ok' || !d.data.length) return T.msg(box, d);
  box.replaceChildren();
  const days = [...new Set(d.data.map((r) => r.date))].sort(), projs = [...new Set(d.data.map((r) => r.project))];
  const table = days.map((date) => Object.assign({ date }, ...projs.map((p) => ({ [p]: d3.sum(d.data.filter((r) => r.date === date && r.project === p), (r) => r.tokens) }))));
  const w = Math.max(box.clientWidth, 280), h = 240, mg = { t: 28, r: 8, b: 26, l: 48 };
  const x = d3.scaleBand().domain(days).range([mg.l, w - mg.r]).padding(0.25);
  const stack = d3.stack().keys(projs)(table);
  const y = d3.scaleLinear().domain([0, d3.max(stack, (s) => d3.max(s, (v) => v[1])) || 1]).nice().range([h - mg.b, mg.t]);
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('height', h).attr('role', 'img').attr('aria-label', 'API tokens per day, stacked by project');
  svg.append('g').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(T.fmt).tickSize(-(w - mg.l - mg.r)))
    .call((g) => { g.select('.domain').remove(); g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); });
  svg.append('g').attr('transform', `translate(0,${h - mg.b})`).call(d3.axisBottom(x).tickFormat((s) => s.slice(8) + '/' + s.slice(5, 7)))
    .call((g) => { g.select('.domain').style('stroke', 'var(--cds-chart-axis)'); g.selectAll('line').remove(); });
  const tip = T.tip(box);
  stack.forEach((s) => svg.append('g').selectAll('rect').data(s).join('rect').attr('class', 'tm-click')
    .attr('x', (v) => x(v.data.date)).attr('width', x.bandwidth()).attr('y', (v) => y(v[1])).attr('height', (v) => Math.max(0, y(v[0]) - y(v[1]))).attr('rx', 2)
    .style('fill', T.projColor(s.key))
    .on('pointermove', (ev, v) => tip.show(ev, [`${v.data.date} · ${s.key}`, `${T.fmt(v[1] - v[0])} tokens`]))
    .on('pointerleave', () => tip.hide()).on('click', () => T.toggle('project', s.key)));
  const lg = svg.append('g').attr('transform', `translate(${mg.l},10)`); let lx = 0;
  projs.forEach((p) => { lg.append('rect').attr('x', lx).attr('y', -8).attr('width', 10).attr('height', 10).attr('rx', 2).style('fill', T.projColor(p)); const t = lg.append('text').attr('x', lx + 14).attr('y', 1).text(p); lx += t.node().getComputedTextLength() + 28; });
});

// Builder bars
dash.draw('builder-bars', (box) => {
  const d = dash.data('api_by_builder'); if (d.status !== 'ok' || !d.data.length) return T.msg(box, d);
  box.replaceChildren();
  const max = d.data[0].tokens || 1;
  d.data.forEach((r) => {
    const row = el('div', 'tm-brow'); row.style.setProperty('--pc', T.projColor(r.project));
    const lab = el('div', 'tm-brow-l'); lab.append(el('b', null, r.builder), el('small', null, `${r.project} · ${r.calls} calls`));
    const bar = el('div', 'tm-brow-bar'); const f = el('span'); f.style.width = (100 * r.tokens / max) + '%'; bar.appendChild(f);
    const wf = el('span', 'tm-brow-w'); wf.style.width = (100 * r.waste / max) + '%'; bar.appendChild(wf);
    const num = mark(el('b', 'tm-brow-n', T.fmt(r.tokens)), 'api_by_builder', 'tokens', 'builder=' + enc(r.builder));
    row.append(lab, bar, num); box.appendChild(row);
  });
});

// Costliest pieces table
dash.draw('piece-rows', (tb) => {
  const d = dash.data('top_pieces'); tb.replaceChildren();
  if (d.status !== 'ok') return;
  d.data.forEach((r) => {
    const tr = el('tr'); tr.dataset.key = enc(r.piece);
    const pc = el('td'); const dot = el('i', 'tm-pc-dot'); dot.style.setProperty('--pc', T.projColor(r.project)); pc.append(dot, ' ', r.piece);
    tr.append(pc, el('td', null, r.project), el('td', null, r.builder), el('td', 'num', String(r.runs)), el('td', 'num', String(r.calls)), el('td', 'num', r.tokens.toLocaleString('en-AU')));
    tb.appendChild(tr);
  });
});

// Fix status table
dash.draw('fix-status', (tb) => {
  const d = dash.data('fixes'); tb.replaceChildren();
  if (d.status !== 'ok') return;
  const C = { 'live': '#1F9D6B', 'built, not live': '#E9B44C', 'advice only': '#8A96A3' };
  d.data.forEach((r) => {
    const tr = el('tr'); tr.dataset.key = String(r.n);
    const st = el('td'); const pill = el('span', 'tm-pill', r.status); pill.style.background = C[r.status] || '#8A96A3'; pill.style.color = '#fff'; st.appendChild(pill);
    tr.append(el('td', null, String(r.n)), el('td', null, r.fix), st, el('td', null, r.where), el('td', null, r.tests), el('td', null, r.next));
    tb.appendChild(tr);
  });
});
