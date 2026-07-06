import assert from 'node:assert/strict';

import { micromark } from 'micromark';

import type { CamlOptions } from '../src/util/types';
import { htmlCaml, syntaxCaml } from '../src';

import type { CamlTestCase } from 'caml-spec';
import { camlCases } from 'caml-spec';
// wiki-value resolvers come from the shared wikirefs-spec fixture data — a caml
// wiki attr value is a wikiref, resolved exactly the way wikirefs tests resolve.
import { makeMockOptsForRenderOnly } from 'wikirefs-spec';


let mockOpts: Partial<CamlOptions> = makeMockOptsForRenderOnly();

// micromark renders each CAML attr as a separate flow construct.
// - adjacent multi-attr tests: micromark doesn't merge attrboxes (remark does)
// - "after" adjacency tests: attrbox rendered inline, not prepended
function shouldSkip(descr: string): string | null {
  if (descr.includes('adjacent')) return 'multi-attr: micromark renders per-attr, not merged';
  if (descr.includes('next attr separate')) return 'multi-attr: micromark renders per-attr, not merged';
  return null;
}

function micromarkifyHtml(descr: string, html: string): string {
  if (descr.includes('; after')) {
    const attrboxRgx = /(<aside class="attrbox">[\s\S]*?<\/aside>\n)([\s\S]+)/;
    const match = attrboxRgx.exec(html);
    if (match) {
      return match[2] + match[1];
    }
  }
  return html;
}

function run(contextMsg: string, tests: CamlTestCase[]): void {
  context(contextMsg, () => {
    let i: number = 0;
    for(const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      const skipReason = shouldSkip(test.descr);
      if (skipReason) {
        it.skip(desc + ' (' + skipReason + ')');
        continue;
      }
      it(desc, () => {
        const mkdn: string = test.mkdn;
        const expdHTML: string = micromarkifyHtml(test.descr, test.html);
        const actlHTML: string = micromark(mkdn, {
          extensions: [syntaxCaml()],
          htmlExtensions: [htmlCaml(mockOpts)],
        } as any);
        assert.strictEqual(actlHTML.replace(/\n/g, ''), expdHTML.replace(/\n/g, ''));
      });
    }
  });
}

describe('micromark-extension-caml', () => {

  run('mkdn -> html', camlCases);
  it.skip('html -> mkdn; precision newlines');

});
