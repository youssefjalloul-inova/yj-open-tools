const T = window.TM;
const reduce = () => !matchMedia('(prefers-reduced-motion: no-preference)').matches;

T.msg = (el, d, empty) => {
  el.replaceChildren();
  const p = document.createElement('p'); p.className = 'tm-msg';
  p.textContent = d.status === 'error' ? 'This part could not load.' : d.status === 'loading' ? '' : empty || 'Nothing in view. Try clearing a filter.';
  el.appendChild(p);
};
T.tip = (el) => {
  const tip = document.createElement('div'); tip.className = 'tm-tip'; tip.hidden = true; el.appendChild(tip);
  return {
    show(ev, lines) {
      tip.replaceChildren();
      lines.forEach((l, i) => { const s = document.createElement(i === 0 ? 'b' : 'div'); s.textContent = l; tip.appendChild(s); });
      tip.hidden = false;
      const [x, y] = d3.pointer(ev, el);
      tip.style.left = Math.max(0, Math.min(x + 12, el.clientWidth - tip.offsetWidth - 4)) + 'px';
      tip.style.top = Math.max(0, y - tip.offsetHeight - 10) + 'px';
    },
    hide() { tip.hidden = true; }
  };
};
T.toggle = (name, value) => { const p = dash.params(); dash.setParams({ [name]: p[name] === value ? null : value }); };

// Donut with a clickable legend
T.donut = (el, rows, o) => {
  el.replaceChildren();
  const total = d3.sum(rows, (r) => r[o.value]);
  const wrap = document.createElement('div'); wrap.className = 'tm-donut'; el.appendChild(wrap);
  const box = document.createElement('div'); box.style.position = 'relative'; wrap.appendChild(box);
  const size = Math.min(200, Math.max(140, (el.clientWidth || 300) * 0.42));
  const r = size / 2, arc = d3.arc().innerRadius(r * 0.62).outerRadius(r - 2).cornerRadius(3).padAngle(0.012);
  const svg = d3.select(box).append('svg').attr('viewBox', `${-r} ${-r} ${size} ${size}`).attr('height', size).attr('role', 'img').attr('aria-label', o.aria);
  const pie = d3.pie().value((d) => d[o.value]).sort(null)(rows.filter((d) => d[o.value] > 0));
  const tip = T.tip(box), sel = o.selected;
  const paths = svg.selectAll('path').data(pie).join('path').attr('class', o.onClick ? 'tm-click' : null)
    .style('fill', (d) => o.color(d.data)).style('opacity', (d) => (sel && o.key(d.data) !== sel ? 0.3 : 1))
    .on('pointermove', (ev, d) => tip.show(ev, [o.label(d.data), `${T.fmt(d.data[o.value])} tokens · ${T.pct(d.data[o.value] / total)}`].concat(d.data.calls != null ? [`${d.data.calls} calls`] : [])))
    .on('pointerleave', () => tip.hide())
    .on('click', (ev, d) => o.onClick && o.onClick(d.data));
  if (o.animate && !reduce()) paths.transition().duration(700).attrTween('d', (d) => { const i = d3.interpolate({ startAngle: d.startAngle, endAngle: d.startAngle }, d); return (t) => arc(i(t)); });
  else paths.attr('d', arc);
  svg.append('text').attr('class', 'tm-strong').attr('text-anchor', 'middle').attr('dy', '-0.1em').style('font-size', '18px').style('font-family', 'var(--font-anthropic-serif)').text(o.center ? o.center(total) : T.fmt(total));
  svg.append('text').attr('text-anchor', 'middle').attr('dy', '1.3em').text(o.centerLabel || 'tokens');
  const ul = document.createElement('ul'); ul.className = 'tm-legend'; wrap.appendChild(ul);
  rows.forEach((d) => {
    const li = document.createElement('li');
    if (sel && o.key(d) !== sel) li.style.opacity = 0.45;
    const i = document.createElement('i'); i.style.background = o.color(d);
    const s = document.createElement('span'); s.textContent = o.label(d);
    const b = document.createElement('b'); b.textContent = T.fmt(d[o.value]);
    if (o.source) { b.dataset.source = o.source; b.dataset.field = o.value; b.dataset.where = `${o.keyField}=${String(o.key(d)).replace(/[%&=]/g, encodeURIComponent)}`; }
    const e = document.createElement('em'); e.textContent = total ? T.pct(d[o.value] / total) : '—';
    li.append(i, s, b, e);
    if (o.onClick) li.addEventListener('click', () => o.onClick(d));
    ul.appendChild(li);
  });
};

