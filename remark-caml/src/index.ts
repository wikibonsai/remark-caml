/** remark-caml: the remark plugin that parses caml attrs and hoists them into one attrbox. */
import type * as Uni from 'unist';

import * as camlUtil from '@wikibonsai/mdast-util-caml';
import * as camlExtension from '@wikibonsai/micromark-extension-caml';

import { remarkV13Warning } from './warn';


/** remark plugin: parses caml attrs and hoists them into one attrbox at the top of the tree. */
export function remarkCaml(
  this: any,
  opts?: Partial<camlExtension.CamlOptions>,
): (tree: Uni.Parent) => void {
  const doRenderAttrBox: boolean = opts?.attrs?.render ?? true;
  const data: Record<string, any> = this.data();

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

  function add(field: string, value: any): void {
    if (data[field]) { data[field].push(value); }
    else { data[field] = [value]; }
  }

  // ref: https://github.com/remarkjs/remark-toc/blob/main/lib/index.js#L36
  return function (tree: Uni.Parent): void {
    if (doRenderAttrBox) {
      const attrbox: camlUtil.AttrBoxNode | undefined = camlUtil.initAttrBox(tree, opts);
      if (attrbox !== undefined) {
        // the attrbox now holds every attr: drop the in-place data nodes
        // (html renders them as empty divs)
        removeAttrBoxData(tree);
        // place attrbox at the beginning of the tree content
        tree.children.unshift(attrbox);
      }
    }
  };
}

function removeAttrBoxData(parent: Uni.Parent): void {
  parent.children = parent.children.filter((child: Uni.Node) => child.type !== 'attrbox-data');
  for (const child of parent.children) {
    if ('children' in child) { removeAttrBoxData(child as Uni.Parent); }
  }
}
