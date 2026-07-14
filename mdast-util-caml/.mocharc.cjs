// Mocha config as CommonJS. Mocha loads its config file as CJS even though this package is
// `type: module`, so we can require.resolve the optional wikirefs siblings here and drop
// the caml + wikirefs dual spec from the run when they aren't installed (a fresh install
// without the companions). The dual's static sibling imports then never load. The other
// specs (caml-alone nodes, cross-module) don't touch the siblings and always run.
const ignore = [];
try {
  require.resolve('micromark-extension-wikirefs');
  require.resolve('mdast-util-wikirefs');
} catch {
  // eslint-disable-next-line no-console
  console.log('  [mocharc] wikirefs siblings not installed — skipping the caml + wikirefs dual (nodes-w-wiki.spec.ts)');
  ignore.push('test/nodes-w-wiki.spec.ts');
}

module.exports = {
  extension: ['ts'],
  spec: 'test/**/*.spec.ts',
  ignore,
  require: 'ts-node/register',
  'node-option': [
    'experimental-specifier-resolution=node',
    'loader=ts-node/esm',
  ],
};
