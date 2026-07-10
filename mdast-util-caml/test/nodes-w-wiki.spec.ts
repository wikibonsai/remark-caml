import assert from 'node:assert/strict';

import { fromMarkdown } from 'mdast-util-from-markdown';
import { syntaxCaml } from 'micromark-extension-caml';
import { syntaxWikiRefs } from 'micromark-extension-wikirefs';
import { fromMarkdownWikiRefs } from 'mdast-util-wikirefs';
import { makeMockOptsForRenderOnly } from 'wikirefs-spec';

import { fromMarkdownCaml } from '../src';


// caml + wikirefs mdast extensions co-registered — the mirror of mdast-util-wikirefs's
// nodes-w-caml, from the caml side. Tests that the two extensions produce their nodes
// side-by-side WITHOUT conflict: caml owns the `attrbox-data` node (its attr values carry
// resolved data via the shared resolver), wikirefs owns inline `wikilink` / `wikiembed`
// nodes.
//
// NOTE: the string-span -> resolved-anchor FLIP for a caml wiki ATTR value is a
// remark-LAYER concern (remark-wikirefs's tree transformer). At the mdast-util layer,
// caml's `initAttrBox` still emits a string span; the flip is authoritatively covered in
// remark-wikirefs's render-w-caml. So these tests assert coexistence + resolved data, not
// the flip.

describe('mdast-util-caml: caml + wikirefs (co-registered)', () => {

  const opts: any = makeMockOptsForRenderOnly();

  function parse(mkdn: string): any {
    return fromMarkdown(mkdn, {
      extensions: [syntaxCaml(), syntaxWikiRefs(opts)],
      mdastExtensions: [fromMarkdownCaml(opts), fromMarkdownWikiRefs(opts)],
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
    assert.strictEqual(box.data.items.attrtype[0].filename, 'fname-a', 'caml attr wiki value = fname-a');
    const link: any = find(tree, 'wikilink');
    assert.ok(link, 'wikirefs wikilink node present');
    assert.strictEqual(link.data.item.filename, 'fname-b', 'wikirefs inline link = fname-b');
  });

  it('caml attr wiki value carries resolved data (the anchor flip itself is a remark concern)', () => {
    const tree: any = parse(':attrtype::[[fname-a]]\n');
    const box: any = find(tree, 'attrbox-data');
    assert.strictEqual(box.data.items.attrtype[0].type, 'wiki', 'value typed as wiki');
    assert.ok(box.data.items.attrtype[0].htmlHref, 'wiki attr value carries a resolved htmlHref in its data');
  });

});
