import assert from 'node:assert/strict';
import { micromark } from 'micromark';

import { htmlCaml, syntaxCaml } from '../../src';


// raw html is text: the syntax extension disables micromark's htmlFlow and htmlText
// constructs, so a tag never opens an html block or an inline html span and the attr
// beside it parses (the caml index escapes code and math only).

/** a raw html case: markdown with a tag beside an attr, and the html it renders */
interface RawHtmlCase {
  mkdn: string;
  html: string;
}

/** micromark's names for the constructs that parse raw html */
const HTML_CONSTRUCTS: string[] = ['htmlFlow', 'htmlText'];

const testRender = (cse: RawHtmlCase): (() => void) => (): void => {
  const html: string = micromark(cse.mkdn, {
    extensions: [syntaxCaml()],
    htmlExtensions: [htmlCaml()],
  });
  assert.strictEqual(html, cse.html);
};

describe('micromark-caml: raw html', () => {

  context('a tag reads as text and the attr beside it parses', () => {

    it('tag line, attr below; the tag escapes and the attrbox renders', testRender({
      mkdn: '<tag>\n'
          + ': k :: v\n',
      html: '<p>&lt;tag&gt;</p>\n'
          + '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><span class="attr string">v</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('attr between div lines; both div lines escape and the attrbox renders', testRender({
      mkdn: '<div>\n'
          + ': k :: v\n'
          + '</div>\n',
      html: '<p>&lt;div&gt;</p>\n'
          + '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><span class="attr string">v</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n'
          + '<p>&lt;/div&gt;</p>\n',
    }));

  });

  context('the syntax extension disables the html constructs', () => {

    it('syntaxCaml', () => {
      const disabled: string[] | undefined = syntaxCaml().disable?.null;
      for (const name of HTML_CONSTRUCTS) {
        assert.ok(
          (disabled !== undefined) && disabled.includes(name),
          `expected '${name}' in disable.null, got ${JSON.stringify(disabled)}`,
        );
      }
    });

  });

});
