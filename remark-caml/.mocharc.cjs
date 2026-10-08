// Mocha config as CommonJS. Mocha loads its config file as CJS even though this package is
// `type: module`, so we can `require.resolve` the optional wikirefs sibling here and drop
// the caml + wikirefs dual spec from the run when it isn't installed (a fresh install
// without the companion). The dual's static `import { remarkWikiRefs }` then never loads.
// setup.ts does NOT import the sibling (the dual injects it), so the caml-alone suites are
// unaffected. This is the ESM analog of the CJS packages' try/require gate.
// The gate resolves the SAME scoped name the dual spec statically imports, so gate
// and import can't disagree (a resolvable gate + unresolvable import would crash, not skip).
const ignore = [];
try {
  require.resolve('@wikibonsai/remark-wikirefs');
} catch {
  // eslint-disable-next-line no-console
  console.log('  [mocharc] remark-wikirefs not installed — skipping the caml + wikirefs dual (render-w-wiki.spec.ts)');
  ignore.push('test/render-w-wiki.spec.ts');
}

module.exports = {
  extension: ['ts'],
  spec: 'test/**/*.spec.ts',
  ignore,
  require: 'ts-node/register',
  'node-option': [
    'experimental-specifier-resolution=node',
    'loader=@wikibonsai/soil-kit/ts-node-esm',
  ],
};
