// Loaded before print.ts (node --import): search's modules import their
// stylesheets, which Node cannot load, and a print draws no page.

import { registerHooks } from 'node:module';

registerHooks({
  load: (url, context, nextLoad) =>
    url.endsWith('.css')
      ? { format: 'module', source: '', shortCircuit: true }
      : nextLoad(url, context),
});
