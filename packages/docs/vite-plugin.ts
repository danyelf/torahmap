import { existsSync, readdirSync, readFileSync } from 'fs';
import { extname, resolve, sep } from 'path';
import type { Plugin } from 'vite';
import type { Example } from './src/render.ts';
import {
  buildDocs,
  buildFolder,
  DOCS_TEXTS,
  PICTURES_DIR,
  PICTURE_EXT,
  STYLESHEET,
  type DocsText,
} from './src/site.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const STYLESHEET_FILE = resolve(import.meta.dirname, STYLESHEET);
export const sourceDir = (text: DocsText) => resolve(ROOT, text.sourceDir);
export const picturesDir = (text: DocsText) => resolve(sourceDir(text), PICTURES_DIR);

/** `dir`'s file at `path`, or null if `path` leads out of `dir`. */
export function fileWithin(dir: string, path: string): string | null {
  const file = resolve(dir, path);
  return file.startsWith(dir + sep) ? file : null;
}

const list = (dir: string, ext: string) =>
  existsSync(dir) ? readdirSync(dir).filter((f) => extname(f) === ext) : [];

/** The text's examples, from `examples.json` beside its Markdown. */
export function readExamples(text: DocsText): Example[] {
  const file = resolve(sourceDir(text), 'examples.json');
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Example[]) : [];
}

function build(text: DocsText, values: ReadonlyMap<string, string>, live: boolean) {
  const dir = sourceDir(text);
  const sources = new Map(list(dir, '.md').map((f) => [f, readFileSync(resolve(dir, f), 'utf8')]));
  const pictures = new Set(
    list(picturesDir(text), PICTURE_EXT).map((f) => f.slice(0, -PICTURE_EXT.length)),
  );
  return buildDocs(text, sources, readExamples(text), pictures, values, live);
}

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.css': 'text/css',
  [PICTURE_EXT]: 'image/jpeg',
};

/**
 * Writes each text's docs into the build, and serves them from the dev server, rebuilt on every
 * request so an edit shows on reload.
 */
export function docsPlugin(live: boolean, values: ReadonlyMap<string, string>): Plugin {
  return {
    name: 'torahmap-docs',
    generateBundle() {
      for (const text of DOCS_TEXTS) {
        const docs = build(text, values, live);
        if (docs.length === 0) continue;
        const folder = buildFolder(text);
        for (const { file, html } of docs)
          this.emitFile({ type: 'asset', fileName: file, source: html });
        this.emitFile({
          type: 'asset',
          fileName: folder + STYLESHEET,
          source: readFileSync(STYLESHEET_FILE),
        });
        for (const picture of list(picturesDir(text), PICTURE_EXT))
          this.emitFile({
            type: 'asset',
            fileName: `${folder}${PICTURES_DIR}/${picture}`,
            source: readFileSync(resolve(picturesDir(text), picture)),
          });
      }
    },
    configureServer(server) {
      const watched = DOCS_TEXTS.map(sourceDir);
      server.watcher.add([...watched, STYLESHEET_FILE]);
      server.watcher.on('all', (_event, file) => {
        if (file === STYLESHEET_FILE || watched.some((dir) => file.startsWith(dir)))
          server.ws.send({ type: 'full-reload' });
      });
      server.middlewares.use(async (req, res, next) => {
        let path: string;
        try {
          path = decodeURIComponent((req.url ?? '').split('?')[0]);
        } catch {
          return next();
        }
        const text = DOCS_TEXTS.find(
          (t) => path.startsWith(t.buildPath) || `${path}/` === t.buildPath,
        );
        if (!text) return next();
        if (`${path}/` === text.buildPath) {
          res.writeHead(302, { Location: text.buildPath });
          res.end();
          return;
        }
        const rest = path.slice(text.buildPath.length);
        let body: string | Buffer | undefined;
        let type = TYPES['.html'];
        try {
          if (rest === STYLESHEET) {
            body = readFileSync(STYLESHEET_FILE);
            type = TYPES['.css'];
          } else if (rest.startsWith(`${PICTURES_DIR}/`)) {
            const file = fileWithin(picturesDir(text), rest.slice(PICTURES_DIR.length + 1));
            if (file && existsSync(file)) body = readFileSync(file);
            type = TYPES[extname(file ?? '')] ?? 'application/octet-stream';
          } else {
            const name = (rest || 'index').replace(/\.html$/, '');
            const folder = buildFolder(text);
            // Drafts and draft text show in dev, as in a preview. Vite adds its client, which reloads
            // the page when the Markdown changes.
            const html = build(text, values, false).find(
              (d) => d.file === `${folder}${name}.html`,
            )?.html;
            if (html) body = await server.transformIndexHtml(req.originalUrl ?? path, html);
          }
        } catch (error) {
          next(error);
          return;
        }
        if (body === undefined) return next();
        res.setHeader('Content-Type', type);
        res.setHeader('Cache-Control', 'no-cache');
        res.end(body);
      });
    },
  };
}
