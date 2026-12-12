import assert from 'node:assert/strict';
import { micromark } from 'micromark';

import * as caml from '@wikibonsai/caml';
import type { CamlTestCase } from '@wikibonsai/caml-spec';
import { camlCases } from '@wikibonsai/caml-spec';
// wiki-value resolvers come from the shared wikirefs-spec fixture data — a caml
// wiki attr value is a wikiref, resolved exactly the way wikirefs tests resolve.
import type { WikiRefTestCase } from '@wikibonsai/wikirefs-spec';
import { makeMockOptsForRenderOnly, wikiMixedCases } from '@wikibonsai/wikirefs-spec';

import type { CamlOptions } from '../../src/util/types';
import { htmlCaml, syntaxCaml } from '../../src';


const mockOpts: Partial<CamlOptions> = makeMockOptsForRenderOnly();

// htmlCaml is the STANDALONE, streaming mkdn -> html compiler: it renders each caml attr
// as its own attrbox, in place. attrbox COLLECTION -- merging adjacent attrs into one
// attrbox and hoisting it to the document top -- is a tree-level operation that lives in
// mdast-util-caml; the full remark-caml pipeline does it and passes these rows. This
// standalone compiler does not and will not (a syntax extension never sees the whole
// document), so those rows are OUT OF SCOPE here: skipped with a reason, not asserted.
// We do NOT transform the expected html to match the in-place output -- that would
// fake-pass and bless the broken behavior as correct.
//   - hoist: an attr after a block construct should hoist to the top; renders in place.
//   - merge: adjacent attrs should form one attrbox; each renders its own.
//   - key merge: repeated keys should merge into one list; each renders its own.
/** reads a row's expected html against the attrs caml's scan finds in its mkdn */
function shouldSkip(test: CamlTestCase): string | null {
  const attrs: caml.CamlScanResult[] = caml.scan(test.mkdn);
  const boxCount: number = test.html.split('<aside class="attrbox">').length - 1;
  const itemCount: number = test.html.split('class="attr-item"').length - 1;
  // an expected html with no attrbox gathers no attrs
  if ((attrs.length === 0) || (boxCount === 0)) {
    return null;
  }
  const firstKeyStart: number = Math.min(...attrs.map(
    (attr: caml.CamlScanResult): number => attr.key.start,
  ));
  const textBefore: string = test.mkdn.slice(0, test.mkdn.lastIndexOf('\n', firstKeyStart) + 1);
  if (test.html.startsWith('<aside class="attrbox">') && (textBefore.trim() !== '')) {
    return 'OUT OF SCOPE: attrs hoist to the document top at the tree level; '
         + 'the standalone compiler renders each attr in place (remark-caml covers this row)';
  }
  if (itemCount < attrs.length) {
    return 'OUT OF SCOPE: a repeated key merges into one list across the document; '
         + 'the standalone compiler renders each attr as it streams (remark-caml covers this row)';
  }
  if (boxCount < attrs.length) {
    return 'OUT OF SCOPE: adjacent attrs merge into one attrbox at the tree level; '
         + 'the standalone compiler renders each attr as it streams (remark-caml covers this row)';
  }
  return null;
}

/**
 * void elements: the spec pins the html5 form (`<hr>`); micromark's compiler self-closes
 * (`<hr />`). same output, different serialization -- collapse the self-close on both
 * sides before compare (only void tags self-close in this html). NOT a behavioral fake:
 * both forms are the identical thematic break
 */
function normalizeVoids(html: string): string {
  return html.replace(/\s*\/>/g, '>');
}

function run(contextMsg: string, tests: CamlTestCase[]): void {
  context(contextMsg, () => {

    let i: number = 0;
    for(const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      const skipReason: string | null = shouldSkip(test);
      if (skipReason) {
        it.skip(desc + ' (' + skipReason + ')');
        continue;
      }
      it(desc, () => {
        const mkdn: string = test.mkdn;
        const expdHTML: string = test.html;
        const actlHTML: string = micromark(mkdn, {
          extensions: [syntaxCaml()],
          htmlExtensions: [htmlCaml(mockOpts)],
        } as any);
        assert.strictEqual(
          normalizeVoids(actlHTML.replace(/\n/g, '')),
          normalizeVoids(expdHTML.replace(/\n/g, '')),
        );
      });
    }

  });
}

describe('micromark-extension-caml', () => {

  run('mkdn -> html', camlCases);
  it.skip('html -> mkdn; precision newlines');

});

// a wikiref VALUE carrying a #header or |label demotes the line to a typed inline
// wikilink (per wikirefs-spec), NOT a caml attr — so it must NOT render an attrbox.
// NB: the FULL handoff classification (incl. trailing-content demotions + invalid-'[['
// stays-attr) is pinned by camlWikiParseCases in remark-caml's spec conformance
// (remark-caml/test/render-w-wiki.spec.ts), which runs this tokenizer.
describe('micromark-extension-caml: header/label demotes to a typed wikilink (no attrbox)', () => {

  const render = (mkdn: string): string => micromark(mkdn, {
    extensions: [syntaxCaml()],
    htmlExtensions: [htmlCaml(mockOpts)],
  } as any);

  interface AttrboxParams {
    mkdn: string;
    attrbox: boolean; // whether the rendered html carries an attrbox
  }

  const testAttrbox = (params: AttrboxParams): (() => void) => (): void => {
    assert.strictEqual(render(params.mkdn).includes('attrbox'), params.attrbox);
  };

  it('a |label ref value renders no attrbox', testAttrbox({
    mkdn: ':test::[[a|b]]\n',
    attrbox: false,
  }));

  it('a #header ref value renders no attrbox', testAttrbox({
    mkdn: ':test::[[a#h]]\n',
    attrbox: false,
  }));

  it('a pure-ref value STILL renders an attrbox (control)', testAttrbox({
    mkdn: ':test::[[a]]\n',
    attrbox: true,
  }));

});

// the shared SAME-LINE fall-through cases from wikirefs-spec (mixed.ts): an attr-shaped
// line that is actually a typed wikilink. the micromark tokenizer must decline each
// (render NO attrbox) so wikirefs owns the ref. Mirrors lezer-caml's w-wiki.spec.ts —
// same filter, same intent, asserted here via the rendered html (no attrbox). excluded:
// footnote rows (a gfm-render concern, covered in the wikirefs parsers), caml:false rows
// (caml legitimately eats them), and multi-line "link on a later line" rows (the empty
// `: key ::` is a separate key-only line, legitimately an in-progress attr).
describe(
  'micromark-extension-caml: same-line wikiattr -> wikilink fall-throughs (no attrbox)',
  () => {

    const render = (mkdn: string): string => micromark(mkdn, {
      extensions: [syntaxCaml()],
      htmlExtensions: [htmlCaml(mockOpts)],
    } as any);

    const declineCases: WikiRefTestCase[] = wikiMixedCases.filter(
      (tc) =>
        tc.descr.includes('fall-through; wikiattr -> wikilink')
        && !tc.descr.includes('footnote')
        && tc.caml !== false
        && !tc.mkdn.includes('\n\n'),
    );

    for (const tc of declineCases) {
      it(`declines (spec): ${tc.descr}`, () => {
        assert.ok(!render(tc.mkdn).includes('attrbox'));
      });
    }

  },
);
