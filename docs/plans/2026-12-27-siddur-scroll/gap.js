// The later rounds' column, brightest in the empty space under Samuel. Run inside the siddur's
// page by gap-sketch.ts. Throwaway.
// `window.sketch` holds { text, colors, parts, choice }.

const { text, colors, parts, choice } = window.sketch;
const { before, after, around, most, size, tails, motion, spaces, width } = choice;

const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
const el = (className, words = '') => {
  const e = document.createElement('div');
  e.className = className;
  e.textContent = words;
  return e;
};

/** The whole service as one run of words, and where each stop's quote stands in it. */
const words = [];
const quotes = [];
for (const line of text) {
  const start = words.length;
  words.push(...line.words.map((word) => ({ word, section: line.section, color: null })));
  for (const { stop, at, marked } of [...line.stops].sort((a, b) => a.at - b.at)) {
    const near = marked.filter((m) => m >= at && m < at + most);
    // To the siddur's own pause, where one comes after a few words.
    const pause = near.find((m) => m >= at + 2 && /[.:,]$/.test(line.words[m]));
    const to = Math.min(line.words.length, (pause ?? near.at(-1) ?? at + most - 1) + 1);
    quotes.push({ stop, part: line.part, at: start + at, to: start + to });
    for (const m of marked) words[start + m].color ??= css(colors[stop]);
  }
}

window.sketchReady = ({ smoothPace, hopMs }) => {
  const root = el(`gap ${tails}`);
  const roll = el('gap-roll');
  const pane = el('gap-pane');
  const label = el('gap-label');
  pane.append(roll);
  root.append(pane, label);
  document.body.append(root);
  document.body.classList.add('sketched');
  root.style.setProperty('--wide', `${width}px`);

  const rows = [];
  const partOf = [];
  let shown = 0;
  /** Words `from` to `to`, `quoted` where they are the quote and not the words around it. */
  const run = (className, from, to) => {
    const e = el(className);
    for (const { word, color } of words.slice(from, to)) {
      const span = document.createElement('span');
      span.textContent = word;
      if (color) span.style.color = color;
      e.append(span, ' ');
      shown++;
    }
    return e;
  };
  let end = 0;
  quotes.forEach(({ stop, part, at, to }, q) => {
    const { section } = words[at];
    const same = (w) => words[w]?.section === section;
    const start = Math.max(end, at);
    let from = start;
    while (from > Math.max(end, at - before) && same(from - 1)) from--;
    const next = quotes[q + 1]?.at ?? words.length;
    let until = Math.max(start, to);
    while (until < Math.min(to + after, next) && same(until)) until++;
    const [near, skipped, prayer] = spaces;
    const row = el(`gap-row ${around}`);
    if (q > 0) {
      const space = !same(quotes[q - 1].at) ? prayer : from > end ? skipped : near;
      row.style.marginTop = `${space}em`;
    }
    const quote = run('quoted', start, Math.max(start, to));
    row.append(run('around', from, start), quote, run('around', Math.max(start, to), until));
    roll.append(row);
    rows[stop] = quote;
    partOf[stop] = part;
    end = until;
  });

  let ys, gaps, pace;
  /** Sizes the text to the empty space, `size` being its share of the height, and measures it. */
  const measure = (tall) => {
    root.style.setProperty('--size', `${size * tall}px`);
    ys = rows.map((row) => row.parentElement.offsetTop + row.offsetTop + row.offsetHeight / 2);
    for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k], ys[k - 1]);
    gaps = ys.slice(1).map((y, k) => y - ys[k]);
    pace = smoothPace(gaps, hopMs);
  };
  const seconds = hopMs.reduce((a, b) => a + b) / 1000;
  window.sketchSpeed = Math.round((10 * shown) / seconds) / 10;

  /** Still for most of the hop, then on to the next row by the time the line lands. */
  const rest = (position) => {
    const k = Math.min(gaps.length - 1, Math.floor(position));
    const u = Math.max(0, (position - k - 0.5) / 0.5);
    return k + u * u * (3 - 2 * u);
  };

  window.sketchDraw = (position, clock, where) => {
    const samuel = where('II.Samuel');
    const song = where('Song.of.Songs');
    const top = samuel.bottom + 6;
    const bottom = song.top - 20;
    if (!pace) measure(bottom - top);
    const middle = (top + bottom) / 2;
    root.style.left = `${(samuel.left + samuel.right) / 2 - width / 2}px`;
    root.style.setProperty('--top', `${top}px`);
    root.style.setProperty('--bottom', `${bottom}px`);
    label.style.fontSize = `${Math.min(14, (bottom - top) / 11)}px`;
    label.style.top = `${middle}px`;
    const at = motion === 'rest' ? rest(clock) : pace(clock);
    const k = Math.min(gaps.length - 1, Math.floor(at));
    roll.style.transform = `translateY(${middle - ys[k] - (at - k) * gaps[k]}px)`;
    const now = Math.floor(clock + 0.3);
    rows.forEach((row, i) => row.parentElement.classList.toggle('now', i === now));
    label.textContent = parts[partOf[now]];
    label.style.color = css(colors[now]);
  };
};
