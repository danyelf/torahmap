// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { IMPORT } from './helpers/imports.ts';

const ROOT = resolve(__dirname, '..');
// The Tanakh's own code: a package's /tanakh entry, the catalog of its overlays, and its app.
const TANAKH = /^@torahmap\/([^/]+\/tanakh(\.ts)?|overlay-catalog|tanakh)(\/|$)/;
// What of it each package may import: all of it, for the Tanakh's app, the Worker that serves its
// site, and the siddur, which draws the Tanakh's map; for the Talmud and the liturgy, which link
// the verses they cite to the Tanakh's map, only what makes those links.
const TANAKH_IMPORTS: Readonly<Record<string, 'all' | readonly string[]>> = {
  '@torahmap/tanakh': 'all',
  '@torahmap/worker': 'all',
  '@torahmap/siddur': 'all',
  '@torahmap/talmud': ['@torahmap/overlay-catalog'],
  '@torahmap/liturgy': ['@torahmap/overlay-catalog', '@torahmap/link/tanakh'],
};
const CODE = /\.[cm]?[jt]sx?$/;
// The paths that `import.meta.glob('./x/*.md')` and `new URL('./x', import.meta.url)` name.
const PATH_ARGUMENT = /(?:\bimport\.meta\.glob|\bnew URL)\(\s*['"`]([^'"`]+)['"`]/g;

function codeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : codeFiles(path);
    return CODE.test(entry.name) ? [path] : [];
  });
}

/**
 * Each import in a package that leaves its folder, names a package its package.json does not list,
 * or names the Tanakh's code from outside it. A package's tests and its own `src/tanakh.ts` may;
 * an app's may not. Only `src/main.ts` and tests may import the shell: the rest builds on the kit.
 */
function importProblems(pkg: string): string[] {
  const { name, dependencies = {} } = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'));
  return codeFiles(pkg).flatMap((file) => {
    const code = readFileSync(file, 'utf8');
    const specs = [...code.matchAll(IMPORT), ...code.matchAll(PATH_ARGUMENT)].map(
      ([, spec]) => spec,
    );
    return specs.flatMap((spec) => {
      const where = `${relative(pkg, file)} imports ${spec}`;
      if (spec.startsWith('/')) return [`${where}, from the project root`];
      if (spec.startsWith('.')) {
        return relative(pkg, resolve(dirname(file), spec)).startsWith('..')
          ? [`${where}, outside its package`]
          : [];
      }
      const named = spec.match(/^@torahmap\/[^/]+/)?.[0];
      if (!named) return [];
      if (named !== name && !(named in dependencies)) return [`${where}, not in its package.json`];
      const own = relative(pkg, file);
      if (named === '@torahmap/shell' && own.startsWith('src/') && own !== 'src/main.ts') {
        return [`${where}, the running app outside main.ts`];
      }
      const mayUseTanakh =
        TANAKH_IMPORTS[name] === 'all' ||
        own.startsWith('test/') ||
        (own === 'src/tanakh.ts' && !relative(ROOT, pkg).startsWith('apps/'));
      const may = TANAKH_IMPORTS[name];
      const allowed = Array.isArray(may) && may.includes(spec);
      return TANAKH.test(spec) && !mayUseTanakh && !allowed
        ? [`${where}, the Tanakh's own code`]
        : [];
    });
  });
}

