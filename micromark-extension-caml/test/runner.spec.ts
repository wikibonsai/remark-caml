import assert from 'node:assert/strict';

import { micromark } from 'micromark';

import type { CamlOptions } from '../src/util/types';
import { htmlCaml, syntaxCaml } from '../src';

import type { CamlTestCase } from 'caml-spec';
import { camlCases } from 'caml-spec';


let mockOpts: Partial<CamlOptions>;

// micromark renders the attrbox inline where the CAML appears in the source,
// while higher-level parsers (markdown-it, marked, remark) prepend it to the top.
// For "after" adjacency cases, swap the attrbox and preceding construct.
function micromarkifyHtml(descr: string, html: string): string {
  if (descr.includes('; after')) {
    // spec: <attrbox>...<other>  →  micromark: <other>...<attrbox>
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
      it(desc, () => {
        const mkdn: string = test.mkdn;
        const expdHTML: string = micromarkifyHtml(test.descr, test.html);
        const actlHTML: string = micromark(mkdn, {
          extensions: [syntaxCaml()],
          htmlExtensions: [htmlCaml(mockOpts)],
        });
        assert.strictEqual(actlHTML.replace(/\n/g, ''), expdHTML.replace(/\n/g, ''));
      });
    }
  });
}

describe('micromark-extension-caml', () => {

  run('mkdn -> html', camlCases);
  it.skip('html -> mkdn; precision newlines');

});
