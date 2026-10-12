import assert from 'node:assert/strict';

import { Processor } from 'unified';

import { buildProcessor } from './setup';


// malformed-input (failure-tier) cases: prove the caml parser DEGRADES GRACEFULLY
// on junk input — never throws, never hangs, always returns a string. where an
// established no-match / passthrough behavior exists (verified against the built
// parser), we additionally assert the recognizable core of the malformed source
// survives into the output. escaping of html-significant chars is NOT asserted
// here (that fix is pending); we only assert the render path does not crash.
//
// caml-alone (no wikirefs) via the shared buildProcessor helper from ./setup.
// mocha's default timeout is the hang guard for the absurdly-long-input case; do
// NOT raise it.

// a local malformed case.
interface MalformedTest {
  descr: string;
  mkdn: string;
  // recognizable substrings expected in the output where passthrough is established.
  passthrough?: string[];
}

function runMalformed(contextMsg: string, tests: MalformedTest[]): void {
  context(contextMsg, () => {

    let i: number = 0;
    for(const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      it(desc, () => {
        const processor: Processor = buildProcessor({});
        // (a) processing does not throw
        let actlHtml: string = '';
        assert.doesNotThrow(() => { actlHtml = String(processor.processSync(test.mkdn)); });
        // (b) output stringifies to a string
        assert.strictEqual(typeof actlHtml, 'string');
        // (c) where passthrough is established, the malformed source's core survives
        if (test.passthrough) {
          for(const frag of test.passthrough) {
            assert.ok(
              actlHtml.includes(frag),
              `expected passthrough fragment ${JSON.stringify(frag)} in output, got:\n${actlHtml}`,
            );
          }
        }
      });
    }

  });
}

describe('remark-caml: malformed', () => {

  runMalformed('degrades gracefully on malformed input', [
    // 1
    {
      descr: 'attr; key no value; no crash',
      mkdn: ': key ::\n',
      passthrough: [': key ::'],
    },
    // 2
    {
      descr: 'attr; value no key; no crash',
      mkdn: ':: value\n',
      passthrough: [':: value'],
    },
    // 3
    {
      descr: 'attr; unclosed wiki list; no crash',
      mkdn: ': key :: [[\n',
      // caml builds the attrbox; the unclosed wiki value survives as a string span.
      passthrough: ['key', '[['],
    },
    // 4
    {
      descr: 'attr; absurdly long value; no crash; completes',
      // mild ReDoS smoke -- must complete within mocha's default timeout.
      mkdn: ': key :: ' + 'a'.repeat(10000) + '\n',
    },
    // 5
    {
      descr: 'attr; html-significant chars; no crash; escaping not asserted',
      // escaping deliberately NOT asserted -- only that the render path survives.
      mkdn: ': key :: <script>alert(1)</script>\n',
    },
    // 6
    {
      descr: 'attr; quoted key and value; no crash',
      mkdn: ': "key" :: \'value\'\n',
      passthrough: ['"key"', '\'value\''],
    },
    // 7
    {
      descr: 'attr; bare markers; no crash',
      mkdn: ':\n::\n: :: :\n',
      passthrough: [':'],
    },
    // 8
    {
      descr: 'mixed; interrupted syntax mid-document; no crash',
      mkdn: 'some prose\n: key :: value\n: broken ::\nmore prose\n',
      // the valid line builds an attrbox; surrounding prose + the broken line pass through.
      passthrough: ['key', 'value', 'some prose', 'more prose', ': broken ::'],
    },
  ]);

});