describe("a package's imports", () => {
  const packages = ['packages', 'apps'].flatMap((dir) =>
    readdirSync(join(ROOT, dir))
      .map((name) => `${dir}/${name}`)
      .filter((path) => existsSync(join(ROOT, path, 'package.json'))),
  );

  it.each(packages)('%s keeps to itself and what it lists', (path) => {
    expect(importProblems(join(ROOT, path))).toEqual([]);
  });

  it('are caught leaving the package, naming an unlisted one, reaching the Tanakh, or reaching the running app outside main.ts', () => {
    const pkg = mkdtempSync(join(tmpdir(), 'package-imports-'));
    try {
      mkdirSync(join(pkg, 'src'));
      writeFileSync(
        join(pkg, 'package.json'),
        JSON.stringify({
          name: '@torahmap/planted',
          dependencies: {
            '@torahmap/link': '*',
            '@torahmap/shell': '*',
            '@torahmap/stories': '*',
          },
        }),
      );
      writeFileSync(
        join(pkg, 'src/index.ts'),
        [
          "import { a } from './a.ts';",
          "import { b } from '../../src/b.ts';",
          "import { c } from '@torahmap/link';",
          "import { d } from '@torahmap/site/tanakh';",
          "import { e } from '@torahmap/planted';",
          "import { f } from 'vitest';",
          "import { g } from '/src/g.ts';",
          'const h = import(`../../h.ts`);',
          "const i = import.meta.glob('../../markdown/*.md');",
          "const j = new URL('../../j.json', import.meta.url);",
          "import { l } from '@torahmap/stories/tanakh';",
        ].join('\n'),
      );
      writeFileSync(join(pkg, 'src/k.tsx'), "import { k } from '../../k.ts';");
      writeFileSync(join(pkg, 'src/tanakh.ts'), "import { m } from '@torahmap/link/tanakh';");
      writeFileSync(join(pkg, 'src/main.ts'), "import { o } from '@torahmap/shell/main.ts';");
      writeFileSync(join(pkg, 'src/p.ts'), "import { p } from '@torahmap/shell/frame.ts';");
      mkdirSync(join(pkg, 'test'));
      writeFileSync(
        join(pkg, 'test/n.test.ts'),
        "import { n } from '@torahmap/stories/tanakh';\nimport { q } from '@torahmap/shell/frame.ts';",
      );
      expect(importProblems(pkg).sort()).toEqual(
        [
          'src/index.ts imports ../../src/b.ts, outside its package',
          'src/index.ts imports @torahmap/site/tanakh, not in its package.json',
          'src/index.ts imports /src/g.ts, from the project root',
          'src/index.ts imports ../../h.ts, outside its package',
          'src/index.ts imports ../../markdown/*.md, outside its package',
          'src/index.ts imports ../../j.json, outside its package',
          'src/k.tsx imports ../../k.ts, outside its package',
          "src/index.ts imports @torahmap/stories/tanakh, the Tanakh's own code",
          'src/p.ts imports @torahmap/shell/frame.ts, the running app outside main.ts',
        ].sort(),
      );
    } finally {
      rmSync(pkg, { recursive: true });
    }
  });

  it("let the Talmud reach the Tanakh's catalog, and none of its other code", () => {
    const pkg = mkdtempSync(join(tmpdir(), 'package-imports-'));
    try {
      mkdirSync(join(pkg, 'src'));
      writeFileSync(
        join(pkg, 'package.json'),
        JSON.stringify({
          name: '@torahmap/talmud',
          dependencies: { '@torahmap/link': '*', '@torahmap/overlay-catalog': '*' },
        }),
      );
      writeFileSync(
        join(pkg, 'src/index.ts'),
        [
          "import { a } from '@torahmap/overlay-catalog';",
          "import { b } from '@torahmap/link/tanakh';",
        ].join('\n'),
      );
      expect(importProblems(pkg)).toEqual([
        "src/index.ts imports @torahmap/link/tanakh, the Tanakh's own code",
      ]);
    } finally {
      rmSync(pkg, { recursive: true });
    }
  });
});

// A stylesheet or picture: `./frame.css`, `./mapTitle.svg?raw`.
const ASSET = /\.(?!ts$)\w+(\?\w*)?$/;

/** The file an import names: a path, or what its package's package.json exports for it. */
function target(file: string, spec: string): string | undefined {
  if (!spec.startsWith('@')) {
    const path = spec.startsWith('/') ? resolve(ROOT, spec.slice(1)) : resolve(dirname(file), spec);
    return [path, `${path}.ts`, `${path}/index.ts`].find(
      (candidate) => candidate.endsWith('.ts') && existsSync(candidate),
    );
  }
  const [, name, entry = ''] = spec.match(/^@torahmap\/([^/]+)(\/.+)?$/)!;
  const pkg = ['packages', 'apps'].map((dir) => join(ROOT, dir, name)).find(existsSync)!;
  const { exports } = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'));
  // An entry of its own, or a package's every file, as `"./*": "./src/*"`.
  const path: string | undefined =
    exports[`.${entry}`] ?? (entry && exports['./*']?.replace('*', entry.slice(1)));
  return path && resolve(pkg, path);
}

/** Every source file a page's entry reaches through its imports, by path from the root. */
function reached(entry: string): string[] {
  const start = join(ROOT, entry);
  const seen = new Set([start]);
  for (const file of seen) {
    for (const [, spec] of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      if (ASSET.test(spec)) continue;
      const path = target(file, spec);
      if (!path) throw new Error(`${relative(ROOT, file)} imports ${spec}, which is not there`);
      seen.add(path);
    }
  }
  return [...seen].map((file) => relative(ROOT, file));
}

const TANAKH_CODE = (file: string) =>
  file.startsWith('apps/tanakh/') ||
  file.startsWith('packages/overlay-catalog/') ||
  /^packages\/[^/]+\/src\/(tanakh|generated)\.ts$/.test(file);
const TALMUD_CODE = (file: string) => file.startsWith('apps/talmud/');
const EUAIACT_CODE = (file: string) => file.startsWith('apps/euaiact/');

