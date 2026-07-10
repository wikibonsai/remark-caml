import assert from 'node:assert/strict';

import { defu } from 'defu';
import { Processor, unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';

import { remarkCaml } from '../src';
import { remarkWikiRefs } from 'remark-wikirefs';

import { makeMockOptsForRenderOnly } from 'wikirefs-spec';


// shared render-test setup for BOTH render-wo-wiki (caml alone) and render-w-wiki
// (caml + wikirefs co-registered). the two suites differ ONLY in whether remarkWikiRefs
// is added to the pipeline (AFTER remarkCaml — caml builds the attrbox, wikirefs
// resolves the wiki VALUES). shared here.

// a minimal case shape (camlCases / camlWithoutWikiRefsCases / wikiAttrCases all match).
export interface RenderCase {
  descr: string;
  mkdn: string;
  html: string;
  opts?: any;
}

// build a unified caml render pipeline. withWiki co-registers remarkWikiRefs, which
// upgrades caml's wiki-valued string spans into resolved links (the hand-off).
export function buildProcessor(testOpts: any, withWiki: boolean = false): Processor {
  const opts: any = defu(testOpts || {}, makeMockOptsForRenderOnly());
  /* eslint-disable indent */
  let p: Processor = unified().use(remarkParse)
                             .use(remarkCaml, opts);
  if (withWiki) {
    p = p.use(remarkWikiRefs, opts);
  }
  p = p.use(remarkRehype)
       .use(rehypeStringify);
  /* eslint-enable indent */
  return p;
}

// remark preserves leading whitespace after <br> using   (non-breaking space) via
// hChildren in the mdast-util-caml attrbox builder. Convert the spec's regular spaces
// after <br> to   to match. (no-op for cases without a <span> + <br>.)
export function remarkifyHtml(html: string): string {
  return html.replace(
    /(<span[^>]*>)([\s\S]*?)(<\/span>)/g,
    (match: string, open: string, content: string, close: string) => {
      const withNbsp: string = content.replace(/<br>( +)/g,
        (m: string, spaces: string) => '<br>' + ' '.repeat(spaces.length),
      );
      return open + withNbsp + close;
    },
  );
}

// iterate cases, render, assert. `overrides` (descr -> html) supplies per-suite expected
// html for cases that diverge between the wo/w-wiki contexts (applied at assert-time so
// the shared case objects are never mutated).
export function run(contextMsg: string, tests: RenderCase[], overrides?: Record<string, string>, withWiki: boolean = false): void {
  context(contextMsg, () => {
    let i: number = 0;
    for(const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      it(desc, () => {
        const processor: Processor = buildProcessor(test.opts, withWiki);
        const actlHtml: string = String(processor.processSync(test.mkdn));
        const expdHtml: string = (overrides && (test.descr in overrides)) ? overrides[test.descr] : remarkifyHtml(test.html);
        assert.strictEqual(
          actlHtml.replace(/\n/g, '').replace(/<div>\s*<\/div>/g, ''),
          expdHtml.replace(/\n/g, ''),
        );
      });
    }
  });
}
