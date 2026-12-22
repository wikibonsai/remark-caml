import assert from 'node:assert/strict';
import { Processor } from 'unified';

// the wikirefs sibling is injected here (not imported in setup.ts) so caml's suite stays
// loadable without it. This whole file is excluded from the run when remark-wikirefs isn't
// installed — see .mocharc.cjs (which require.resolve-gates on the sibling).
import * as wikirefsPlugin from '@wikibonsai/remark-wikirefs';
import { camlCases } from '@wikibonsai/caml-spec';
import type { WikiRefTestCase } from '@wikibonsai/wikirefs-spec';
import { wikiMixedCases } from '@wikibonsai/wikirefs-spec';

import { buildProcessor, run } from '../setup';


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
    assert.ok(html.includes('<a class="attr wiki"'),
      'wiki value resolved by wikirefs (clean anchor; the key rides the dt)');
    assert.ok(html.includes('<dt class="key__attrtype">'), 'caml key__ dt (the joint-case rule)');
    assert.ok(html.includes('title a'), 'resolved link text');
  });

  // raw html is text in both syntax extensions: a tag line above the attr escapes, the attr
  // still parses, and the hand-off still resolves its wiki value
  it('hand-off: a tag line above the attr reads as text and the wiki value still resolves', () => {
    const processor: Processor = buildProcessor({}, wikirefsPlugin.remarkWikiRefs);
    const mkdn: string = '<tag>\n'
                       +   ': k :: [[fname-a]]\n';
    const html: string = String(processor.processSync(mkdn));
    assert.ok(html.includes('<p>&#x3C;tag></p>'), 'the tag renders as escaped text');
    assert.ok(html.includes('<dt class="key__k">'), 'caml still claims the attr');
    assert.ok(html.includes('<a class="attr wiki"'), 'wiki value resolved by wikirefs');
  });

  describe('render; mkdn -> html (caml + wikirefs)', () => {

    run(
      'camlCases (caml owns attrbox; wikirefs stands down for primitives)',
      camlCases,
      undefined,
      wikirefsPlugin.remarkWikiRefs,
    );

  });

  // the caml<->wikiref handoff via the attrbox-data PAYLOAD — the remark-family mirror of
  // lezer-caml's addAttr spec-conformance. html-independent on purpose: the handoff's
  // wikilink html can't render under the yarn-linked sibling (the SCOPE note above).
  // wikirefs-spec's wikiMixedCases 'fall-through; wikiattr -> wikilink' rows are attr-SHAPED
  // values that caml must DECLINE so the line demotes to a typed inline wikilink — so caml
  // must emit NO attrbox-data for any of them. footnote rows are excluded (a wikiref-render
  // concern covered in the wikirefs parsers), as are `caml: false` rows (a wikirefs-ALONE
  // reading). This pins caml's half of the handoff: hands these lines off, keeps no attr.
  describe(
    'caml<->wikiref handoff (attrbox-data payload; non-bare values demote, caml yields no attr)',
    () => {

      function actualPairs(mkdn: string): [string, string][] {
        const processor: Processor = buildProcessor({}, wikirefsPlugin.remarkWikiRefs);
        const tree: any = processor.parse(mkdn);
        const pairs: [string, string][] = [];
        (function walk(node: any): void {
          if (node.type === 'attrbox-data' && node.data?.items) {
            for (const [key, items] of Object.entries(node.data.items as Record<string, any[]>)) {
              for (const item of items) {
                pairs.push([key, String(item.string ?? item.value).replace(/\n+$/, '')]);
              }
            }
          }
          (node.children || []).forEach(walk);
        })(tree);
        return pairs;
      }

      const handoffCases: WikiRefTestCase[] =
        wikiMixedCases
          .filter((tc: WikiRefTestCase) => tc.descr.includes('fall-through; wikiattr -> wikilink'))
          .filter((tc: WikiRefTestCase) => !tc.descr.includes('footnote'))
          .filter((tc: WikiRefTestCase) => tc.caml !== false);

      for (const testcase of handoffCases) {
        it(testcase.descr, () => {
          assert.deepStrictEqual(actualPairs(testcase.mkdn), []);
        });
      }

    },
  );

});