// Tiles
const tile = (name, field, f) => dash.draw(name, (el) => {
  const d = dash.data('totals');
  if (d.status === 'loading') return;
  el.classList.remove('dash-skeleton');
  el.textContent = d.status === 'ok' && d.data[0] ? f(d.data[0][field]) : '—';
});
tile('t-tokens', 'tokens', T.fmt); tile('t-calls', 'calls', String); tile('t-days', 'days', String);
tile('t-usefulpct', 'useful_pct', T.pct); tile('t-useful', 'useful', T.fmt);
tile('t-waste', 'waste', T.fmt); tile('t-wastepct', 'waste_pct', T.pct);
tile('t-capped', 'capped', T.fmt); tile('t-cappedn', 'capped_calls', String);
tile('t-avg', 'avg', T.fmt); tile('t-peak', 'peak_day', String);

dash.draw('spark', (el) => {
  const d = dash.data('by_day'); el.replaceChildren();
  if (d.status !== 'ok' || d.data.length < 2) return;
  const w = el.clientWidth || 140, h = 34;
  const x = d3.scalePoint().domain(d.data.map((r) => r.date)).range([2, w - 2]);
  const y = d3.scaleLinear().domain([0, d3.max(d.data, (r) => r.total)]).range([h - 2, 2]);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('height', h).attr('role', 'img').attr('aria-label', 'Daily tokens trend');
  svg.append('path').datum(d.data).attr('d', d3.area().x((r) => x(r.date)).y0(h).y1((r) => y(r.total))).style('fill', '#4A90C2').style('opacity', 0.18);
  svg.append('path').datum(d.data).attr('d', d3.line().x((r) => x(r.date)).y((r) => y(r.total))).style('fill', 'none').style('stroke', '#4A90C2').style('stroke-width', 2);
});

dash.draw('lede', (el) => {
  if (dash.params().source === 'plan') {
    const pt = dash.data('plan_totals'), pp = dash.data('plan_parts');
    if (pt.status !== 'ok' || !pt.data[0] || pp.status !== 'ok') { el.textContent = '—'; return; }
    const s = pt.data[0], top = pp.data[0];
    el.textContent = s.sessions ? `${T.fmt(s.effective)} effective tokens over ${s.sessions} measured Claude-plan session${s.sessions === 1 ? "" : "s"}. ${top ? `${top.part} take the biggest share, at ${T.fmt(top.tokens)}.` : ''}` : 'No measured Claude-plan sessions in view yet.';
    return;
  }
  const t = dash.data('totals'), o = dash.data('outcome');
  if (t.status !== 'ok' || !t.data[0] || o.status !== 'ok') { el.textContent = '—'; return; }
  const s = t.data[0];
  if (!s.calls) { el.textContent = 'No calls match these filters.'; return; }
  const worst = o.data.filter((r) => r.status !== 'useful').sort((a, b) => b.tokens - a.tokens)[0];
  el.textContent = `${T.fmt(s.tokens)} tokens over ${s.calls} calls. ${T.pct(s.useful_pct)} did useful new work. ` +
    (worst && worst.tokens ? `The biggest problem area is ${worst.label.toLowerCase()}, at ${T.fmt(worst.tokens)} tokens.` : "Nothing wasted in view.");
});

