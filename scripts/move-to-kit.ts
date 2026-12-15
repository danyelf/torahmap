// Moves the shell's shared modules into packages/kit and rewrites every import of them.
// Safe to run again: a branch made before the move can run it after rebasing to fix its imports.
// It leaves one import to do by hand: DIMMED_GRAY, from the shell's constants.ts, is now in
// @torahmap/kit/contracts/overlay.ts. The type checker names each one.
//
//   node scripts/move-to-kit.ts
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';

const SHELL = 'packages/shell/src/';
const KIT = 'packages/kit/src/';

if (!existsSync('packages/kit/package.json')) {
  console.error('Rebase onto main first: the kit package is not here yet.');
  process.exit(1);
}

/** Each moved file, from where it was in the shell to where it is now. */
const MOVES: Record<string, string> = {
  'overlays/types.ts': 'contracts/overlay.ts',
  'app/text.ts': 'contracts/text.ts',
  'app/page.ts': 'contracts/page.ts',
  'app/search.ts': 'contracts/search.ts',
  'popupText.ts': 'contracts/popupText.ts',
  'scrollytelling/types.ts': 'contracts/story.ts',
  'dataFiles.ts': 'data/files.ts',
  'report.ts': 'data/report.ts',
  'overlays/swatchList.ts': 'legend/swatchList.ts',
  'overlays/picks.ts': 'picks/picks.ts',
  'overlays/pickFinder.ts': 'picks/finder.ts',
  'overlays/pickFinder.css': 'picks/finder.css',
  'overlays/palette.ts': 'picks/palette.ts',
  'mapLabels.ts': 'labels/mapLabels.ts',
  'rowNumbers.ts': 'labels/rowNumbers.ts',
  'covers.ts': 'labels/covers.ts',
  'covers.css': 'labels/covers.css',
  'labelTypography.ts': 'labels/typography.ts',
  'references.ts': 'text/references.ts',
  'textWords.ts': 'text/words.ts',
  'textRuns.ts': 'text/runs.ts',
  'textLinks.ts': 'text/links.ts',
  'textStyles.ts': 'text/styles.ts',
  'credits.ts': 'text/credits.ts',
  'controls.ts': 'controls/controls.ts',
  'styles/controls.css': 'controls/controls.css',
  'keys.ts': 'controls/keys.ts',
  'language.ts': 'controls/language.ts',
};

/** Files that leave the shell for somewhere other than the kit, by repo path. */
const ELSEWHERE: Record<string, string> = {
  [`${SHELL}overlays/drawnFor.ts`]: 'apps/tanakh/src/overlays/drawnFor.ts',
};

/** The shell's tests of moved modules, which move with them: old name to new. */
const TESTS: Record<string, string> = {
  'credits.test.ts': 'credits.test.ts',
  'mapLabels.test.ts': 'mapLabels.test.ts',
  'overlays.check.ts': 'overlays.check.ts',
  'palette.test.ts': 'palette.test.ts',
  'pickQuick.test.ts': 'finder.test.ts',
  'picks.test.ts': 'picks.test.ts',
  'references.test.ts': 'references.test.ts',
  'rowNumbers.test.ts': 'rowNumbers.test.ts',
  'textWords-dom.test.ts': 'words-dom.test.ts',
  'textWords.test.ts': 'words.test.ts',
};

const where = new Map<string, string>([
  ...Object.entries(MOVES).map(([from, to]) => [SHELL + from, KIT + to] as const),
  ...Object.entries(ELSEWHERE),
  ...Object.entries(TESTS).map(
    ([from, to]) => [`packages/shell/test/${from}`, `packages/kit/test/${to}`] as const,
  ),
]);

const SPEC =
  /((?:\bfrom|\bimport|\bmock|\bimportActual|\brequire)\s*(?:<[^>]*>)?\(?\s*)(['"])([^'"\n]+)\2/g;

/** `packages/kit` for a file in a package or app, or null for one at the root. */
function packageOf(file: string): string | null {
  return file.match(/^(?:packages|apps)\/[^/]+/)?.[0] ?? null;
}

function packageName(pkg: string): string {
  return JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).name;
}

/** The repo path a relative spec names, with or without its `.ts`. */
function resolveRelative(from: string, spec: string): string {
  const path = normalize(join(dirname(from), spec));
  return where.has(path) || !where.has(`${path}.ts`) ? path : `${path}.ts`;
}

function exists(path: string): boolean {
  return existsSync(path) || existsSync(`${path}.ts`);
}

function specFor(importer: string, target: string, wasRelative: boolean): string {
  const ip = packageOf(importer);
  const tp = packageOf(target);
  if (ip === tp || (ip === null && wasRelative)) {
    const rel = relative(dirname(importer), target);
    return rel.startsWith('.') ? rel : `./${rel}`;
  }
  if (!tp || !target.startsWith(`${tp}/src/`))
    throw new Error(`${importer}: cannot name ${target}`);
  return `${packageName(tp)}/${target.slice(tp.length + 5)}`;
}

/** The file's text with each import of a moved file pointing at its new place. */
function rewrite(text: string, oldPath: string, newPath: string): string {
  return text.replace(SPEC, (whole, lead: string, quote: string, spec: string) => {
    let target: string | null = null;
    const relativeSpec = spec.startsWith('.');
    // In a moved file, an import that names a file from where it is now is already right; any
    // other was written where the file was.
    if (relativeSpec && oldPath !== newPath && exists(resolveRelative(newPath, spec))) return whole;
    if (relativeSpec) target = resolveRelative(oldPath, spec);
    else if (spec.startsWith('@torahmap/shell/')) target = SHELL + spec.slice(16);
    else return whole;
    const moved = where.get(target);
    // A file that moved still names the files that stayed by their old place.
    if (!moved && (!relativeSpec || oldPath === newPath)) return whole;
    const next = specFor(newPath, moved ?? target, relativeSpec);
    return `${lead}${quote}${next}${quote}`;
  });
}

const tracked = execFileSync('git', ['ls-files', '*.ts', '*.mts', '*.js', '*.mjs'], {
  encoding: 'utf8',
})
  .trim()
  .split('\n')
  .filter((f) => !f.includes('node_modules') && f !== 'scripts/move-to-kit.ts');

for (const [from, to] of where) {
  if (!existsSync(from)) continue;
  mkdirSync(dirname(to), { recursive: true });
  execFileSync('git', ['mv', from, to]);
}

const movedFrom = new Map([...where].map(([from, to]) => [to, from]));

for (const file of tracked) {
  const now = where.get(file) ?? file;
  if (!existsSync(now)) continue;
  const old = movedFrom.get(now) ?? now;
  const text = readFileSync(now, 'utf8');
  const next = rewrite(text, old, now);
  if (next !== text) writeFileSync(now, next);
}
