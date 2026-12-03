import assert from 'node:assert/strict';

import * as kernel from '@wikibonsai/kernel-contract';

import { WIKI } from '../../src/util/const';


// conformance guard: mdast-util-caml keeps its own vocab consts + asserts they align
// with kernel-contract (a devDep only, never imported from src). don't weaken these.

describe('kernel-contract conformation', () => {

  describe('WIKI (construct kinds: mdast node types)', () => {

    it('WIKI.ATTR', () => {
      assert.strictEqual(WIKI.ATTR, kernel.TERM.CONCRETE.WIKI.ATTR);
    });

  });

});