// Pies
dash.draw('d-outcome', (el) => {
  const d = dash.data('outcome'); if (d.status !== 'ok' || !d3.sum(d.data, (r) => r.tokens)) return T.msg(el, d);
  T.donut(el, d.data, { value: 'tokens', key: (r) => r.status, keyField: 'status', source: 'outcome', label: (r) => r.label, color: (r) => T.COLOR[r.status],
    selected: dash.params().status, onClick: (r) => T.toggle('status', r.status), aria: 'Tokens by outcome', animate: true,
    center: (tot) => T.pct(d.data[0].tokens / tot), centerLabel: 'useful' });
});
dash.draw('d-model', (el) => {
  const d = dash.data('by_model'); if (d.status !== 'ok' || !d.data.length) return T.msg(el, d);
  T.donut(el, d.data, { value: 'tokens', key: (r) => r.model, keyField: 'model', source: 'by_model', label: (r) => T.short(r.model), color: (r) => T.modelColor(r.model),
    selected: dash.params().model, onClick: (r) => T.toggle('model', r.model), aria: 'Tokens by model', animate: true });
});
dash.draw('d-io', (el) => {
  const d = dash.data('io'); if (d.status !== 'ok' || !d3.sum(d.data, (r) => r.tokens)) return T.msg(el, d);
  T.donut(el, d.data, { value: 'tokens', key: (r) => r.part, keyField: 'part', source: 'io', label: (r) => r.part, color: (r) => (r.part.startsWith('Sent') ? '#4A90C2' : '#E8743B'), aria: 'Input versus output tokens', animate: true });
});
dash.draw('d-project', (el) => {
  const d = dash.data('by_project'); if (d.status !== 'ok' || !d.data.length) return T.msg(el, d);
  T.donut(el, d.data, { value: 'tokens', key: (r) => r.project, keyField: 'project', source: 'by_project', label: (r) => r.project, color: (r) => T.projColor(r.project), selected: dash.params().project, onClick: (r) => T.toggle('project', r.project), aria: 'API tokens by project', animate: true, centerLabel: 'API tokens' });
});
dash.draw('d-parts', (el) => {
  const d = dash.data('app_parts');
  if (d.status !== 'ok' || !d.data.length) return T.msg(el, d, 'No app sessions logged yet. Say "token map" in any Claude chat to add one.');
  T.donut(el, d.data, { value: 'tokens', key: (r) => r.part, keyField: 'part', source: 'app_parts', label: (r) => r.part, color: (r) => T.PALETTE[d.data.indexOf(r) % 8], aria: 'Claude app tokens by part' });
});

// Daily line chart with view switch
dash.draw('line', {
  mount: (el) => {
    const st = { mode: 'io' };
    const seg = document.createElement('div'); seg.className = 'tm-seg';
    const box = document.createElement('div'); box.style.position = 'relative';
    [['io', 'Sent & received'], ['waste', 'Waste'], ['calls', 'Calls']].forEach(([k, label]) => {
      const b = document.createElement('button'); b.className = 'tm-btn'; b.textContent = label; b.dataset.k = k;
      b.addEventListener('click', () => { st.mode = k; dash.draw('line'); }); seg.appendChild(b);
    });
    el.append(seg, box);
    return { st, seg, box };
  },
  update: (el, m) => {
    m.seg.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', b.dataset.k === m.st.mode));
    const d = dash.data('by_day'), box = m.box;
    if (d.status !== 'ok' || !d.data.length) return T.msg(box, d);
    box.replaceChildren();
    const rows = d.data, w = Math.max(box.clientWidth || el.clientWidth, 280), h = 210, mg = { t: 12, r: 12, b: 26, l: 48 };
    const series = m.st.mode === 'io' ? [['input', 'Sent', '#4A90C2'], ['output', 'Received', '#E8743B']]
      : m.st.mode === 'waste' ? [['total', 'All tokens', '#8A96A3'], ['waste', 'Wasted', '#D64545']] : [['calls', 'Calls', '#2A9D8F']];
    const x = d3.scalePoint().domain(rows.map((r) => r.date)).range([mg.l, w - mg.r]).padding(0.3);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => d3.max(series, (s) => r[s[0]])) || 1]).nice().range([h - mg.b, mg.t]);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('height', h).attr('role', 'img').attr('aria-label', 'Daily trend line chart');
    svg.append('g').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(m.st.mode === 'calls' ? d3.format('d') : T.fmt).tickSize(-(w - mg.l - mg.r)))
      .call((g) => { g.select('.domain').remove(); g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); });
    const every = Math.ceil(rows.length / Math.max(1, Math.floor((w - mg.l) / 56)));
    svg.append('g').attr('transform', `translate(0,${h - mg.b})`).call(d3.axisBottom(x).tickValues(rows.map((r) => r.date).filter((_, i) => i % every === 0)).tickFormat((s) => s.slice(8) + '/' + s.slice(5, 7)))
      .call((g) => { g.select('.domain').style('stroke', 'var(--cds-chart-axis)'); g.selectAll('line').remove(); });
    series.forEach(([k, , c]) => {
      svg.append('path').datum(rows).attr('d', d3.area().x((r) => x(r.date)).y0(y(0)).y1((r) => y(r[k]))).style('fill', c).style('opacity', 0.1);
      const p = svg.append('path').datum(rows).attr('d', d3.line().x((r) => x(r.date)).y((r) => y(r[k]))).style('fill', 'none').style('stroke', c).style('stroke-width', 2.5);
      if (!reduce()) { const L = p.node().getTotalLength(); p.attr('stroke-dasharray', `${L} ${L}`).attr('stroke-dashoffset', L).transition().duration(800).attr('stroke-dashoffset', 0); }
      svg.selectAll(null).data(rows).join('circle').attr('cx', (r) => x(r.date)).attr('cy', (r) => y(r[k])).attr('r', 3.5).style('fill', c);
    });
    const lg = svg.append('g').attr('transform', `translate(${mg.l},${mg.t})`);
    series.forEach(([, label, c], i) => { lg.append('rect').attr('x', i * 110).attr('y', -10).attr('width', 10).attr('height', 10).attr('rx', 2).style('fill', c); lg.append('text').attr('x', i * 110 + 14).attr('y', -1).text(label); });
    const tip = T.tip(box), step = x.step();
    const sel = dash.params().from && dash.params().from === dash.params().to ? dash.params().from : null;
    svg.selectAll('rect.hit').data(rows).join('rect').attr('class', 'hit tm-click').attr('x', (r) => x(r.date) - step / 2).attr('width', step).attr('y', mg.t).attr('height', h - mg.t - mg.b)
      .style('fill', (r) => (r.date === sel ? 'var(--color-fg)' : 'transparent')).style('opacity', 0.06)
      .on('pointermove', (ev, r) => tip.show(ev, [r.date, `Sent ${T.fmt(r.input)} · Received ${T.fmt(r.output)}`, `Wasted ${T.fmt(r.waste)} · ${r.calls} calls`]))
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, r) => { const p = dash.params(); const on = p.from === r.date && p.to === r.date; dash.setParams({ from: on ? null : r.date, to: on ? null : r.date }); });
  }
});

