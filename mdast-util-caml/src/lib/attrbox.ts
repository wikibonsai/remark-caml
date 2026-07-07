import type {
  AttrData,
  AttrDataPrimitive,
  CamlOptions,
  OptCssNames,
} from 'micromark-extension-caml';
import type {
  AttrBoxNode,
  AttrBoxDataNode,
  AttrBoxTitleNode,
  AttrBoxListNode,
  AttrKeyNode,
  AttrValNode,
} from '../util/types';

import { defu } from 'defu';
import * as Uni from 'unist';
import { selectAll } from 'unist-util-select';

// required options
interface ReqOpts {
  attrs: {
    render: boolean;
    title: string;
  };
  cssNames: OptCssNames;
}

export function initAttrBox(tree: Uni.Node, opts?: Partial<CamlOptions>): AttrBoxNode | undefined {
  // opts
  const defaults: ReqOpts = {
    attrs: {
      render: true,
      title: 'Attributes',
    },
    cssNames: {
      attr: 'attr',
      attrbox: 'attrbox',
      attrItem: 'attr-item',
      // [[wikiattrs]]-related
      wiki: 'wiki',
      invalid: 'invalid',
      // types
      reftype: 'reftype__',
      doctype: 'doctype__',
    },
  };
  // defu(opts, defaults): user opts win, defaults fill gaps — parity with wikirefs
  const fullOpts: ReqOpts = defu(opts, defaults) as ReqOpts;

  // todo: should i be making node assertions...?
  //       https://github.com/syntax-tree/unist-util-is#isnode-test-index-parent-context
  // extract attr data nodes
  const attrDataNodes: AttrBoxDataNode[] = selectAll('attrbox-data', tree) as AttrBoxDataNode[];
  // extract attr data
  const attrData: any = attrDataNodes.reduce((acc: any, node: AttrBoxDataNode) => {
    Object.entries(node.data.items).forEach(([key, value]) => {
      if (acc[key]) {
        acc[key] = acc[key].concat(value);
      } else {
        acc[key] = value;
      }
    });
    return acc;
  }, {});
  // build attrbox and return
  return (Object.keys(attrData).length > 0)
    ? buildAttrBox(attrData, fullOpts)
    : undefined;
}

// html properties are meant to build an element like this:
// 
// <aside class='attrbox'>
//  <span class='attrbox-title'>Attributes</span>
//    <dl>
//      <dt>key</dt>
//        <dd><span class='attr type key'>val a</span></dd>
//        <dd><span class='attr type key'>val b</span></dd>
//        <dd><span class='attr type key'>val c</span></dd>
//        ...
//    </dl>
// </aside>

