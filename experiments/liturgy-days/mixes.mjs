// How many squares of each day's map belong to each mix of days: node experiments/liturgy-days/mixes.mjs
import { readFileSync } from 'node:fs';

const DAYS = ['weekday', 'shabbat', 'yom-tov', 'rosh-hashanah', 'yom-kippur'];
const read = (path) =>
  JSON.parse(readFileSync(new URL(`../../public/data/liturgy/${path}`, import.meta.url)));
const { sections, said } = read('said.json');
const mixOf = said.map((places) => {
  const days = new Set(places.map(([section]) => sections[section].day));
  return DAYS.map((day) =>
    days.has(day) ? (day[0] === 'y' ? day[4].toUpperCase() : day[0].toUpperCase()) : '-',
  ).join('');
});
const table = {};
const visit = (node, day) => {
  if (!node || typeof node !== 'object') return;
  if (typeof node.said === 'number') {
    const row = (table[mixOf[node.said]] ??= Object.fromEntries(DAYS.map((d) => [d, 0])));
    row[day]++;
  }
  Object.values(node).forEach((child) => visit(child, day));
};
for (const day of DAYS) visit(read(`${day}/structure.json`), day);
console.table(
  Object.fromEntries(
    Object.entries(table).sort(
      ([, a], [, b]) => Math.max(...Object.values(b)) - Math.max(...Object.values(a)),
    ),
  ),
);
