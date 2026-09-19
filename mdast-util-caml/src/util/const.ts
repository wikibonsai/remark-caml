// mdast-util-caml's OWN vocab consts (mdast node types; a co-registered remark-wikirefs
// selects attr-wiki spans by `node.type` in the enrich hand-off). Kept local so this
// package needs no runtime dep on kernel-contract — test/kernel-conform (kernel-contract
// = devDep only) asserts these align with the kernel spec.

export const WIKI = {
  ATTR : 'wikiattr',
} as const;
