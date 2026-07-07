import assert from 'node:assert/strict';

import { Processor, unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';

import { remarkCaml } from '../src';


// standalone: remark-wikirefs is NOT co-registered. caml does NOT resolve wikirefs —
// a wiki-valued attribute renders as a plain string span (the 'string' type class)
// showing the literal [[fname]]. (caml + wikirefs interop, where wikirefs upgrades
// these to links, is covered in remark-wikirefs.)
describe('caml standalone (no wikirefs) wiki attr values', () => {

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
      html.includes('<span class="attr string attrtype">[[fname-a]]</span>'),
      `expected a wiki string span, got:\n${html}`,
    );
    assert.ok(!/href=/.test(html), `expected no href, got:\n${html}`);
    assert.ok(!html.includes('data-wikiref'), 'expected no hand-off attribute');
  });

  it('ignores any resolvers passed to caml (caml never resolves wikirefs)', () => {
    const processor: Processor = unified()
      .use(remarkParse)
      .use(remarkCaml, { resolveHtmlHref: (f: string) => '/' + f, resolveHtmlText: (f: string) => f } as any)
      .use(remarkRehype)
      .use(rehypeStringify);
    const html: string = String(processor.processSync(':attrtype::[[fname-a]]\n'));
    assert.ok(
      html.includes('<span class="attr string attrtype">[[fname-a]]</span>'),
      `expected a wiki string span (resolvers ignored), got:\n${html}`,
    );
    assert.ok(!/href=/.test(html), 'no href even with resolvers');
  });

});
