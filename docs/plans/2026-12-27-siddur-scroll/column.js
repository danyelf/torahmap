// The sketched column, run inside the siddur's page by sketch.ts. Throwaway.
// `window.sketch` holds { text, colors, parts, choice }; the page calls sketchReady once and
// sketchDraw on every frame, from the two lines sketch.ts adds to it.

/** The words before a quote, the most it shows of the quote, and the words after it. */
const AROUND = {
  passages: { lead: 3, most: 12, tail: 2 },
  short: { lead: 2, most: 6, tail: 0 },
  row: { lead: 3, most: 12, tail: 2 },
};

const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
const el = (className, text = '') => {
  const e = document.createElement('div');
  e.className = className;
  e.textContent = text;
  return e;
};

/** The stretches of a line's words shown, in order: all of it, or what is around each quote. */
function stretches(line, amount) {
  if (amount === 'all') return [[0, line.words.length]];
  const { lead, most, tail } = AROUND[amount];
  const wanted = line.stops.map(({ at, marked }) => {
    const near = marked.filter((m) => m >= at && m < at + most);
    const end = (near.at(-1) ?? at + 5) + 1 + tail;
    return [Math.max(0, at - lead), Math.min(line.words.length, end)];
  });
  if (amount === 'row') return wanted;
  const joined = [];
  for (const [from, to] of wanted.sort((a, b) => a[0] - b[0])) {
    const last = joined.at(-1);
    if (last && from <= last[1] + 2) last[1] = Math.max(last[1], to);
    else joined.push([from, to]);
  }
  return joined;
}

window.sketchReady = ({ smoothPace, hopMs }) => {
  const { text, colors, parts, choice } = window.sketch;
  const root = el(`sk ${choice.place} ${choice.amount}`);
  const pane = el('sk-pane');
  const roll = el('sk-roll');
  const label = el('sk-label');
  root.append(pane, label);
  pane.append(roll);
  document.body.append(root);
  document.body.classList.add('sketched');

  const spans = [];
  let section = '';
  for (const line of text) {
    if (line.stops.length === 0 && choice.amount !== 'all') continue;
    if (line.section !== section) roll.append(el('sk-section', (section = line.section)));
    const p = el('sk-line');
    const all = stretches(line, choice.amount);
    all.forEach(([from, to], n) => {
      const row = choice.amount === 'row' ? el('sk-row') : p;
      if (from > 0) row.append('… ');
      for (let w = from; w < to; w++) {
        const span = document.createElement('span');
        span.textContent = line.words[w];
        row.append(span, ' ');
        line.stops.forEach(({ stop, at, marked }, i) => {
          if (choice.amount === 'row' && i !== n) return;
          spans[stop] ??= { words: [] };
          if (w === at) spans[stop].first = span;
          if (marked.includes(w)) {
            spans[stop].words.push(span);
            span.style.color = css(colors[stop]);
          }
        });
      }
      if (to < line.words.length && (n === all.length - 1 || choice.amount === 'row'))
        row.append('…');
      if (row !== p) p.append(row);
    });
    p.dataset.part = line.part;
    roll.append(p);
  }

  // Where each stop is said: its first word's row, and how far along the row the word is.
  const ys = [];
  const box = roll.getBoundingClientRect();
  for (const { first, words } of spans) {
    const r = (first ?? words[0]).getBoundingClientRect();
    const along = choice.amount === 'row' ? 0.5 : (box.right - r.right) / box.width;
    ys.push(r.top - box.top + r.height * along);
  }
  const partYs = parts.map((_, i) => {
    const p = roll.querySelector(`.sk-line[data-part="${i}"]`);
    return p ? p.getBoundingClientRect().top - box.top : 0;
  });
  for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k], ys[k - 1]);
  const gaps = ys.slice(1).map((y, k) => y - ys[k]);
  const speeds = gaps.map((g, k) => (1000 * g) / hopMs[k]).sort((a, b) => a - b);
  const seconds = hopMs.reduce((a, b) => a + b) / 1000;
  window.sketchSpeed = [
    Math.round((10 * roll.querySelectorAll('span').length) / seconds) / 10,
    ...[0.5, 0.9, 1].map((p) => Math.round(speeds[Math.floor(p * (speeds.length - 1))])),
  ];
  const pace = smoothPace(gaps, hopMs);

  let lit = [];
  window.sketchDraw = (position, ends) => {
    // Which stops of the whole map lie behind the column.
    const { left, right } = root.getBoundingClientRect();
    window.sketchHidden = ends.filter((x) => x > left && x < right).length / ends.length;
    const at = pace(position);
    const k = Math.min(gaps.length - 1, Math.floor(at));
    const y = ys[k] + (at - k) * gaps[k];
    roll.style.transform = `translateY(${pane.clientHeight / 2 - y}px)`;
    for (const span of lit) span.classList.remove('sk-now');
    lit = spans[Math.floor(position + 0.3)]?.words ?? [];
    for (const span of lit) span.classList.add('sk-now');
    const part = partYs.findLastIndex((top) => top <= y + 1);
    label.textContent = parts[Math.max(0, part)];
    label.style.color = css(colors[Math.floor(position)]);
  };
};
