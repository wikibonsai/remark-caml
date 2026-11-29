/** micromark-extension-caml: the caml syntax and html extensions plus their option types. */
export { syntaxCaml } from './lib/syntax';
export { htmlCaml } from './lib/html';

/**********************************************/
/*** !!! types need to be exported last !!! ***/
/**********************************************/
// ...because 'type' will be applied to other exports otherwise
// (not sure why...)

export type {
  AttrData,
  AttrDataItem,
  AttrDataPrimitive,
  CamlOptions,
  OptAttr,
  OptAttrToMkdn,
  OptCssNames,
  OptToMarkdown,
  ReqHtmlOpts,
  ReqSyntaxOpts,
  WikiAttrData,
} from './util/types';