export function buildAttrBox(
  attrData: any,
  fullOpts: ReqOpts,
): AttrBoxNode | undefined {
  // init
  const attrbox: AttrBoxNode = {
    type: 'attrbox',
    children: [] as (AttrBoxTitleNode | AttrBoxListNode)[],
    data: {
      items: {} as AttrData,
      hName: 'aside',
      hProperties: {
        className: [ fullOpts.cssNames.attrbox ],
      },
    },
  };
  const attrBoxListNode: AttrBoxListNode = {
    type: 'attrbox-list',
    children: [] as (AttrKeyNode | AttrValNode)[],
    data: { hName: 'dl' },
  };
  // construct
  attrbox.children.push(attrBoxListNode);
  // if we have attr items, process them
  if (Object.keys(attrData).length > 0) {
    // copy item data
    attrbox.data.items = { ...attrData };
    // build item hProperties from item data
    for (const [attrtype, items] of Object.entries(attrData)) {
      // create a group node (<div>) to wrap each key + its values
      const groupNode: any = {
        type: 'attr-group',
        children: [] as (AttrKeyNode | AttrValNode)[],
        data: { hName: 'div', hProperties: { className: [ fullOpts.cssNames.attrItem ] } },
      };
      attrBoxListNode.children.push(groupNode);
      addAttrKey(groupNode, attrtype, fullOpts);
      for (const item of items as unknown as any) {
        if (item.type === 'wiki') {
          const o: any = fullOpts;
          const fname: string = item.filename !== undefined ? item.filename : String(item.value);
          // enrich hand-off (caml-wikiref-handoff): caml does NOT resolve wikirefs
          // itself. By default (no resolver, not pre-enriched) it emits an unresolved wiki
          // node carrying attr context; remark-wikirefs resolves the `data-wikiref`
          // marker in a later tree transformer. Resolvers live on wikirefs ONLY.
          if (!o.resolveHtmlHref && item.htmlHref === undefined) {
            addWikiAttrMarker(groupNode, attrtype, fname, fullOpts);
          } else {
            // legacy standalone resolution (resolver explicitly passed to caml, or a
            // co-registered plugin already enriched the item with filename/htmlHref).
            const resolveHtmlHref = o.resolveHtmlHref ?? defaultResolveHtmlHref;
            const resolveHtmlText = o.resolveHtmlText ?? defaultResolveHtmlText;
            const htmlHref: string | undefined = item.htmlHref !== undefined ? item.htmlHref : resolveHtmlHref(fname);
            addWikiAttrVal(groupNode, attrtype, {
              filename: fname,
              htmlHref,
              htmlText: item.htmlText !== undefined ? item.htmlText : (resolveHtmlText(fname) || fname),
              doctype: item.doctype !== undefined ? item.doctype : (o.resolveDocType ? (o.resolveDocType(fname) || '') : ''),
              baseUrl: item.baseUrl !== undefined ? item.baseUrl : (o.baseUrl || ''),
            }, fullOpts);
          }
        } else {
          // primitive values (from caml-mkdn resolve)
          addAttrVal(groupNode, attrtype, item, fullOpts);
        }
      }
    }
  }

  return attrbox;
}

export function addAttrKey(
  parent: AttrBoxNode | any,
  key: string | undefined,
  fullOpts: ReqOpts,
): void {
  const keyTxt: string | undefined = key ? key.trim() : undefined;
  const keyNode: AttrKeyNode = {
    type: 'attr-key',
    children: [{
      type: 'text',
      value: keyTxt ? keyTxt : 'key error',
    }],
    data: { hName: 'dt' },
  };
  // add to parent (attr-group div or attrbox-list)
  parent.children.push(keyNode);
}

export function addAttrVal(
  parent: AttrBoxNode | any,
  key: string | undefined,
  val: AttrDataPrimitive,
  fullOpts: ReqOpts,
): void {
  // For multi-line strings, display the resolved value (folded/literal processed)
  // For all other types, display the raw string
  const displayText: string = (val.string && val.string.includes('\n'))
    ? String(val.value)
    : val.string;
  // Build hast children for multi-line values: use <br> elements for newlines
  // and preserve leading whitespace with &nbsp; so rehype doesn't collapse it
  let hChildren: any[] | undefined;
  if (displayText.includes('\n')) {
    hChildren = [];
    const lines = displayText.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (i > 0) {
        hChildren.push({ type: 'element', tagName: 'br', properties: {}, children: [] });
      }
      if (lines[i].length > 0) {
        // replace leading spaces with &nbsp; to prevent HTML whitespace collapse
        const preserved = lines[i].replace(/^ +/, (spaces: string) =>
          Array(spaces.length).fill('\u00a0').join('')
        );
        hChildren.push({ type: 'text', value: preserved });
      }
    }
  }
  const valNode: AttrValNode = {
    type: 'attr-val',
    children: [
      {
        type: val.type,
        children: [{ type: 'text', value: displayText }],
        data: {
          hName: 'span',
          hProperties: {
            className: [
              fullOpts.cssNames.attr,
              val.type ? val.type.trim().toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '') : 'valtype-error',
              key ? key.trim().toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '') : 'key-error',
            ],
          },
          ...(hChildren ? { hChildren } : {}),
        },
      },
    ],
    data: { hName: 'dd' },
  };
  // add to parent (attr-group div or attrbox-list)
  parent.children.push(valNode);
}

// todo: link to mdast-util-wikirefs instance
// this interface is to help cut down on interdependencies between caml + wikirefs

