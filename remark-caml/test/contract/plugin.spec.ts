import assert from 'node:assert/strict';
import { Processor, unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import remarkStringify from 'remark-stringify';

import type * as camlExtension from '@wikibonsai/micromark-extension-caml';

import { remarkCaml } from '../../src';


// what a user of the remark plugin can expect: markdown in, the whole html (or markdown)
// out, with remark-caml registered on a unified pipeline.

interface HtmlCase {
  mkdn: string;
  opts?: camlExtension.CamlOptions;
  html: string;
}

interface MkdnCase {
  mkdn: string;
  opts: camlExtension.CamlOptions;
  out: string;
}

const testHtml = (cse: HtmlCase): (() => void) => (): void => {
  const processor: Processor = unified().use(remarkParse)
                                        .use(remarkCaml, cse.opts)
                                        .use(remarkRehype)
                                        .use(rehypeStringify);
  assert.strictEqual(String(processor.processSync(cse.mkdn)), cse.html);
};

const testMkdn = (cse: MkdnCase): (() => void) => (): void => {
  const processor: Processor = unified().use(remarkParse)
                                        .use(remarkCaml, cse.opts)
                                        .use(remarkStringify);
  assert.strictEqual(String(processor.processSync(cse.mkdn)), cse.out);
};

/** a plugin that registers its own micromark extension before remark-caml attaches */
function remarkOtherSyntax(this: Processor): void {
  const data: Record<string, unknown[]> = this.data() as Record<string, unknown[]>;
  data.micromarkExtensions = [{}];
}

describe('contract: remark-caml', () => {

  describe('success', () => {

    it('attrs collect into one attrbox at the top of the document', testHtml({
      mkdn: '# Title\n'
          + '\n'
          + 'prose\n'
          + '\n'
          + ': tags :: a, b\n'
          + ': k :: 1\n',
      html: '<aside class="attrbox">'
          +   '<dl>'
          +     '<div class="attr-item">'
          +       '<dt class="key__tags">'
          +         'tags'
          +       '</dt>'
          +       '<dd>'
          +         '<span class="attr string">'
          +           'a'
          +         '</span>'
          +       '</dd>'
          +       '<dd>'
          +         '<span class="attr string">'
          +           'b'
          +         '</span>'
          +       '</dd>'
          +     '</div>'
          +     '<div class="attr-item">'
          +       '<dt class="key__k">'
          +         'k'
          +       '</dt>'
          +       '<dd>'
          +         '<span class="attr int">'
          +           '1'
          +         '</span>'
          +       '</dd>'
          +     '</div>'
          +   '</dl>'
          + '</aside>\n'
          + '<h1>Title</h1>\n'
          + '<p>prose</p>',
    }));

    it('a repeated key merges its values under one key', testHtml({
      mkdn: ':k::a\n'
          + '\n'
          + ':k::b\n',
      html: '<aside class="attrbox">'
          +   '<dl>'
          +     '<div class="attr-item">'
          +       '<dt class="key__k">'
          +         'k'
          +       '</dt>'
          +       '<dd>'
          +         '<span class="attr string">'
          +           'a'
          +         '</span>'
          +       '</dd>'
          +       '<dd>'
          +         '<span class="attr string">'
          +           'b'
          +         '</span>'
          +       '</dd>'
          +     '</div>'
          +   '</dl>'
          + '</aside>',
    }));

    it('custom css names replace the default classes', testHtml({
      mkdn: ':k::v\n',
      opts: { attrs: {}, cssNames: { attrbox: 'ab', attrItem: 'ai', key: 'k-', attr: 'at' } },
      html:
        '<aside class="ab"><dl><div class="ai"><dt class="k-k">k</dt><dd><span class="at string">v</span></dd></div></dl></aside>',
    }));

    it('render off leaves an empty div where the attr was', testHtml({
      mkdn: ':k::v\n',
      opts: { attrs: { render: false }, cssNames: {} },
      html: '<div></div>',
    }));

    it('render off round trips the attr to markdown', testMkdn({
      mkdn: ':k::v\n',
      opts: { attrs: { render: false }, cssNames: {} },
      out: ':k::v\n',
    }));

    it('render off with markdown options serializes a padded comma list', testMkdn({
      mkdn: ':tags::a, b\n',
      opts: {
        attrs: { render: false, toMarkdown: { listKind: 'comma', format: 'pad' } },
        cssNames: {},
      },
      out: ': tags :: a, b\n',
    }));

  });

  describe('warn', () => {

    // the warning is one-shot per process, so this interaction test owns it
    it('attaching to a remark older than v13 warns once across two attaches', () => {
      const store: Record<string, unknown> = {};
      const oldRemark: unknown = {
        data: (): Record<string, unknown> => store,
        Parser: { prototype: { blockTokenizers: {} } },
      };
      const warnings: unknown[][] = [];
      const consoleWarn: typeof console.warn = console.warn;
      console.warn = (...args: unknown[]): void => { warnings.push(args); };
      try {
        remarkCaml.call(oldRemark);
        remarkCaml.call(oldRemark);
      } finally {
        console.warn = consoleWarn;
      }
      assert.deepStrictEqual(
        warnings,
        [['[remark-caml] Warning: please upgrade to remark 13 to use this plugin']],
      );
    });

  });

  describe('error', () => {

    it('a line with no key renders as a paragraph', testHtml({
      mkdn: ':: value\n',
      html: '<p>:: value</p>',
    }));

  });

  describe('edge', () => {

    it('empty markdown renders nothing', testHtml({
      mkdn: '',
      html: '',
    }));

    it('a document with no attrs renders no attrbox', testHtml({
      mkdn: 'prose only\n',
      html: '<p>prose only</p>',
    }));

    it('a wiki value renders as a string span without wikirefs', testHtml({
      mkdn: ':attrtype::[[fname-a]]\n',
      html: '<aside class="attrbox">'
          +   '<dl>'
          +     '<div class="attr-item">'
          +       '<dt class="key__attrtype">'
          +         'attrtype'
          +       '</dt>'
          +       '<dd>'
          +         '<span class="attr string">'
          +           '[[fname-a]]'
          +         '</span>'
          +       '</dd>'
          +     '</div>'
          +   '</dl>'
          + '</aside>',
    }));

    it('html-significant characters in a value are escaped', testHtml({
      mkdn: ':k::a <b> & c\n',
      html: '<aside class="attrbox">'
          +   '<dl>'
          +     '<div class="attr-item">'
          +       '<dt class="key__k">'
          +         'k'
          +       '</dt>'
          +       '<dd>'
          +         '<span class="attr string">'
          +           'a &#x3C;b> &#x26; c'
          +         '</span>'
          +       '</dd>'
          +     '</div>'
          +   '</dl>'
          + '</aside>',
    }));

    it('a block scalar keeps its line breaks and inner indents', testHtml({
      mkdn: ': k :: |\n'
          + '  line a\n'
          + '    line b\n',
      html: '<aside class="attrbox">'
          +   '<dl>'
          +     '<div class="attr-item">'
          +       '<dt class="key__k">'
          +         'k'
          +       '</dt>'
          +       '<dd>'
          +         '<span class="attr string">'
          +           'line a'
          +           '<br>'
          +           '  line b'
          +           '<br>'
          +         '</span>'
          +       '</dd>'
          +     '</div>'
          +   '</dl>'
          + '</aside>',
    }));

    it('a plugin registered before remark-caml keeps its syntax and caml still parses', () => {
      const processor: Processor = unified().use(remarkParse)
                                            .use(remarkOtherSyntax)
                                            .use(remarkCaml)
                                            .use(remarkRehype)
                                            .use(rehypeStringify);
      const html: string = String(processor.processSync(':k::v\n'));
      assert.strictEqual(html, '<aside class="attrbox">'
                             +   '<dl>'
                             +     '<div class="attr-item">'
                             +       '<dt class="key__k">'
                             +         'k'
                             +       '</dt>'
                             +       '<dd>'
                             +         '<span class="attr string">'
                             +           'v'
                             +         '</span>'
                             +       '</dd>'
                             +     '</div>'
                             +   '</dl>'
                             + '</aside>');
      assert.strictEqual((processor.data('micromarkExtensions') as unknown[]).length, 2);
    });

  });

});
