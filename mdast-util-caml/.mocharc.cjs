// Mocha config as CommonJS. Mocha loads its config file as CJS even though this package is
// `type: module`, so we can require.resolve the optional wikirefs siblings here and drop
// the caml + wikirefs dual spec from the run when they aren't installed (a fresh install
// without the companions). The dual's static sibling imports then never load. The other
// specs (caml-alone nodes, cross-module) don't touch the siblings and always run.
// The gate resolves the SAME scoped names the dual spec statically imports, so gate
// and import can't disagree (a resolvable gate + unresolvable import would crash, not skip).
const ignore = ['test/**/!(*.spec).ts'];
try {
  require.resolve('@wikibonsai/micromark-extension-wikirefs');
  require.resolve('@wikibonsai/mdast-util-wikirefs');
} catch {
  // eslint-disable-next-line no-console
  console.log('  [mocharc] wikirefs siblings not installed — skipping the caml + wikirefs dual (nodes-w-wiki.spec.ts)');
  ignore.push('test/api/nodes-w-wiki.spec.ts');
}

module.exports = {
  extension: ['ts'],
  recursive: true,
  ignore,
  // babel ESM loader transpiles .ts AND wraps it with babel-plugin-istanbul so
  // istanbul (collected by nyc with instrument: false) gets real func/branch
  // counts. the loader also resolves extensionless .ts imports, so no
  // experimental-specifier-resolution flag is needed.
  'node-option': [
    'loader=./babel-loader.mjs',
  ],
};
