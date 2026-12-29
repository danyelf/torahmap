// How the siddur's stops and the liturgy map's Shabbat line up. Run from the repo's root:
// node docs/plans/2026-12-23-links-to-the-siddur/measure.ts
import { readFileSync } from 'node:fs';

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, 'utf8'));
const refOf = (id: string) => id.replace(/\.(\d+)\.(\d+)$/, ' $1:$2').replaceAll('.', ' ');

const siddur = new Set<string>();
for (const line of read('siddur/shabbat-morning.json').lines)
  for (const { verses } of line.places) for (const id of verses) siddur.add(refOf(id));

const { days, quoted } = read('liturgy/verses.json');
const shabbat = days.indexOf('shabbat');

const services = new Map<string, Set<string>>();
let sentences = 0;
let sentencesInSiddur = 0;
for (const service of read('liturgy/shabbat/structure.json').services) {
  const refs = new Set<string>();
  for (const section of service.sections)
    for (const prayer of section.prayers)
      for (const { sources } of prayer.squares) {
        for (const { ref } of sources ?? []) refs.add(ref);
        if (sources && ['shacharit', 'musaf'].includes(service.slug)) {
          sentences++;
          if (sources.some(({ ref }: { ref: string }) => siddur.has(ref))) sentencesInSiddur++;
        }
      }
  services.set(service.slug, refs);
}

const count = (test: (ref: string) => boolean) => [...siddur].filter(test).length;
const onShabbat = (ref: string) => (quoted[ref] ?? []).some(([day]: [number]) => day === shabbat);
const inMorning = (ref: string) =>
  ['shacharit', 'musaf'].some((slug) => services.get(slug)?.has(ref));
console.log('services on Shabbat', [...services.keys()]);
console.log('verses the siddur stops at', siddur.size);
console.log(
  '  quoted on some day',
  count((ref) => ref in quoted),
);
console.log('  quoted on Shabbat', count(onShabbat));
console.log(
  '  quoted on another day only',
  count((ref) => ref in quoted && !onShabbat(ref)),
);
console.log(
  '  quoted on no day',
  count((ref) => !(ref in quoted)),
);
console.log('  a Shabbat morning sentence quotes it', count(inMorning));
console.log('verses quoted on Shabbat', Object.keys(quoted).filter(onShabbat).length);
console.log(
  'Shabbat morning sentences that quote',
  sentences,
  'the siddur stops at',
  sentencesInSiddur,
);
