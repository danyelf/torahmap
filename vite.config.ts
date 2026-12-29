import { defineConfig, type Plugin } from 'vite';
import { execSync } from 'child_process';
import { readFile } from 'fs/promises';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
import { storiesPlugin } from '@torahmap/stories/vite-plugin';
import { fillPage } from '@torahmap/kit/contracts/page.ts';
import { TEXT_PAGES, type TextPage } from '@torahmap/site';
import { welcomeHtml } from '@torahmap/welcome/page.ts';
import { builtPages, isLiveBuild, ownBody, unpublished } from './build/contents.ts';

// Get the current git branch name
function getGitBranch(): string {
  // Set by Cloudflare builds, whose checkout need not be on a named branch. Without it, a build
  // of main could read its branch as HEAD and publish what only previews may.
  if (process.env.WORKERS_CI_BRANCH) return process.env.WORKERS_CI_BRANCH;
  if (process.env.WORKERS_CI) throw new Error('A Cloudflare build without WORKERS_CI_BRANCH');
  try {
    return execSync('git rev-parse --abbrev-ref HEAD', {
      encoding: 'utf8',
    }).trim();
  } catch {
    return 'unknown';
  }
}

// pages.ts reaches the stories, which storiesPlugin writes once Vite has started, so it is
// imported then, and by URL: esbuild bundles a path into the config, importing it at once.
const PAGES = pathToFileURL(resolve(import.meta.dirname, 'pages.ts')).href;
const pageAt = async (path: string) =>
  ((await import(PAGES)) as typeof import('./pages.ts')).pageAt(path);

// map.html is every text's page, filled from its copy by address (pages.ts), and from its
// body.html where it has one.
// Runs first, so Vite sees the filled-in entry script.
function pagePlugin(): Plugin {
  return {
    name: 'page',
    transformIndexHtml: {
      order: 'pre',
      handler: async (html, { path }) => {
        const page = await pageAt(path);
        if (!page) return html;
        return fillPage(html, page.copy, page.entry, ownBody(page));
      },
    },
  };
}

const WELCOME = resolve(import.meta.dirname, 'index.html');
const STRUCTURE = resolve(import.meta.dirname, 'public/data/tanakh-structure.json');

// The welcome page, index.html, has its body from apps/welcome.
function welcomePlugin(live: boolean): Plugin {
  return {
    name: 'welcome',
    transformIndexHtml: {
      order: 'pre',
      handler: async (html, { path }) => {
        if (path !== '/index.html') return html;
        const { books } = JSON.parse(await readFile(STRUCTURE, 'utf8'));
        return html.replace('<!-- welcome -->', () => welcomeHtml(live, books[0].chapters));
      },
    },
  };
}

const TEMPLATE = resolve(import.meta.dirname, 'map.html');
const htmlPath = (page: TextPage) => `${page.path}index.html`;
// No such file: pageAddressPlugin gives the build map.html under this name.
const pageFile = (page: TextPage) => resolve(import.meta.dirname, `.${htmlPath(page)}`);

// A text's page is map.html at its own address: the dev server
// serves it, sending the address without its slash there too, and a build reads it.
function pageAddressPlugin(page: TextPage): Plugin {
  const address = page.path;
  const file = pageFile(page);
  return {
    name: `${page.name}-address`,
    resolveId: (id) => (id === file ? id : null),
    load: (id) => (id === file ? readFile(TEMPLATE, 'utf8') : null),
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const [path, query] = (req.url ?? '').split('?');
        if (`${path}/` === address) {
          res.writeHead(302, {
            Location: `${address}${query === undefined ? '' : `?${query}`}`,
          });
          res.end();
          return;
        }
        if ((await pageAt(path))?.path !== address) return next();
        try {
          const template = await readFile(TEMPLATE, 'utf8');
          const html = await server.transformIndexHtml(htmlPath(page), template, req.originalUrl);
          res.setHeader('Content-Type', 'text/html');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(html);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

// Cloudflare does not publish these (build/contents.ts).
function assetsIgnorePlugin(live: boolean): Plugin {
  return {
    name: 'assets-ignore',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: '.assetsignore',
        source: unpublished(live).join('\n') + '\n',
      });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const branch = getGitBranch();
  const live = mode === 'production' && isLiveBuild(command, branch);
  return {
    plugins: [
      storiesPlugin(),
      pagePlugin(),
      welcomePlugin(live),
      ...TEXT_PAGES.map(pageAddressPlugin),
      assetsIgnorePlugin(live),
    ],
    // Declared in packages/shell/src/env.d.ts.
    define: {
      __GIT_BRANCH__: JSON.stringify(branch),
      __LIVE__: JSON.stringify(live),
    },
    build: {
      // The dev server also serves the test harness, since it serves any HTML
      // file it is asked for.
      rollupOptions: {
        input: {
          welcome: WELCOME,
          ...Object.fromEntries(builtPages(live).map((page) => [page.name, pageFile(page)])),
        },
      },
    },
  };
});
