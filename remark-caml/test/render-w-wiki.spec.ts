import assert from 'node:assert/strict';

import { Processor } from 'unified';

import { camlCases } from 'caml-spec';

import { buildProcessor, run } from './setup';


// caml + wikirefs co-registered — the mirror of remark-wikirefs's render-w-caml, from the
// caml side. caml OWNS the attrbox; wikirefs RESOLVES the wiki VALUES (the hand-off). Runs
// camlCases (caml primitives — same attrbox output as caml-alone, doubling as a wikirefs
// stand-down regression) + a hand-off smoke test (a wiki-valued attr resolves to a link).
//
// SCOPE: the full wikiAttrCases dual (every wikiattr edge case through caml + wikirefs) is
// authoritatively covered in remark-wikirefs's render-w-caml (green). It is NOT re-run here:
// in this dev/yarn-link context, remark-wikirefs's inline-wikilink rendering (needed by the
// "not an attr -> wikilink" wikiattr cases) resolves to empty because its mdast-util-wikirefs
// toHast handlers don't resolve through the link from remark-caml — a link artifact, not a
// code bug (those cases pass in remark-wikirefs's own suite, and astro validates real render).
// See _roadmap/design--caml-fixes.md.

describe('remark-caml: caml + wikirefs', () => {

  it('hand-off: wikirefs resolves a caml wiki value (single attrbox, wiki value resolved)', () => {
    const processor: Processor = buildProcessor({}, true);
    const html: string = String(processor.processSync(':attrtype::[[fname-a]]\n'));
    assert.strictEqual((html.match(/<aside class="attrbox">/g) || []).length, 1, 'exactly one attrbox (no double)');
    assert.ok(html.includes('<a class="attr wiki reftype__attrtype"'), 'wiki value resolved by wikirefs');
    assert.ok(html.includes('title a'), 'resolved link text');
  });

  describe('render; mkdn -> html (caml + wikirefs)', () => {

    run('camlCases (caml owns attrbox; wikirefs stands down for primitives)', camlCases, undefined, true);

  });

});
