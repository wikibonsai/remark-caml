import assert from 'node:assert/strict';
import { Processor } from 'unified';

// the wikirefs sibling is injected here (not imported in setup.ts) so caml's suite stays
// loadable without it. This whole file is excluded from the run when remark-wikirefs isn't
// installed — see .mocharc.cjs (which require.resolve-gates on the sibling).
import * as wikirefsPlugin from '@wikibonsai/remark-wikirefs';
import { camlCases } from '@wikibonsai/caml-spec';

import { buildProcessor, run } from './setup';


// caml + wikirefs co-registered, from the caml side. caml OWNS the attrbox; wikirefs
// RESOLVES the wiki VALUES (the hand-off). Runs camlCases (caml primitives — same attrbox
// output as caml-alone, doubling as a wikirefs stand-down regression) + a hand-off smoke
// test (a wiki-valued attr resolves to a link). These cover caml's actual contribution to
// the dual: it owns the attrbox and hands wiki values down to wikirefs to resolve.
//
// SCOPE: inline/body wikilink rendering (the "not an attr -> wikilink" cases) is NOT re-run
// here. It's authoritatively covered in remark-wikirefs's OWN suite. Under THIS repo's
// yarn-linked remark-wikirefs, inline wikilinks render empty — a duplicate-module-instance
// link artifact (the mdast-util-wikirefs toHast handler doesn't fire on nodes from the
// linked micromark instance). It reproduces with remark-wikirefs ALONE, so it's not
// caml-related; real installs + astro render correctly. See _roadmap/design--caml-fixes.md.

describe('remark-caml: caml + wikirefs', () => {

  it('hand-off: wikirefs resolves a caml wiki value (single attrbox, wiki value resolved)', () => {
    const processor: Processor = buildProcessor({}, wikirefsPlugin.remarkWikiRefs);
    const html: string = String(processor.processSync(':attrtype::[[fname-a]]\n'));
    assert.strictEqual((html.match(/<aside class="attrbox">/g) || []).length, 1, 'exactly one attrbox (no double)');
    assert.ok(html.includes('<a class="attr wiki"'), 'wiki value resolved by wikirefs (clean anchor -- the key rides the dt)');
    assert.ok(html.includes('<dt class="key__attrtype">'), 'caml key__ dt (the joint-case rule)');
    assert.ok(html.includes('title a'), 'resolved link text');
  });

  describe('render; mkdn -> html (caml + wikirefs)', () => {

    run('camlCases (caml owns attrbox; wikirefs stands down for primitives)', camlCases, undefined, wikirefsPlugin.remarkWikiRefs);

  });

});
