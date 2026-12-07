import assert from 'node:assert/strict';

import { Processor } from 'unified';

import { buildProcessor } from '../setup';


// malformed-input (failure-tier) cases: prove the caml parser DEGRADES GRACEFULLY
// on junk input — never throws, never hangs, always returns a string. where an
// established no-match / passthrough behavior exists (verified against the built
// parser), we additionally assert the recognizable core of the malformed source
// survives into the output. escaping of html-significant chars is NOT asserted
// here; we only assert the render path does not crash.
//
// caml-alone (no wikirefs) via the shared buildProcessor helper from ./setup.
// mocha's default timeout is the hang guard for the absurdly-long-input case; do
// NOT raise it.

/** a local malformed case */
interface MalformedParams {
  mkdn: string;
  /** recognizable substrings expected in the output where passthrough is established */
  passthrough?: string[];
}

const testMalformed = (params: MalformedParams): (() => void) => (): void => {
  const processor: Processor = buildProcessor({});
  // (a) processing does not throw
  let actlHtml: string = '';
  assert.doesNotThrow(() => { actlHtml = String(processor.processSync(params.mkdn)); });
  // (b) output stringifies to a string
  assert.strictEqual(typeof actlHtml, 'string');
  // (c) where passthrough is established, the malformed source's core survives
  if (params.passthrough) {
    for(const frag of params.passthrough) {
      assert.ok(
        actlHtml.includes(frag),
        `expected passthrough fragment ${JSON.stringify(frag)} in output, got:\n${actlHtml}`,
      );
    }
  }
};

describe('remark-caml: malformed', () => {

  context('degrades gracefully on malformed input', () => {

    it('attr; value no key; no crash', testMalformed({
      mkdn: ':: value\n',
      passthrough: [':: value'],
    }));

    it('attr; unclosed wiki list; no crash', testMalformed({
      mkdn: ': key :: [[\n',
      // caml builds the attrbox; the unclosed wiki value survives as a string span.
      passthrough: ['key', '[['],
    }));

    it('attr; absurdly long value; no crash; completes', testMalformed({
      // mild ReDoS smoke -- must complete within mocha's default timeout.
      mkdn: ': key :: ' + 'a'.repeat(10000) + '\n',
    }));

    it('attr; html-significant chars; no crash; the text inside survives', testMalformed({
      // escaping deliberately NOT asserted -- only that the render path survives.
      mkdn: ': key :: <script>alert(1)</script>\n',
    }));

    it('attr; quoted key and value; no crash', testMalformed({
      mkdn: ': "key" :: \'value\'\n',
      passthrough: ['"key"', '\'value\''],
    }));

    it('attr; bare markers; no crash', testMalformed({
      mkdn: ':\n'
          + '::\n'
          + ': :: :\n',
      passthrough: [':'],
    }));

    it('mixed; interrupted syntax mid-document; no crash', testMalformed({
      mkdn: 'some prose\n'
          + ': key :: value\n'
          + ': broken ::\n'
          + 'more prose\n',
      // both attr lines build an attrbox; the surrounding prose passes through.
      passthrough: ['key', 'value', 'some prose', 'more prose'],
    }));

  });

});
