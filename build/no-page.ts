// Loaded before a script that draws the map without a page (node --import): the map's modules
// import their stylesheets and pictures, which Node cannot load, and read __LIVE__, which
// vite.config.ts defines for a page.

import { registerHooks } from 'node:module';

Object.assign(globalThis, { __LIVE__: false });

registerHooks({
  load: (url, context, nextLoad) =>
    /\.(css|svg)(\?|$)/.test(url)
      ? { format: 'module', source: "export default ''", shortCircuit: true }
      : nextLoad(url, context),
});
