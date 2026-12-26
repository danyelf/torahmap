// Loaded before a script that draws the map without a page (node --import): the map's modules
// import their stylesheets and pictures, which Node cannot load.

import { registerHooks } from 'node:module';

registerHooks({
  load: (url, context, nextLoad) =>
    /\.(css|svg)(\?|$)/.test(url)
      ? { format: 'module', source: "export default ''", shortCircuit: true }
      : nextLoad(url, context),
});