// Following each import, as a page loads them: a package can reach a text through its own files.
describe('the code each page runs', () => {
  it('in the app shell, is no text’s own', () => {
    const files = reached('packages/shell/src/main.ts');
    expect(files.length).toBeGreaterThan(1);
    expect(
      files.filter((file) => TANAKH_CODE(file) || TALMUD_CODE(file) || EUAIACT_CODE(file)),
    ).toEqual([]);
  });

  it.each(Object.entries(TANAKH_IMPORTS).filter(([, may]) => may !== 'all'))(
    'for %s, is none of the Tanakh’s but what it may import',
    (name, may) => {
      const allowed = [...may].map((spec) => relative(ROOT, target(ROOT, spec)!));
      const tanakh = reached(name.replace('@torahmap', 'apps') + '/src/main.ts').filter(
        TANAKH_CODE,
      );
      expect(tanakh.filter((file) => !allowed.includes(file))).toEqual([]);
    },
  );

  it('for the Tanakh, is none of the Talmud’s but what links to its segments and credits them', () => {
    const files = reached('apps/tanakh/src/main.ts').filter(TALMUD_CODE);
    expect(files.sort()).toEqual(
      ['credits', 'data', 'page', 'verses'].map((name) => `apps/talmud/src/${name}.ts`),
    );
  });

  it('for the AI Act, is none of the Tanakh’s or the Talmud’s', () => {
    const files = reached('apps/euaiact/src/main.ts');
    expect(files.filter((file) => TANAKH_CODE(file) || TALMUD_CODE(file))).toEqual([]);
  });

  it('for the Tanakh and the Talmud, is none of the AI Act’s', () => {
    expect(reached('apps/tanakh/src/main.ts').filter(EUAIACT_CODE)).toEqual([]);
    expect(reached('apps/talmud/src/main.ts').filter(EUAIACT_CODE)).toEqual([]);
  });

  it('for the siddur, is none of the app shell’s entry, the Talmud’s or the AI Act’s', () => {
    const files = reached('apps/siddur/src/main.ts');
    expect(files).not.toContain('packages/shell/src/main.ts');
    expect(files.filter((file) => TALMUD_CODE(file) || EUAIACT_CODE(file))).toEqual([]);
  });
});

const KIT = 'packages/kit/src/';

/** Who imports each kit module under `root`: `kit`, `packages/shell`, `packages/search` or an app. */
function kitUsers(root: string): Map<string, Set<string>> {
  const users = new Map(
    codeFiles(join(root, KIT)).map((file) => [relative(root, file), new Set<string>()]),
  );
  const apps = existsSync(join(root, 'apps')) ? readdirSync(join(root, 'apps')) : [];
  const sources = [
    'packages/kit',
    'packages/shell',
    'packages/search',
    ...apps.map((a) => `apps/${a}`),
  ]
    .map((dir) => join(root, dir, 'src'))
    .filter(existsSync)
    .flatMap(codeFiles);
  for (const file of sources) {
    const from = relative(root, file);
    const user = from.startsWith(KIT) ? 'kit' : from.split('/').slice(0, 2).join('/');
    for (const [, spec] of readFileSync(file, 'utf8').matchAll(IMPORT)) {
      if (ASSET.test(spec)) continue;
      const path = target(file, spec);
      const module = path && relative(root, path);
      if (module && module !== from) users.get(module)?.add(user);
    }
  }
  return users;
}

/**
 * Why a kit module with these users does not belong there, or null when it does: another kit module
 * uses it, or at least two of the shell, the apps and search do.
 */
function notShared(users: Set<string>): string | null {
  const outside = [...users].filter((user) => user !== 'kit');
  return users.has('kit') || outside.length >= 2
    ? null
    : `used by ${outside.join(', ') || 'nothing'} alone`;
}

describe('each kit module', () => {
  it.each([...kitUsers(ROOT)])('%s is shared', (_, users) => {
    expect(notShared(users)).toBeNull();
  });

  it('is caught with one user, or none, outside the kit', () => {
    const root = mkdtempSync(join(tmpdir(), 'kit-users-'));
    const write = (path: string, code: string) => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), code);
    };
    const kit = (name: string) => `'../../../packages/kit/src/${name}.ts'`;
    try {
      for (const name of ['lonely', 'shared', 'helper', 'unused']) {
        write(`${KIT}${name}.ts`, 'export {};');
      }
      write(`${KIT}inner.ts`, "import './helper.ts';");
      write('apps/a/src/x.ts', `import ${kit('lonely')};\nimport ${kit('shared')};`);
      write('packages/search/src/y.ts', `import ${kit('shared')};`);
      write('packages/engine/src/z.ts', `import ${kit('lonely')};`);
      const found = Object.fromEntries(
        [...kitUsers(root)].map(([module, users]) => [module, notShared(users)]),
      );
      expect(found).toEqual({
        [`${KIT}lonely.ts`]: 'used by apps/a alone',
        [`${KIT}shared.ts`]: null,
        [`${KIT}helper.ts`]: null,
        [`${KIT}inner.ts`]: 'used by nothing alone',
        [`${KIT}unused.ts`]: 'used by nothing alone',
      });
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});
