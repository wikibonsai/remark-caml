import assert from 'node:assert/strict';
import { Processor, unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import remarkStringify from 'remark-stringify';

import { camlCases, camlWikiNoParseCases } from '@wikibonsai/caml-spec';

import { remarkCaml } from '../../src';
import { visitNodeType } from '../../../mdast-util-caml/test/util/visit';
import { run } from '../setup';


// caml ALONE — no wikirefs. Runs camlCases (primitives → attrbox) + camlWikiNoParseCases
// (wiki values → plain string spans showing the literal [[fname]], since caml does not
// resolve wikirefs). Shares its render setup with render-w-wiki via ./setup.

describe('remark-caml: caml alone (no wikirefs)', () => {

  describe('render; mkdn -> html', () => {

    run('camlCases', camlCases);
    run('wiki attrs as string spans (no wikirefs)', camlWikiNoParseCases);

  });

  describe('wiki attr values (standalone)', () => {

    const render = (mkdn: string): string => {
      const processor: Processor = unified()
        .use(remarkParse)
        .use(remarkCaml)
        .use(remarkRehype)
        .use(rehypeStringify);
      return String(processor.processSync(mkdn));
    };

    it('renders a wiki attr value as a plain string span', () => {
      const html: string = render(':attrtype::[[fname-a]]\n');
      assert.ok(
        html.includes('<span class="attr string">[[fname-a]]</span>'),
        `expected a wiki string span, got:\n${html}`,
      );
      assert.ok(!/href=/.test(html), `expected no href, got:\n${html}`);
      assert.ok(!html.includes('data-wikiref'), 'expected no hand-off attribute');
    });

    it('ignores any resolvers passed to caml (caml never resolves wikirefs)', () => {
      const processor: Processor = unified()
        .use(remarkParse)
        .use(remarkCaml, {
          resolveHtmlHref: (f: string) => '/' + f,
          resolveHtmlText: (f: string) => f,
        } as any)
        .use(remarkRehype)
        .use(rehypeStringify);
      const html: string = String(processor.processSync(':attrtype::[[fname-a]]\n'));
      assert.ok(
        html.includes('<span class="attr string">[[fname-a]]</span>'),
        `expected a wiki string span (resolvers ignored), got:\n${html}`,
      );
      assert.ok(!/href=/.test(html), 'no href even with resolvers');
    });

  });

  describe('attrbox-data nodes', () => {

    it('render on; the attrbox replaces the in-place data nodes', () => {
      const processor: Processor = unified().use(remarkParse).use(remarkCaml);
      const tree: any = processor.runSync(processor.parse('prose\n'
                                                        + ': key :: value\n'
                                                        + 'more\n'));
      let found: boolean = false;
      visitNodeType(tree, 'attrbox-data', () => { found = true; });
      assert.strictEqual(found, false);
      assert.strictEqual(tree.children[0].type, 'attrbox');
    });

    it('render off; data nodes stay in place for the markdown round trip', () => {
      const processor: Processor = unified().use(remarkParse)
        .use(remarkCaml, { attrs: { render: false } }).use(remarkStringify);
      const mkdn: string = String(processor.processSync('prose\n'
                                                      + ': key :: value\n'
                                                      + 'more\n'));
      assert.strictEqual(mkdn, 'prose\n'
                             + '\n'
                             + ':key::value\n'
                             + '\n'
                             + '\n'
                             + 'more\n');
    });

  });

  describe('state management', () => {

    it('consecutive processSync calls should produce independent results', () => {
      const build = (): Processor =>
        unified().use(remarkParse).use(remarkCaml).use(remarkRehype).use(rehypeStringify);
      const processor1: Processor = build();
      const processor2: Processor = build();
      const html1: string = String(processor1.processSync(':title::First Document\n'));
      const html2: string = String(processor2.processSync(':author::Jane Doe\n'));

      assert.ok(
        html1.includes('<dt class="key__title">title</dt>'),
        'first output should contain "title" key',
      );
      assert.ok(html1.includes('First Document'), 'first output should contain "First Document"');
      assert.ok(!html1.includes('<dt>author</dt>'), 'first output should NOT contain "author" key');

      assert.ok(
        html2.includes('<dt class="key__author">author</dt>'),
        'second output should contain "author" key',
      );
      assert.ok(html2.includes('Jane Doe'), 'second output should contain "Jane Doe"');
      assert.ok(!html2.includes('<dt>title</dt>'), 'second output should NOT contain "title" key');
    });

    it('consecutive parse calls should produce independent ASTs', () => {
      const processor: Processor = unified().use(remarkParse).use(remarkCaml);
      const ast1: any = processor.parse(':color::blue\n');
      const ast2: any = processor.parse(':shape::circle\n');

      let found1: boolean = false;
      visitNodeType(ast1, 'attrbox-data', (node: any) => {
        found1 = true;
        assert.ok(node.data?.hName || node.data, 'ast1 attrbox node should have data');
      });
      let found2: boolean = false;
      visitNodeType(ast2, 'attrbox-data', (node: any) => {
        found2 = true;
        assert.ok(node.data?.hName || node.data, 'ast2 attrbox node should have data');
      });

      assert.ok(found1, 'ast1 should contain an attrbox-data node');
      assert.ok(found2, 'ast2 should contain an attrbox-data node');
    });

  });

});