// Running total
dash.draw('cum', (el) => {
  const d = dash.data('by_day'); if (d.status !== 'ok' || !d.data.length) return T.msg(el, d);
  el.replaceChildren();
  const rows = d.data, w = Math.max(el.clientWidth, 280), h = 230, mg = { t: 16, r: 16, b: 26, l: 52 };
  const x = d3.scalePoint().domain(rows.map((r) => r.date)).range([mg.l, w - mg.r]);
  const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.cum) || 1]).nice().range([h - mg.b, mg.t]);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('height', h).attr('role', 'img').attr('aria-label', 'Running total of tokens with waste shaded');
  svg.append('g').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(T.fmt).tickSize(-(w - mg.l - mg.r)))
    .call((g) => { g.select('.domain').remove(); g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); });
  const every = Math.ceil(rows.length / Math.max(1, Math.floor((w - mg.l) / 56)));
  svg.append('g').attr('transform', `translate(0,${h - mg.b})`).call(d3.axisBottom(x).tickValues(rows.map((r) => r.date).filter((_, i) => i % every === 0)).tickFormat((s) => s.slice(8) + '/' + s.slice(5, 7)))
    .call((g) => { g.select('.domain').style('stroke', 'var(--cds-chart-axis)'); g.selectAll('line').remove(); });
  svg.append('path').datum(rows).attr('d', d3.area().x((r) => x(r.date)).y0(y(0)).y1((r) => y(r.cum))).style('fill', '#2A9D8F').style('opacity', 0.22);
  svg.append('path').datum(rows).attr('d', d3.area().x((r) => x(r.date)).y0(y(0)).y1((r) => y(r.cum_waste))).style('fill', '#E8743B').style('opacity', 0.55);
  svg.append('path').datum(rows).attr('d', d3.line().x((r) => x(r.date)).y((r) => y(r.cum))).style('fill', 'none').style('stroke', '#2A9D8F').style('stroke-width', 2.5);
  const last = rows[rows.length - 1];
  svg.append('circle').attr('cx', x(last.date)).attr('cy', y(last.cum)).attr('r', 5).style('fill', 'var(--color-panel)').style('stroke', '#2A9D8F').style('stroke-width', 2.5);
  const lg = svg.append('g').attr('transform', `translate(${mg.l + 6},${mg.t})`);
  [['All tokens', '#2A9D8F'], ['Wasted', '#E8743B']].forEach(([l, c], i) => { lg.append('rect').attr('x', i * 100).attr('y', -10).attr('width', 10).attr('height', 10).attr('rx', 2).style('fill', c); lg.append('text').attr('x', i * 100 + 14).attr('y', -1).text(l); });
  const tip = T.tip(el), step = x.step() || w;
  svg.selectAll('rect.hit').data(rows).join('rect').attr('class', 'hit').attr('x', (r) => x(r.date) - step / 2).attr('width', step).attr('y', mg.t).attr('height', h - mg.t - mg.b).style('fill', 'transparent')
    .on('pointermove', (ev, r) => tip.show(ev, [`By ${r.date}`, `${T.fmt(r.cum)} tokens in total`, `${T.fmt(r.cum_waste)} wasted`])).on('pointerleave', () => tip.hide());
});

