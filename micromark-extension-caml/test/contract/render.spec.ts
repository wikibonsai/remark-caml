import assert from 'node:assert/strict';
import { micromark } from 'micromark';

import type { CamlOptions } from '../../src';
import { htmlCaml, syntaxCaml } from '../../src';


// what a user of the micromark extension can expect: markdown in, the whole html out,
// with both extensions registered on micromark.

interface RenderCase {
  mkdn: string;
  opts?: CamlOptions;
  html: string;
}

const testRender = (cse: RenderCase): (() => void) => (): void => {
  const html: string = micromark(cse.mkdn, {
    extensions: [syntaxCaml()],
    htmlExtensions: [htmlCaml(cse.opts)],
  });
  assert.strictEqual(html, cse.html);
};

describe('contract: micromark-extension-caml renders each attr as an attrbox', () => {

  describe('success', () => {

    it('a prefixed attr renders an attrbox with its key and value', testRender({
      mkdn: ':title::Hello World\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__title">title</dt>\n'
          +       '<dd><span class="attr string">Hello World</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('an unprefixed attr renders the same attrbox as a prefixed one', testRender({
      mkdn: 'title::Hello World\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__title">title</dt>\n'
          +       '<dd><span class="attr string">Hello World</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a comma list renders one dd per value', testRender({
      mkdn: ':tags::a, b\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__tags">tags</dt>\n'
          +       '<dd><span class="attr string">a</span></dd>\n'
          +       '<dd><span class="attr string">b</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a markdown list renders one dd per bullet', testRender({
      mkdn: ':tags::\n'
          + '- a\n'
          + '- b\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__tags">tags</dt>\n'
          +       '<dd><span class="attr string">a</span></dd>\n'
          +       '<dd><span class="attr string">b</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('each value carries its resolved type as a class', testRender({
      mkdn: ':k::1, true, 2026-01-01\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><span class="attr int">1</span></dd>\n'
          +       '<dd><span class="attr bool">true</span></dd>\n'
          +       '<dd><span class="attr time">2026-01-01</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('custom css names replace the default classes', testRender({
      mkdn: ':key::value\n',
      opts: {
        attrs: {},
        cssNames: { attrbox: 'ab', attrItem: 'ai', key: 'k-', attr: 'at' },
      },
      html: '<aside class="ab">\n'
          +   '<dl>\n'
          +     '<div class="ai">\n'
          +       '<dt class="k-key">key</dt>\n'
          +       '<dd><span class="at string">value</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('render off renders nothing for the attr', testRender({
      mkdn: ':key::value\n',
      opts: { attrs: { render: false }, cssNames: {} },
      html: '',
    }));

  });

  describe('error', () => {

    it('a line with no key renders as a paragraph', testRender({
      mkdn: ':: value\n',
      html: '<p>:: value</p>\n',
    }));

    it('a wiki value with a label renders as a paragraph', testRender({
      mkdn: ':k::[[a|b]]\n',
      html: '<p>:k::[[a|b]]</p>\n',
    }));

    it('a wiki value with a header renders as a paragraph', testRender({
      mkdn: ':k::[[a#h]]\n',
      html: '<p>:k::[[a#h]]</p>\n',
    }));

    it('a bullet with no space after it ends the list and renders as a paragraph', testRender({
      mkdn: ':k::\n'
          + '- a\n'
          + '-b\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><span class="attr string">a</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n'
          + '<p>-b</p>\n',
    }));

  });

  describe('edge', () => {

    it('empty markdown renders nothing', testRender({
      mkdn: '',
      html: '',
    }));

    it('a key with no value renders a null value', testRender({
      mkdn: ':key::\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__key">key</dt>\n'
          +       '<dd><span class="attr null"></span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a key with spaces and capitals slugs its class and keeps its text', testRender({
      mkdn: ':My Key::v\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__my-key">My Key</dt>\n'
          +       '<dd><span class="attr string">v</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('html-significant characters in a value are escaped', testRender({
      mkdn: ':key::a <b> & "c"\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__key">key</dt>\n'
          +       '<dd><span class="attr string">a &lt;b&gt; &amp; &quot;c&quot;</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a block scalar renders its lines joined by br tags', testRender({
      mkdn: ': k :: |\n'
          + '  line a\n'
          + '  line b\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><span class="attr string">line a<br>line b<br></span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('an attr with no trailing newline still renders', testRender({
      mkdn: 'k::v',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><span class="attr string">v</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('an attr after prose renders in place after the paragraph', testRender({
      mkdn: 'prose\n'
          + '\n'
          + ': k :: v\n',
      html: '<p>prose</p>\n'
          + '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><span class="attr string">v</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a repeated key renders one attrbox per line', testRender({
      mkdn: ':k::a\n'
          + ':k::b\n',
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><span class="attr string">a</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n'
          + '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__k">k</dt>\n'
          +       '<dd><span class="attr string">b</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

    it('a wiki value renders as a string span even with wiki resolvers given', testRender({
      mkdn: ':attrtype::[[fname-a]]\n',
      opts: {
        attrs: {},
        cssNames: {},
        resolveHtmlHref: (fname: string): string => '/' + fname,
        resolveHtmlText: (fname: string): string => fname,
        resolveDocType: (): string => 'doc',
      },
      html: '<aside class="attrbox">\n'
          +   '<dl>\n'
          +     '<div class="attr-item">\n'
          +       '<dt class="key__attrtype">attrtype</dt>\n'
          +       '<dd><span class="attr string">[[fname-a]]</span></dd>\n'
          +     '</div>\n'
          +   '</dl>\n'
          + '</aside>\n',
    }));

  });

});