// Default wiki-value resolvers, duplicated from micromark-extension-wikirefs so
// mdast-util-caml resolves wiki attr values standalone (mirrors html.ts). Media-ext
// handling omitted (attr values are note refs). Keep in sync with:
// https://github.com/wikibonsai/remark-wikirefs/blob/main/micromark-extension-wikirefs/src/util/defaults.ts
function defaultResolveHtmlHref(fname: string): string {
  return '/' + fname.trim().toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');
}
function defaultResolveHtmlText(fname: string): string {
  return fname.replace(/-/g, ' ');
}

// Duplicated from mdast-util-wikirefs' buildWikiAttrNode so mdast-util-caml stays
// standalone (no mdast-util-wikirefs dep). Builds the wikiattr <a> mdast node for a
// resolved wiki attr value. Keep the class/href contract in sync with:
// https://github.com/wikibonsai/remark-wikirefs/blob/main/mdast-util-wikirefs/src/lib/attrbox.ts
function buildWikiAttrNode(
  filename: string,
  attrtype: string | undefined,
  htmlHref: string | undefined,
  htmlText: string | undefined,
  doctype: string | undefined,
  baseUrl: string,
  cssNames: any,
): any {
  const slug = (s: string): string => s.trim().toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');
  // invalid — no href, keep the [[brackets]]
  if (!htmlHref) {
    return {
      type: 'wikiattr',
      children: [{ type: 'text', value: '[[' + filename + ']]' }],
      data: {
        hName: 'a',
        hProperties: { className: [cssNames.attr, cssNames.wiki, cssNames.invalid] },
      },
    };
  }
  // valid
  const className: string[] = [
    cssNames.attr,
    cssNames.wiki,
    attrtype ? cssNames.reftype + slug(attrtype) : cssNames.reftype + 'attrtype-error',
  ];
  if (doctype && doctype.length > 0) {
    className.push(cssNames.doctype + slug(doctype));
  }
  return {
    type: 'wikiattr',
    children: [{ type: 'text', value: htmlText ? htmlText : filename }],
    data: {
      hName: 'a',
      hProperties: {
        className,
        href: baseUrl + htmlHref,
        dataHref: baseUrl + htmlHref,
      },
    },
  };
}

// enrich hand-off: build an unresolved wiki attr value node. caml owns the attr-context
// classes (reftype); the `data-wikiref` hProperty (wikirefs' vocabulary) lets a
// co-registered remark-wikirefs resolve it in a later tree transformer. Renders as
// <a class="attr wiki reftype__<key>" data-wikiref="<fname>">[[fname]]</a> — unresolved
// (literal brackets, no href) when no wikirefs is present.
export function addWikiAttrMarker(
  parent: AttrBoxNode | any,
  attrtype: string | undefined,
  filename: string,
  fullOpts: any,
): void {
  const slug = (s: string): string => s.trim().toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');
  const cssNames: any = fullOpts.cssNames;
  const wikiNode: any = {
    type: 'wikiattr',
    children: [{ type: 'text', value: '[[' + filename + ']]' }],
    data: {
      hName: 'a',
      hProperties: {
        className: [
          cssNames.attr,
          cssNames.wiki,
          attrtype ? cssNames.reftype + slug(attrtype) : cssNames.reftype + 'attrtype-error',
        ],
        dataWikiref: filename,
      },
    },
  };
  parent.children.push({
    type: 'attr-val',
    children: [wikiNode],
    data: { hName: 'dd' },
  } as AttrValNode);
}

export function addWikiAttrVal(
  parent: AttrBoxNode | any,
  attrtype: string | undefined,
  wikiVal: any, // wikiVal: WikiAttrData,
  fullOpts: any, // fullOpts: DefaultsWikiRefs & DefaultsWikiAttrs,
): void {
  // reuse the sibling's canonical builder rather than re-implementing it
  const wikiNode: any = buildWikiAttrNode(
    wikiVal.filename,
    attrtype,
    wikiVal.htmlHref,
    wikiVal.htmlText,
    wikiVal.doctype,
    wikiVal.baseUrl,
    fullOpts.cssNames,
  );
  const valNode: AttrValNode = {
    type: 'attr-val',
    children: [wikiNode],
    data: { hName: 'dd' },
  };
  // add to parent (attr-group div or attrbox-list)
  parent.children.push(valNode);
}