// Heatmap
dash.draw('heat', (el) => {
  const d = dash.data('heat'); if (d.status !== 'ok' || !d.data.length) return T.msg(el, d);
  el.replaceChildren();
  const days = [1, 2, 3, 4, 5, 6, 0], names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const w = Math.max(el.clientWidth, 280), left = 36, top = 6, cw = (w - left) / 24, ch = Math.max(16, Math.min(26, cw * 1.1)), h = top + ch * 7 + 22;
  const map = new Map(d.data.map((r) => [r.weekday + '-' + r.hour, r]));
  const max = d3.max(d.data, (r) => r.tokens) || 1;
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('height', h).attr('role', 'img').attr('aria-label', 'Tokens by weekday and hour');
  const tip = T.tip(el);
  days.forEach((wd, i) => {
    svg.append('text').attr('x', left - 6).attr('y', top + i * ch + ch / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text(names[i]);
    for (let hr = 0; hr < 24; hr++) {
      const r = map.get(wd + '-' + hr);
      svg.append('rect').attr('x', left + hr * cw + 1).attr('y', top + i * ch + 1).attr('width', cw - 2).attr('height', ch - 2).attr('rx', 3)
        .style('fill', r ? '#E8743B' : 'var(--color-fg)').style('opacity', r ? 0.15 + 0.85 * Math.sqrt(r.tokens / max) : 0.05)
        .on('pointermove', (ev) => tip.show(ev, [`${names[i]} ${String(hr).padStart(2, '0')}:00`, r ? `${T.fmt(r.tokens)} tokens · ${r.calls} calls` : 'No calls']))
        .on('pointerleave', () => tip.hide());
    }
  });
  [0, 6, 12, 18, 23].forEach((hr) => svg.append('text').attr('x', left + hr * cw + cw / 2).attr('y', h - 4).attr('text-anchor', 'middle').text(hr === 0 ? '12am' : hr === 12 ? '12pm' : hr < 12 ? hr + 'am' : (hr - 12) + 'pm'));
});

// Flow diagram (model -> outcome)
dash.draw('flow', (el) => {
  const d = dash.data('flow'); if (d.status !== 'ok' || !d.data.length) return T.msg(el, d);
  el.replaceChildren();
  const links = d.data, total = d3.sum(links, (l) => l.tokens);
  const models = d3.rollups(links, (v) => d3.sum(v, (l) => l.tokens), (l) => l.source).sort((a, b) => b[1] - a[1]);
  const outs = T.STATUS.map((s) => [s, d3.sum(links.filter((l) => l.status === s), (l) => l.tokens)]).filter((s) => s[1] > 0);
  const w = Math.max(el.clientWidth, 300), h = 250, nw = 14, gap = 10;
  const meas = d3.select(el).append('svg').style('position', 'absolute').style('visibility', 'hidden');
  const tw = (s) => { const t = meas.append('text').text(s); const n = t.node().getComputedTextLength(); t.remove(); return n; };
  const rightLab = d3.max(outs, (o) => tw(`${T.LABEL[o[0]]} ${T.fmt(o[1])}`)) || 80; meas.remove();
  const x0 = 4, x2 = w - rightLab - 14 - nw, x1 = (x0 + x2) / 2;
  const avail = (n) => h - gap * Math.max(0, n - 1);
  const k = Math.min(avail(models.length), avail(outs.length)) / total;
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('height', h).attr('role', 'img').attr('aria-label', 'Flow of API tokens from your key to each project to each outcome');
  const stack = (arr) => { let y = 0; const m = new Map(); arr.forEach(([key, v]) => { const hh = Math.max(2, v * k); m.set(key, { y, h: hh, v, off: 0, offIn: 0 }); y += hh + gap; }); return m; };
  const M = stack(models), O = stack(outs);
  const band = (xa, ya, xb, yb, th) => { const xm = (xa + xb) / 2; return `M${xa},${ya}C${xm},${ya} ${xm},${yb} ${xb},${yb}L${xb},${yb + th}C${xm},${yb + th} ${xm},${ya + th} ${xa},${ya + th}Z`; };
  const tip = T.tip(el), p = dash.params();
  let off0 = 0;
  models.forEach(([model, v]) => {
    const n = M.get(model), th = Math.max(2, v * k);
    svg.append('path').attr('d', band(x0 + nw, off0, x1, n.y, th)).style('fill', T.projColor(model)).style('opacity', 0.28)
      .on('pointermove', (ev) => tip.show(ev, ['API key → ' + model, `${T.fmt(v)} tokens · ${T.pct(v / total)}`])).on('pointerleave', () => tip.hide());
    off0 += th;
  });
  links.forEach((l) => {
    const a = M.get(l.source), b = O.get(l.status), th = Math.max(1, l.tokens * k);
    svg.append('path').attr('class', 'tm-click').attr('d', band(x1 + nw, a.y + a.off, x2, b.y + b.offIn, th)).style('fill', T.COLOR[l.status])
      .style('opacity', p.status && p.status !== l.status ? 0.12 : 0.45)
      .on('pointermove', (ev) => tip.show(ev, [`${l.source} → ${T.LABEL[l.status]}`, `${T.fmt(l.tokens)} tokens · ${T.pct(l.tokens / total)}`]))
      .on('pointerleave', () => tip.hide()).on('click', () => T.toggle('status', l.status));
    a.off += th; b.offIn += th;
  });
  svg.append('rect').attr('x', x0).attr('y', 0).attr('width', nw).attr('height', off0).attr('rx', 3).style('fill', 'var(--color-fg)');
  svg.append('text').attr('class', 'tm-strong tm-halo').attr('x', x0 + nw + 6).attr('y', 12).text(`API key ${T.fmt(total)}`);
  models.forEach(([model, v]) => {
    const n = M.get(model);
    svg.append('rect').attr('class', 'tm-click').attr('x', x1).attr('y', n.y).attr('width', nw).attr('height', n.h).attr('rx', 3).style('fill', T.projColor(model))
      .on('click', () => T.toggle('project', model));
    svg.append('text').attr('class', 'tm-strong tm-halo').attr('x', x1 + nw + 6).attr('y', n.y + Math.min(n.h / 2, 12)).attr('dy', '0.35em').text(`${model} ${T.fmt(v)}`);
  });
  outs.forEach(([s, v]) => {
    const n = O.get(s);
    svg.append('rect').attr('class', 'tm-click').attr('x', x2).attr('y', n.y).attr('width', nw).attr('height', n.h).attr('rx', 3).style('fill', T.COLOR[s])
      .on('click', () => T.toggle('status', s));
    svg.append('text').attr('x', x2 + nw + 6).attr('y', n.y + n.h / 2).attr('dy', '0.35em').attr('class', 'tm-strong').text(`${T.LABEL[s]} ${T.fmt(v)}`);
  });
});

// Scatter
dash.draw('scatter', (el) => {
  const d = dash.data('filtered'); if (d.status !== 'ok' || !d.data.length) return T.msg(el, d);
  el.replaceChildren();
  const rows = d.data.filter((r) => r.input > 0 && r.output > 0);
  const w = Math.max(el.clientWidth, 280), h = 300, mg = { t: 24, r: 12, b: 34, l: 48 };
  const x = d3.scaleLog().domain([10, d3.max(rows, (r) => r.input) * 1.2]).range([mg.l, w - mg.r]).clamp(true);
  const y = d3.scaleLog().domain([1, d3.max(rows, (r) => r.output) * 1.3]).range([h - mg.b, mg.t]).clamp(true);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('height', h).attr('role', 'img').attr('aria-label', 'Scatter of tokens sent versus received per call');
  svg.append('g').attr('transform', `translate(0,${h - mg.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(w / 90)), T.fmt))
    .call((g) => { g.select('.domain').style('stroke', 'var(--cds-chart-axis)'); g.selectAll('line').style('stroke', 'var(--cds-chart-axis)'); });
  svg.append('g').attr('transform', `translate(${mg.l},0)`).call(d3.axisLeft(y).ticks(4, T.fmt).tickSize(-(w - mg.l - mg.r)))
    .call((g) => { g.select('.domain').remove(); g.selectAll('line').style('stroke', 'var(--cds-chart-grid)'); });
  svg.append('text').attr('x', w - mg.r).attr('y', h - 2).attr('text-anchor', 'end').text('Sent (input) →');
  svg.append('text').attr('x', mg.l).attr('y', 10).text('↑ Received (output)');
  const tip = T.tip(el);
  const order = ['useful', 'ping', 'capped', 'duplicate', 'resent'];
  svg.append('g').selectAll('circle').data([...rows].sort((a, b) => order.indexOf(a.outcome) - order.indexOf(b.outcome))).join('circle')
    .attr('cx', (r) => x(r.input)).attr('cy', (r) => y(r.output)).attr('r', 3.8).style('fill', (r) => T.COLOR[r.outcome]).style('opacity', 0.75)
    .style('stroke', 'var(--color-panel)').style('stroke-width', 0.8)
    .on('pointermove', (ev, r) => tip.show(ev, [`Call #${r.call} · ${r.date} ${r.time}`, `${T.short(r.model)} · ${T.LABEL[r.outcome]}`, `Sent ${r.input.toLocaleString('en-AU')} · Received ${r.output.toLocaleString('en-AU')}`]))
    .on('pointerleave', () => tip.hide());
});

// Fix-first list
dash.draw('fixes', (el) => {
  const d = dash.data('outcome'); if (d.status !== 'ok') return T.msg(el, d);
  el.replaceChildren();
  const FIX = {
    resent: 'Send a short summary and only the files a task needs. Start a fresh call per sub-task.',
    capped: 'Ask for big files in parts, or set the output limit to fit once. A cut-off answer is often run again.',
    duplicate: 'Look for retries in loops. Keep the first answer instead of asking again.',
    ping: 'Test the connection once per session, not before every call.'
  };
  const rows = d.data.filter((r) => r.status !== 'useful' && r.tokens > 0).sort((a, b) => b.tokens - a.tokens);
  if (!rows.length) return T.msg(el, d, 'No waste in view. Nice work.');
  const max = rows[0].tokens;
  rows.forEach((r, i) => {
    const item = document.createElement('div'); item.className = 'tm-fix-item';
    const rank = document.createElement('div'); rank.className = 'tm-fix-rank'; rank.style.background = T.COLOR[r.status]; rank.textContent = i + 1;
    const body = document.createElement('div');
    const h3 = document.createElement('h3'); h3.append(r.label + ' · ');
    const num = document.createElement('span'); num.textContent = T.fmt(r.tokens) + ' tokens'; num.dataset.source = 'outcome'; num.dataset.field = 'tokens'; num.dataset.where = 'status=' + r.status;
    h3.append(num);
    const p = document.createElement('p'); p.textContent = `${r.calls} calls. ${FIX[r.status]}`;
    const bar = document.createElement('div'); bar.className = 'tm-fix-bar';
    const fill = document.createElement('span'); fill.style.width = (100 * r.tokens / max) + '%'; fill.style.background = T.COLOR[r.status];
    bar.appendChild(fill); body.append(h3, p, bar); item.append(rank, body); el.appendChild(item);
  });
});

// Table
T.sort = { key: 'total', dir: -1 };
dash.draw('toprows', (tb) => {
  const d = dash.data('top_calls'); tb.replaceChildren();
  if (d.status !== 'ok') return;
  const { key, dir } = T.sort;
  [...d.data].sort((a, b) => dir * (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0)).forEach((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = String(r.call);
    [[r.call], [r.date], [r.time], [T.short(r.model)], [r.input.toLocaleString('en-AU'), 'num'], [r.output.toLocaleString('en-AU'), 'num'], [r.total.toLocaleString('en-AU'), 'num']].forEach(([v, c]) => {
      const td = document.createElement('td'); td.textContent = v; if (c) td.className = c; tr.appendChild(td);
    });
    const td = document.createElement('td');
    String(r.outcome).split(' ').forEach((s) => { const pill = document.createElement('span'); pill.className = 'tm-pill'; pill.style.background = T.COLOR[s] || '#8A96A3'; pill.textContent = T.LABEL[s] || s; td.appendChild(pill); });
    tr.appendChild(td); tb.appendChild(tr);
  });
});
