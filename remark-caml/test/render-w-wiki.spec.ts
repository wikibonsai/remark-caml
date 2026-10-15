import assert from 'node:assert/strict';
import { Processor } from 'unified';

// the wikirefs sibling is injected here (not imported in setup.ts) so caml's suite stays
// loadable without it. This whole file is excluded from the run when remark-wikirefs isn't
// installed — see .mocharc.cjs (which require.resolve-gates on the sibling).
import * as wikirefsPlugin from '@wikibonsai/remark-wikirefs';
import type { CamlTestCase } from '@wikibonsai/caml-spec';
import { camlCases, camlWikiParseCases } from '@wikibonsai/caml-spec';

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

  // caml-spec conformance via the attrbox-data PAYLOAD — the remark-family mirror of
  // lezer-caml's addAttr spec-conformance. html-independent on purpose: the spec's
  // wiki-parse html can't render under the yarn-linked sibling (the SCOPE note above).
  // The payload pins the handoff CLASSIFICATION: camlWikiParseCases rows with attrs
  // (bare refs, ref-free primitives, invalid '[['-strings) must yield an attrbox with
  // those keys + raw item strings; 'malformed; ...not attr' rows (parse: {}) must yield
  // NO attrbox (the line demotes to a typed wikilink). The comparand is the RAW string,
  // not the wiki-typed value: at this layer caml keeps wiki values as raw '[[fname]]'
  // strings and hands the upgrade to wikirefs at render (see mdast-util-caml attrbox.ts).
  describe('caml-spec conformance (attrbox-data payload; camlWikiParseCases)', () => {

    interface ParseEntry { type: string; string: string; value: any; }

    // flatten to comparable [key, raw-string] pairs; trailing-newline fidelity is
    // caml-mkdn scanner trivia (see lezer-caml's spec-conformance), so values are clipped.
    const clip = (s: string): string => s.replace(/\n+$/, '');

    function expectedPairs(testcase: CamlTestCase): [string, string][] {
      const pairs: [string, string][] = [];
      const parse: Record<string, ParseEntry | ParseEntry[]> = testcase.data?.parse ?? {};
      for (const [key, entryOrList] of Object.entries(parse)) {
        const entries: ParseEntry[] = Array.isArray(entryOrList) ? entryOrList : [entryOrList];
        for (const entry of entries) {
          pairs.push([key, clip(String(entry.string))]);
        }
      }
      return pairs;
    }

    function actualPairs(mkdn: string): [string, string][] {
      const processor: Processor = buildProcessor({}, wikirefsPlugin.remarkWikiRefs);
      const tree: any = processor.parse(mkdn);
      const pairs: [string, string][] = [];
      (function walk(node: any): void {
        if (node.type === 'attrbox-data' && node.data?.items) {
          for (const [key, items] of Object.entries(node.data.items as Record<string, any[]>)) {
            for (const item of items) {
              pairs.push([key, clip(String(item.string ?? item.value))]);
            }
          }
        }
        (node.children || []).forEach(walk);
      })(tree);
      return pairs;
    }

    for (const testcase of camlWikiParseCases) {
      it(testcase.descr, () => {
        assert.deepStrictEqual(actualPairs(testcase.mkdn), expectedPairs(testcase));
      });
    }

  });

});
