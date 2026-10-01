import assert from 'node:assert/strict';

import { defu } from 'defu';
import { Processor, unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';

import { remarkCaml } from '../src';

import { makeMockOptsForRenderOnly } from '@wikibonsai/wikirefs-spec';


// shared render-test setup for BOTH render-wo-wiki (caml alone) and render-w-wiki
// (caml + wikirefs co-registered). the two suites differ ONLY in whether a wiki
// extension is added to the pipeline (AFTER remarkCaml — caml builds the attrbox,
// wikirefs resolves the wiki VALUES). shared here.
//
// NOTE: setup.ts does NOT import remark-wikirefs. The dual spec (render-w-wiki) injects
// it via the `wikiExt` param, so caml's suite stays loadable when the optional wikirefs
// sibling isn't installed — the dual spec is then excluded via .mocharc.cjs.

// a minimal case shape (camlCases / camlWikiNoParseCases / wikiAttrCases all match).
export interface RenderCase {
  descr: string;
  mkdn: string;
  html: string;
  opts?: any;
}

// build a unified caml render pipeline. Pass a wikiExt (remarkWikiRefs, injected by the
// dual spec) to co-register it AFTER remarkCaml — caml builds the attrbox, wikirefs
// upgrades caml's wiki-valued string spans into resolved links (the hand-off).
export function buildProcessor(testOpts: any, wikiExt?: any): Processor {
  const opts: any = defu(testOpts || {}, makeMockOptsForRenderOnly());
  /* eslint-disable indent */
  let p: Processor = unified().use(remarkParse)
                             .use(remarkCaml, opts);
  if (wikiExt) {
    p = p.use(wikiExt, opts);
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

// entity-form equivalence: rehype-stringify emits text-node quotes and `>` raw (safe
// in text position — hast still escapes `&`/`<`), while spec html pins the escaped
// named forms. Same decoded text either way. Scoped to quote + gt entities ONLY, so
// real escaping regressions (`&lt;` / `&amp;`) still fail the comparison.
function normalizeQuoteEntities(html: string): string {
  return html
    .replace(/&#39;|&#x27;/g, '\'')
    .replace(/&quot;|&#x22;/g, '"')
    .replace(/&gt;|&#x3E;/gi, '>');
}

// iterate cases, render, assert. `overrides` (descr -> html) supplies per-suite expected
// html for cases that diverge between the wo/w-wiki contexts (applied at assert-time so
// the shared case objects are never mutated).
export function run(contextMsg: string, tests: RenderCase[], overrides?: Record<string, string>, wikiExt?: any): void {
  context(contextMsg, () => {
    let i: number = 0;
    for(const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      it(desc, () => {
        const processor: Processor = buildProcessor(test.opts, wikiExt);
        const actlHtml: string = String(processor.processSync(test.mkdn));
        const expdHtml: string = (overrides && (test.descr in overrides)) ? overrides[test.descr] : remarkifyHtml(test.html);
        assert.strictEqual(
          normalizeQuoteEntities(actlHtml.replace(/\n/g, '').replace(/<div>\s*<\/div>/g, '')),
          normalizeQuoteEntities(expdHtml.replace(/\n/g, '')),
        );
      });
    }
  });
}
