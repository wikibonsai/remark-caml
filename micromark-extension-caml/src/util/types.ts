/** Option and attr data types for the micromark-extension-caml syntax and html extensions. */

// option types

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

export interface OptAttr {
  render: boolean;
}

export interface OptToMarkdown {
  format:  'none' | 'pad';// | 'pretty';   // whitespace formatting type
  listKind:  'comma' | 'mkdn';
  prefixed: boolean;                       // colon ':' prefix before linktype text for attr wikilinks
}

// 'mdast-toMarkdown'
export interface OptAttrToMkdn extends OptAttr {
  toMarkdown: Partial<OptToMarkdown>;
}

export interface CamlOptions {
  attrs: Partial<OptAttr | OptAttrToMkdn>;
  cssNames: Partial<OptCssNames>;
  // wiki value rendering — reuse the wikirefs plugin's resolvers when co-installed;
  // default to micromark-extension-wikirefs' own default resolvers.
  resolveHtmlHref?: (fname: string) => string | undefined;
  resolveHtmlText?: (fname: string) => string | undefined;
  resolveDocType?: (fname: string) => string | undefined;
  baseUrl?: string;
}

// required options

export interface ReqSyntaxOpts {
  attrs: {
    render: boolean;
  };
}

export interface ReqHtmlOpts {
  attrs: {
    render: boolean;
  };
  cssNames: OptCssNames;
}

// construct data types
// (for html and ast)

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
