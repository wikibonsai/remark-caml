import type * as Uni from 'unist';

import * as camlUtil from '@wikibonsai/mdast-util-caml';
import * as camlExtension from '@wikibonsai/micromark-extension-caml';

import { remarkV13Warning } from './warn';


export function remarkCaml(this: any, opts?: Partial<camlExtension.CamlOptions>) {
  const doRenderAttrBox: boolean = opts?.attrs?.render ?? true;
  const data = this.data();

  // warn for earlier versions
  remarkV13Warning(this);

  // enrich hand-off auto-detect (caml-wikiref-handoff): claim the attrbox on the
  // shared processor data so a co-registered remark-wikirefs stands down its own
  // attr-BLOCK parsing (it still resolves the wiki VALUES + handles links/embeds).
  // Requires remark-caml registered BEFORE remark-wikirefs (its attacher runs first).
  if (doRenderAttrBox) { data.attrBox = true; }

  add('micromarkExtensions', camlExtension.syntaxCaml(opts));
  add('fromMarkdownExtensions', camlUtil.fromMarkdownCaml(opts));
  add('toMarkdownExtensions', camlUtil.toMarkdownCaml(opts));

  function add(field: string, value: any) {
    if (data[field]) { data[field].push(value); }
    else { data[field] = [value]; }
  }

  // ref: https://github.com/remarkjs/remark-toc/blob/main/lib/index.js#L36
  return function (tree: Uni.Parent): void {
    if (doRenderAttrBox) {
      const attrbox: camlUtil.AttrBoxNode | undefined = camlUtil.initAttrBox(tree, opts);
      // place attrbox at the beginning of the tree content
      if (attrbox !== undefined) { tree.children.unshift(attrbox); }
    }
  };
}
