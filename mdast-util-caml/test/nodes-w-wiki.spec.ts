import assert from 'node:assert/strict';
import { fromMarkdown } from 'mdast-util-from-markdown';

import * as camlExtension from '@wikibonsai/micromark-extension-caml';
import * as wikirefsExtension from '@wikibonsai/micromark-extension-wikirefs';
import * as wikirefsUtil from '@wikibonsai/mdast-util-wikirefs';
import { makeMockOptsForRenderOnly } from '@wikibonsai/wikirefs-spec';

import { fromMarkdownCaml } from '../src';


// caml + wikirefs mdast extensions co-registered — the mirror of mdast-util-wikirefs's
// nodes-w-caml, from the caml side. Tests that the two extensions produce their nodes
// side-by-side WITHOUT conflict: caml owns the `attrbox-data` node (its attr values carry
// resolved data via the shared resolver), wikirefs owns inline `wikilink` / `wikiembed`
// nodes.
//
// NOTE: for a caml wiki ATTR value, wikirefs' co-registered mdast extension resolves the
// value into the full wiki shape (type 'wiki' + filename/htmlHref/htmlText) — since the
// wikirefs container port, this resolution lives on the `filename` field (previously the
// flow construct surfaced it as `value`). The remaining string-span -> resolved-anchor
// FLIP in the RENDERED attrbox is a remark-LAYER concern (remark-wikirefs's tree
// transformer), authoritatively covered in remark-wikirefs's render-w-caml. So these
// tests assert coexistence + resolved data, not the flip.

describe('caml + wikirefs (co-registered)', () => {

  const opts: any = makeMockOptsForRenderOnly();

  function parse(mkdn: string): any {
    return fromMarkdown(mkdn, {
      extensions: [camlExtension.syntaxCaml(), wikirefsExtension.syntaxWikiRefs(opts)],
      mdastExtensions: [fromMarkdownCaml(opts), wikirefsUtil.fromMarkdownWikiRefs(opts)],
    } as any);
  }

  function find(tree: any, type: string): any {
    let found: any;
    (function walk(n: any): void { if (n.type === type) { found = n; } (n.children || []).forEach(walk); })(tree);
    return found;
  }

  it('caml owns attrbox-data; wikirefs owns the inline wikilink (coexist, no conflict)', () => {
    const tree: any = parse(':attrtype::[[fname-a]]\n\n[[fname-b]]\n');
    const box: any = find(tree, 'attrbox-data');
    assert.ok(box, 'caml attrbox-data node present');
    // caml owns the whole attr line; wikirefs' co-registered mdast extension resolves the
    // value into the full wiki shape (type 'wiki' + resolved filename/htmlHref/htmlText).
    // the string-span -> resolved <a> flip in the RENDERED attrbox is wikirefs' job at the
    // remark transformer layer, so it is NOT applied at this raw mdast-util layer.
    assert.strictEqual(box.data.items.attrtype[0].type, 'wiki', 'caml attr value typed as wiki');
    assert.strictEqual(box.data.items.attrtype[0].filename, 'fname-a', 'caml attr wiki value resolves to fname-a');
    const link: any = find(tree, 'wikilink');
    assert.ok(link, 'wikirefs wikilink node present');
    assert.strictEqual(link.data.item.filename, 'fname-b', 'wikirefs inline link = fname-b');
  });

  it('caml attr wiki value carries resolved data (the anchor flip itself is a remark concern)', () => {
    const tree: any = parse(':attrtype::[[fname-a]]\n');
    const box: any = find(tree, 'attrbox-data');
    // resolved data at the mdast-util layer = type + resolved filename/htmlHref/htmlText,
    // populated by wikirefs' co-registered mdast extension. the string-span -> resolved <a>
    // FLIP in the rendered attrbox is applied by remark-wikirefs's tree transformer,
    // covered by remark-wikirefs's render-w-caml — not here.
    assert.strictEqual(box.data.items.attrtype[0].type, 'wiki', 'value typed as wiki');
    assert.strictEqual(box.data.items.attrtype[0].filename, 'fname-a', 'wiki attr value carries its resolved filename');
    assert.strictEqual(box.data.items.attrtype[0].htmlHref, '/tests/fixtures/fname-a', 'wiki attr value carries its resolved htmlHref');
  });

});
