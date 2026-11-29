/**
 * mdast-util-caml's own vocab consts: the mdast node type a co-registered remark-wikirefs
 * selects attr-wiki spans by (`node.type`) in the enrich hand-off. Kept local so the
 * package needs no runtime dep on kernel-contract; test/kernel-conform asserts they align
 * with it.
 */
export const WIKI: { readonly ATTR: 'wikiattr' } = {
  ATTR : 'wikiattr',
};
