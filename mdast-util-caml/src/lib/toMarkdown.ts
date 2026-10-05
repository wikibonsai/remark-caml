import * as Uni from 'unist';
import type {
  ConstructName,
  Context,
  Handle,
  SafeOptions
} from 'mdast-util-to-markdown';
import { safe } from 'mdast-util-to-markdown/lib/util/safe.js';
import { defu } from 'defu';

import * as camlExtension from '@wikibonsai/micromark-extension-caml';
import type * as caml from '@wikibonsai/caml';

import type { AttrBoxNode } from '../util/types';

// required options
interface ReqOpts {
  attrs: {
    enable: boolean;
    toMarkdown: camlExtension.OptToMarkdown;
  };
}

export function toMarkdownCaml(this: any, opts: Partial<camlExtension.CamlOptions> = {}) {
  // opts
  const defaults: ReqOpts = {
    attrs: {
      enable: true,
      toMarkdown: {
        format: 'none',
        listKind: 'mkdn',
        prefixed: true,
      } as camlExtension.OptToMarkdown,
    },
  };
  // defu(opts, defaults): user opts win, defaults fill gaps — parity with wikirefs
  const fullOpts: ReqOpts = defu(opts, defaults) as ReqOpts;
  // 'defaults' ensure 'fullOpts.attrs' will be populated above
  const format: string = fullOpts.attrs.toMarkdown.format;
  const listKind: string = fullOpts.attrs.toMarkdown.listKind;
  const prefixed: boolean = fullOpts.attrs.toMarkdown.prefixed;

  return {
    // TODO: I don't fully understand what this does, but I did my
    // best to fill it in based on what I saw in other mdast utils
    // (e.g. https://github.com/syntax-tree/mdast-util-math/blob/main/index.js#L135)
    unsafe: [{
      character: '[',
      inConstruct: ['phrasing', 'label', 'reference'],
    }, {
      character: ']',
      inConstruct: ['label', 'reference'],
    }],
    handlers: {
      // as of (2021-05-07), the typings for Handle do not reflect
      // that the handler will be passed nodes of a specific type

      // note: name should match 'Node.type'
      // attrbox: handleNode as Handle,
      // note: 'case-conversion' <-> caseConversion seems to not be working...
      'attrbox-data': handler as unknown as Handle,
      attrboxData: handler as unknown as Handle,
    }
  };

  function handler(
    node: AttrBoxNode,
    _: Uni.Parent | null | undefined,
    context: Context,
  ): string {
    const exit = context.enter('attrbox' as ConstructName);
    const value: string = buildMkdn(node.data.items, context);
    exit();
    return value;
  }

  // note: this handler will generate markdown from the content's top-level attrbox
  // function handleNode(
  //   node: (AttrBoxNode),
  //   _: Uni.Parent | null | undefined,
  //   context: Context,
  // ): string {
  //   attrboxFound = true;

  //   const exit = context.enter('attrbox' as ConstructName);
  //   const value: string = buildMkdn(node.data.items, context);

  //   exit();
  //   return value;
  // }

  function buildMkdn(attrs: any, context: Context): string {
    // init vars / build string value
    let value: string = '';

    if (prefixed) {
      value += ':';
      if (format === 'pad') { value += ' '; }
    }

    for (const [key, items] of Object.entries(attrs)) {
      const vals: (camlExtension.WikiAttrData | caml.CamlValData)[] = items as (camlExtension.WikiAttrData | caml.CamlValData)[];
      // key
      /* eslint-disable indent */
      const nodeKey: string = safe(
                                    context,
                                    key,
                                    { before: ':', after: ':' } as SafeOptions,
                                  );
      /* eslint-enable indent */
      if (nodeKey) {
        value += nodeKey;
        if (format === 'pad') { value += ' '; }
        value += '::';
        if (format === 'pad') { value += ' '; }
      }
      // values / items
      for (let i = 0; i < (items as unknown as any).length; i++) {
        // todo: link to mdast-util-wikirefs instance
        // this interface is to help cut down on interdependencies between caml + wikirefs
        // [[wikilink]] (taken from mdast-util-wikirefs)
        if (vals[i].type === 'wiki') {
          const isLastItem: boolean = (i === (vals.length - 1));
          /* eslint-disable indent */
          const nodeFileName: string = safe(
                                              context, // todo: 'context' -> 'state' (see: https://github.com/syntax-tree/mdast-util-to-markdown/commit/e812c7954f8b8ea5dd68476c856cbfd7cc4c442b)
                                              (<camlExtension.WikiAttrData> vals[i]).filename,
                                              { before: '[', after: ']' } as SafeOptions,
                                            );
          /* eslint-enable indent */
          // single item or list comma-separated
          if ((vals.length === 1) || (listKind === 'comma')) {
            value += `[[${nodeFileName}]]`;
            if (!isLastItem) {
              value += ',';
              if (format === 'pad') { value += ' '; }
            }
          }
          // multiple items, list mkdn-separated
          if ((vals.length > 1) && listKind === 'mkdn') {
            value += `\n- [[${nodeFileName}]]`;
          }
          // add last newline after last item
          if (isLastItem) {
            value += '\n';
          }
        // primitive
        } else {
          const camlItem: caml.CamlValData = <caml.CamlValData> vals[i];
          const isLastItem: boolean = (i === (vals.length - 1));
          /* eslint-disable indent */
          const nodeValue: string = safe(
                                          context,
                                          camlItem.string,
                                          { before: '[', after: ']' } as SafeOptions,
                                        );
          /* eslint-enable indent */
          // single item or list comma-separated
          if ((vals.length === 1) || (listKind === 'comma')) {
            value += nodeValue;
            if (!isLastItem) {
              value += ',';
              if (format === 'pad') { value += ' '; }
            }
          }
          // multiple items, list mkdn-separated
          if ((vals.length > 1) && listKind === 'mkdn') {
            value += `\n- ${nodeValue}`;
          }
          // add last newline after last item
          if (isLastItem) {
            value += '\n';
          }
        }
      }
    }
    return value;
  }
}
