// The later rounds' column, brightest in the empty space under Samuel. Run inside the siddur's
// page by gap-sketch.ts. Throwaway.
// `window.sketch` holds { text, colors, parts, choice }.

const { text, colors, parts, choice } = window.sketch;
const { before, after, most, size, tails, width, skips, msPerWord } = choice;
/** Words of a skipped line that show, and the skipped words each dot or each line stands for. */
const OPENING = 4;
const DOT_EVERY = 10;
const LINE_EVERY = 25;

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

/** The words each row shows: `end` is where the row before it stopped. */
const spans = [];
{
  let end = 0;
  quotes.forEach(({ stop, part, at, to }, q) => {
    const same = (w) => words[w]?.section === words[at].section;
    const start = Math.max(end, at);
    let from = start;
    while (from > Math.max(end, at - before) && same(from - 1)) from--;
    const next = quotes[q + 1]?.at ?? words.length;
    const last = Math.max(start, to);
    let until = last;
    while (until < Math.min(to + after, next) && same(until)) until++;
    spans.push({ stop, part, end, from, start, to: last, until });
    end = until;
  });
}

/** Lengthens each hop by the words of the siddur it skips. */
let hopRest;
window.sketchTime = (hopMs) => {
  hopRest = hopMs.map((ms) => ms / 2);
  const sum = () => hopMs.reduce((a, b) => a + b) / 1000;
  const was = sum();
  for (const { stop, end, from } of spans)
    if (stop > 0) hopMs[stop - 1] += (from - end) * msPerWord;
  window.sketchTimes = { was, now: sum(), longest: Math.max(...hopMs) / 1000 };
};

window.sketchReady = ({ hopMs }) => {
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
  /** Words `from` to `to`. */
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
  const plain = (className, words) => {
    const e = el(className, words);
    roll.append(e);
    return e;
  };
  /** What the siddur says between two quotes, from word `from` to word `to`. */
  const skip = (from, to) => {
    for (let at = from; at < to;) {
      const { section } = words[at];
      let stop = at + 1;
      while (stop < to && words[stop].section === section) stop++;
      const opens = words[at - 1]?.section !== section;
      if (opens) roll.append(el('gap-prayer'));
      if (skips === 'lines') {
        for (let w = at; w < stop; w += LINE_EVERY) line(w, stop);
      } else {
        if (opens) line(at, stop);
        const left = stop - at - (opens ? OPENING : 0);
        for (let w = 0; w < left; w += DOT_EVERY) plain('gap-dot', '·');
      }
      at = stop;
    }
  };
  /** The first words from `at` on, trailing off. */
  const line = (at, stop) => {
    const e = run('gap-skipped', at, Math.min(stop, at + OPENING));
    if (stop > at + OPENING) e.append('…');
    roll.append(e);
  };
  spans.forEach(({ stop, part, end, from, start, to, until }) => {
    skip(end, from);
    if (from === end && words[from - 1]?.section !== words[from]?.section)
      roll.append(el('gap-prayer'));
    const row = el('gap-row line');
    const quote = run('quoted', start, to);
    row.append(run('around', from, start), quote, run('around', to, until));
    roll.append(row);
    rows[stop] = quote;
    partOf[stop] = part;
  });

  let ys, gaps;
  /** Sizes the text to the empty space, `size` being its share of the height, and measures it. */
  const measure = (tall) => {
    root.style.setProperty('--size', `${size * tall}px`);
    ys = rows.map((row) => row.parentElement.offsetTop + row.offsetTop + row.offsetHeight / 2);
    for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k], ys[k - 1]);
    gaps = ys.slice(1).map((y, k) => y - ys[k]);
  };
  const seconds = hopMs.reduce((a, b) => a + b) / 1000;
  window.sketchSpeed = Math.round((10 * shown) / seconds) / 10;

  /** Still for half the hop's own time, then on to the next row by the time the line lands. */
  const rest = (position) => {
    const k = Math.min(gaps.length - 1, Math.floor(position));
    const still = hopRest[k] / hopMs[k];
    const u = Math.max(0, (position - k - still) / (1 - still));
    return k + u * u * (3 - 2 * u);
  };

  window.sketchDraw = (position, clock, where) => {
    const samuel = where('II.Samuel');
    const song = where('Song.of.Songs');
    const top = samuel.bottom + 6;
    const bottom = song.top - 20;
    if (!gaps) measure(bottom - top);
    const middle = (top + bottom) / 2;
    root.style.left = `${(samuel.left + samuel.right) / 2 - width / 2}px`;
    root.style.setProperty('--top', `${top}px`);
    root.style.setProperty('--bottom', `${bottom}px`);
    label.style.fontSize = `${Math.min(14, (bottom - top) / 11)}px`;
    label.style.top = `${middle}px`;
    const at = rest(clock);
    const k = Math.min(gaps.length - 1, Math.floor(at));
    roll.style.transform = `translateY(${middle - ys[k] - (at - k) * gaps[k]}px)`;
    // White while it stands still, and from a moment before it arrives.
    const hop = Math.min(hopMs.length - 1, Math.floor(clock));
    const gone = (clock - hop) * hopMs[hop];
    const arriving = hopMs[hop] - gone < 250;
    const now = arriving ? hop + 1 : hop;
    const white = arriving || gone < hopRest[hop] + 250;
    rows.forEach((row, i) => row.parentElement.classList.toggle('now', white && i === now));
    label.textContent = parts[partOf[now]];
    label.style.color = css(colors[now]);
  };
};
