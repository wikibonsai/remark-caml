/** mdast-util-caml: from/to-markdown extensions, the attrbox builder, and the caml node types. */
// some useful references:
// mdast-util-to-hast: https://github.com/syntax-tree/mdast-util-to-hast
// mdast             : https://github.com/syntax-tree/mdast
// hast              : https://github.com/syntax-tree/hast

export { initAttrBox } from './lib/attrbox';
export { fromMarkdownCaml } from './lib/fromMarkdown';
export { toMarkdownCaml } from './lib/toMarkdown';

/**********************************************/
/*** !!! types need to be exported last !!! ***/
/**********************************************/
// ...because 'type' will be applied to other exports otherwise
// (not sure why...)

export type {
  AttrBoxDataNode,
  AttrBoxListNode,
  AttrBoxNode,
  AttrGroupNode,
  AttrKeyNode,
  AttrValNode,
  PrimitiveAttrNode,
  WikiAttrNode,
} from './util/types';
