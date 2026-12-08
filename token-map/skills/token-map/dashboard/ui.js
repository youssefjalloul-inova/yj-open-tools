const T = window.TM;

// Filter dropdowns (choices come from data)
const fillSelect = (sel, allLabel, values, label, current, name) => {
  if (document.activeElement === sel) return;
  sel.replaceChildren(new Option(allLabel, ''), ...values.map((v) => new Option(label(v), v)));
  sel.value = current || '';
  sel.onchange = () => dash.setParams({ [name]: sel.value || null });
};
dash.draw('f-model', (sel) => {
  const d = dash.data('models_all');
  fillSelect(sel, 'All models', d.status === 'ok' ? d.data.map((r) => r.model) : [], T.short, dash.params().model, 'model');
});
// Date pickers (bounded by the days in the log) and range presets
const datePicker = (name, key) => dash.draw(name, (inp) => {
  const d = dash.data('days_all'), days = d.status === 'ok' ? d.data.map((r) => r.date) : [];
  if (days.length) { inp.min = days[0]; inp.max = days[days.length - 1]; }
  if (document.activeElement !== inp) inp.value = dash.params()[key] || '';
  inp.onchange = () => {
    if (!inp.value) dash.setParams({ [key]: null, range: null });
    else if (inp.validity.valid) dash.setParams({ [key]: inp.value, range: null });
  };
  inp.onblur = () => { inp.value = dash.params()[key] || ''; };
});
datePicker('f-from', 'from'); datePicker('f-to', 'to');
const RANGE_DAYS = { day: 1, week: 7, month: 30 };
document.querySelectorAll('.tm-range').forEach((b) => b.addEventListener('click', () => {
  const r = b.dataset.range;
  if (!r) { dash.setParams({ range: null, from: null, to: null }); return; }
  const d = dash.data('days_all');
  if (d.status !== 'ok' || !d.data.length) return;
  const last = d.data[d.data.length - 1].date, start = new Date(last + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - (RANGE_DAYS[r] - 1));
  dash.setParams({ range: r, from: start.toISOString().slice(0, 10), to: last });
}));
dash.onData(() => {
  const p = dash.params(), r = p.range || (p.from || p.to ? 'custom' : '');
  document.querySelectorAll('.tm-range').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.range || '') === r)));
});
dash.draw('f-project', (sel) => {
  const d = dash.data('projects');
  fillSelect(sel, 'All projects', d.status === 'ok' ? d.data.filter((r) => +r.api_tokens > 0 || +r.builders_total > 0).map((r) => r.project) : [], (s) => s, dash.params().project, 'project');
});
dash.draw('f-summary', (el) => {
  const p = dash.params(), bits = [];
  if (p.project) bits.push(p.project);
  if (p.model) bits.push(T.short(p.model));
  if (p.from || p.to) bits.push((p.range ? `last ${p.range} of the log: ` : '') + (p.from && p.from === p.to ? p.from : `${p.from || 'start'} to ${p.to || 'end'}`));
  if (p.status) bits.push(T.LABEL[p.status]);
  el.textContent = bits.length ? `Showing: ${bits.join(' · ')}. Tap Reset to see everything.` : 'Showing all calls. Tap any chart, slice or chip to filter.';
});

// Outcome chips and reset
document.querySelectorAll('.tm-chip[data-status]').forEach((b) => b.addEventListener('click', () => dash.setParams({ status: b.dataset.status || null })));
document.querySelectorAll('#reset').forEach((b) => b.addEventListener('click', () => dash.resetParams()));
dash.onData(() => {
  const s = dash.params().status || '';
  document.querySelectorAll('.tm-chip[data-status]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.status || '') === s)));
});

// Table sorting
document.querySelectorAll('.tm-table th[data-sort]').forEach((th) => th.addEventListener('click', () => {
  const k = th.dataset.sort;
  T.sort = { key: k, dir: T.sort.key === k ? -T.sort.dir : (['date', 'time', 'model', 'outcome', 'call'].includes(k) ? 1 : -1) };
  document.querySelectorAll('.tm-table th[data-sort]').forEach((h) => h.setAttribute('aria-sort', h.dataset.sort === k ? (T.sort.dir > 0 ? 'ascending' : 'descending') : 'none'));
  dash.draw('toprows');
}));

// Tabs
const openTab = (id, link) => {
  const panels = [...document.querySelectorAll('.tm-panel')];
  if (!panels.some((p) => p.id === id)) return;
  panels.forEach((p) => { p.hidden = p.id !== id; });
  document.querySelectorAll('.tm-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === id)));
  if (link) dash.setLink(id);
};
document.querySelectorAll('.tm-tab').forEach((t) => t.addEventListener('click', () => openTab(t.dataset.tab, true)));
if (location.hash) openTab(location.hash.slice(1), false);

// Print every tab
let before = null;
window.addEventListener('beforeprint', () => { if (!before) before = [...document.querySelectorAll('.tm-panel')].map((p) => [p, p.hidden]); document.querySelectorAll('.tm-panel').forEach((p) => { p.hidden = false; }); });
window.addEventListener('afterprint', () => { if (before) before.forEach(([p, h]) => { p.hidden = h; }); before = null; });

// Fix cards: live numbers and copy buttons
const fxNum = (name, status, field) => dash.draw(name, (el) => {
  const d = dash.data('outcome');
  const r = d.status === 'ok' ? d.data.find((x) => x.status === status) : null;
  el.textContent = r ? (field === 'calls' ? String(r.calls) : T.fmt(r.tokens)) : '—';
});
fxNum('fx-capped', 'capped', 'tokens'); fxNum('fx-resent', 'resent', 'tokens'); fxNum('fx-ping', 'ping', 'calls'); fxNum('fx-dup', 'duplicate', 'tokens');
document.querySelectorAll('.tm-fixcard').forEach((card) => {
  const btn = card.querySelector('.tm-copy'), pre = card.querySelector('.tm-prompt'), ok = card.querySelector('.tm-copied');
  if (!btn || !pre) return;
  btn.addEventListener('click', async () => {
    let done = false;
    try { await navigator.clipboard.writeText(pre.textContent); done = true; } catch (e) { done = false; }
    if (!done) { const range = document.createRange(); range.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(range); try { done = document.execCommand('copy'); } catch (e) { done = false; } }
    if (ok) { ok.hidden = !done; setTimeout(() => { ok.hidden = true; }, 2000); }
  });
});

// Source switch (all, API keys, Claude plan), API provider filter, and the tabs each source shows
dash.draw('f-provider', (sel) => {
  const d = dash.data('providers_all');
  fillSelect(sel, 'All APIs', d.status === 'ok' ? d.data.map((r) => r.provider) : [], (s) => s, dash.params().provider, 'provider');
});
document.querySelectorAll('.tm-src').forEach((b) => b.addEventListener('click', () => {
  const s = b.dataset.src || null;
  dash.setParams(s === 'plan' ? { source: s, provider: null, status: null } : { source: s, surface: null });
  if (s === 'plan') openTab('plan', true); else if (s === 'api') openTab('api', true);
}));
dash.onData(() => {
  const s = dash.params().source || '';
  document.querySelectorAll('.tm-src').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.src || '') === s)));
  document.querySelectorAll('[data-only]').forEach((e) => { e.hidden = !!s && e.dataset.only !== s; });
  document.querySelectorAll('.tm-tab').forEach((t) => {
    const hide = !!s && t.dataset.only && t.dataset.only !== s;
    t.hidden = hide;
    if (hide && t.getAttribute('aria-selected') === 'true') openTab('overview', true);
  });
});
