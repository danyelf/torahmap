// The second round's column, brightest in the empty space under Samuel. Run inside the siddur's
// page by gap-sketch.ts. Throwaway.
// `window.sketch` holds { text, colors, parts, choice }.

const { text, colors, parts, choice } = window.sketch;
const { lead, most, size, tails, motion, spaces, width } = choice;

const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
const el = (className, words = '') => {
  const e = document.createElement('div');
  e.className = className;
  e.textContent = words;
  return e;
};

/** The empty space over a row of text, in ems, by how much of the siddur was passed over. */
function spaceBefore(last, line, i, from) {
  if (!last) return 0;
  const [near, skipped, prayer] = spaces;
  if (last.line.section !== line.section) return prayer;
  const passed = i === last.i ? from - last.to : i - last.i - 1;
  return passed <= 1 ? near : skipped;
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
  let last = null;
  let shown = 0;
  text.forEach((line, i) => {
    const stops = [...line.stops].sort((a, b) => a.at - b.at);
    for (const { stop, at, marked } of stops) {
      const near = marked.filter((m) => m >= at && m < at + most);
      const end = near.at(-1) ?? at + most - 1;
      // To the siddur's own pause, where one comes after a few words.
      const pause = near.find((m) => m >= at + 2 && /[.:,]$/.test(line.words[m]));
      const to = (pause ?? end) + 1;
      const from = Math.max(last?.i === i ? Math.min(last.to, at) : 0, at - lead);
      const row = el('gap-row');
      row.style.marginTop = `${spaceBefore(last, line, i, from)}em`;
      for (let w = from; w < Math.min(to, line.words.length); w++) {
        const span = document.createElement('span');
        span.textContent = line.words[w];
        if (marked.includes(w)) {
          span.className = 'quoted';
          span.style.color = css(colors[stop]);
        }
        row.append(span, ' ');
        shown++;
      }
      roll.append(row);
      rows[stop] = row;
      partOf[stop] = line.part;
      last = { line, i, to };
    }
  });

  let ys, gaps, pace;
  /** Sizes the text to the empty space, `size` being its share of the height, and measures it. */
  const measure = (tall) => {
    root.style.setProperty('--size', `${size * tall}px`);
    ys = rows.map((row) => row.offsetTop + row.offsetHeight / 2);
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
    rows.forEach((row, i) => row.classList.toggle('now', i === now));
    label.textContent = parts[partOf[now]];
    label.style.color = css(colors[now]);
  };
};
