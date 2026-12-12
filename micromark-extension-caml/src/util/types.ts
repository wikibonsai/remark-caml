/** option and attr data types for the micromark-extension-caml syntax and html extensions */

// option types

/** the css class names the html output uses */
export interface OptCssNames {
  attr: string;
  attrbox: string;
  attrItem: string;
  key: string;       // the <dt> class PREFIX (prepended to the key slug)
  // [[wikiattrs]]-related
  invalid: string;
  wiki: string;
  // types
  reftype: string;
  doctype: string;
}

/** css class name overrides: any OptCssNames name, each optional; an unset one keeps its default */
export interface OptCssNameOverrides {
  attr?: string;
  attrbox?: string;
  attrItem?: string;
  key?: string;
  // [[wikiattrs]]-related
  invalid?: string;
  wiki?: string;
  // types
  reftype?: string;
  doctype?: string;
}

/** attr options: `render: false` skips the attrbox html */
export interface OptAttr {
  render: boolean;
}

/** attr overrides: any OptAttr field, each optional */
export interface OptAttrOverrides {
  render?: boolean;
}

/** the markdown format attrs serialize to */
export interface OptToMarkdown {
  format:  'none' | 'pad';// | 'pretty';   // whitespace formatting type
  listKind:  'comma' | 'mkdn';
  prefixed: boolean;                       // colon ':' prefix before linktype text for attr wikilinks
}

/** markdown format overrides: any OptToMarkdown field, each optional */
export interface OptToMarkdownOverrides {
  format?: 'none' | 'pad';
  listKind?: 'comma' | 'mkdn';
  prefixed?: boolean;
}

// 'mdast-toMarkdown'
export interface OptAttrToMkdn extends OptAttr {
  toMarkdown: OptToMarkdownOverrides;
}

/** attr overrides with the markdown format: any OptAttrToMkdn field, each optional */
export interface OptAttrToMkdnOverrides extends OptAttrOverrides {
  toMarkdown?: OptToMarkdownOverrides;
}

/** the options the syntax and html extensions take */
export interface CamlOptions {
  attrs: OptAttrOverrides | OptAttrToMkdnOverrides;
  cssNames: OptCssNameOverrides;
  /**
   * wiki value rendering — reuse the wikirefs plugin's resolvers when co-installed;
   * default to micromark-extension-wikirefs' own default resolvers
   */
  resolveHtmlHref?: (fname: string) => string | undefined;
  resolveHtmlText?: (fname: string) => string | undefined;
  resolveDocType?: (fname: string) => string | undefined;
  baseUrl?: string;
}

/** the options every entry point takes: any CamlOptions field, each optional */
export interface CamlOptionOverrides {
  attrs?: OptAttrOverrides | OptAttrToMkdnOverrides;
  cssNames?: OptCssNameOverrides;
  resolveHtmlHref?: (fname: string) => string | undefined;
  resolveHtmlText?: (fname: string) => string | undefined;
  resolveDocType?: (fname: string) => string | undefined;
  baseUrl?: string;
}

// required options

/** the required syntax options: `attrs.render` */
export interface ReqSyntaxOpts {
  attrs: {
    render: boolean;
  };
}

/** the required html options: `attrs.render` and every css class name */
export interface ReqHtmlOpts {
  attrs: {
    render: boolean;
  };
  cssNames: OptCssNames;
}

// construct data types
// (for html and ast)

/** each attr key's values: primitives and wiki refs */
export type AttrData = {
  [key: string]: (AttrDataPrimitive | WikiAttrData)[];
};

// same in remark-wikilinks
// todo: link
export interface AttrDataItem {
  type: string,
}

// AttrItemPrimitive === CamlValData from 'caml'
export interface AttrDataPrimitive extends AttrDataItem {
  type: string;
  string: string,
  value: null | boolean | number | bigint | Date | string, // | NaN
}

// todo: link to micromark-extension-wikirefs instance
// this interface is to help cut down on interdependencies between caml + wikirefs
export interface WikiAttrData extends AttrDataItem {
  type: 'wiki';
  doctype: string;
  filename: string;
  htmlHref: string;
  htmlText: string;
  baseUrl: string; // this is so remark-caml plugins can rebuild baseUrl + href
}
