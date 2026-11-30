import assert from 'node:assert/strict';

import { remarkV13Warning } from '../../src/warn';


// the old-remark warning is one-shot per process and owned by the contract spec;
// these cases hold whatever the issued flag is.

interface NoWarnParams {
  context: unknown;
}

const testNoWarn = (params: NoWarnParams): (() => void) => (): void => {
  const warnings: unknown[][] = [];
  const consoleWarn: typeof console.warn = console.warn;
  console.warn = (...args: unknown[]): void => { warnings.push(args); };
  try {
    remarkV13Warning(params.context);
  } finally {
    console.warn = consoleWarn;
  }
  assert.deepStrictEqual(warnings, []);
};

describe('remarkV13Warning', () => {

  it('a remark 13 processor gets no warning', testNoWarn({
    context: { Parser: undefined, Compiler: undefined },
  }));

  it('a parser with no block tokenizers gets no warning', testNoWarn({
    context: { Parser: { prototype: {} } },
  }));

  it('a compiler with no visitors gets no warning', testNoWarn({
    context: { Compiler: { prototype: {} } },
  }));

});
