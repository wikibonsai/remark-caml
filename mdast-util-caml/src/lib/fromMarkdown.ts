import type { Token } from 'micromark-util-types';
import type { CompileContext, Extension } from 'mdast-util-from-markdown';
import type { Node } from 'mdast-util-from-markdown/lib';

import type * as camlExtension from '@wikibonsai/micromark-extension-caml';
import * as caml from '@wikibonsai/caml';

import type { AttrBoxDataNode } from '../util/types';


// required options

/** mdast-util-from-markdown extension: turns caml tokens into `attrbox-data` nodes. */
export function fromMarkdownCaml(
  this: any,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  opts?: Partial<camlExtension.CamlOptions>,
): Extension {
  // note: enter/exit keys should match a token name
  return {
    enter: {
      attrBox: enterAttrBox,
    },
    exit: {
      attrKey: exitAttrKey,
      attrVal: exitAttrVal,
      attrBox: exitAttrBox,
    },
  };

  function enterAttrBox (this: CompileContext, token: Token): void {
    const attrBoxDataNode: AttrBoxDataNode = {
      type: 'attrbox-data',
      data: {
        items: {} as camlExtension.AttrData,
      },
    };
    // is accessible via 'this.stack' (see below)
    this.enter(attrBoxDataNode as AttrBoxDataNode as unknown as Node, token as any);
    // current key
    const curKey: string | undefined = this.getData('curKey');
    if (curKey === undefined) { this.setData('curKey', ''); }
  }

  function exitAttrKey (this: CompileContext, token: Token): void {
    const key: string = this.sliceSerialize(token).trim();
    const current: AttrBoxDataNode = top(this.stack as Node[] as unknown as Set<AttrBoxDataNode>);
    if (current.data && current.data.items && !Object.keys(current.data.items).includes(key)) {
      current.data.items[key] = [] as camlExtension.AttrDataPrimitive[];
    }
    this.setData('curKey', key);
  }

  function exitAttrVal (this: CompileContext, token: Token): void {
    const stringValue: string = this.sliceSerialize(token);
    const item: camlExtension.AttrDataPrimitive = caml.resolve(stringValue);
    const current: AttrBoxDataNode = top(this.stack as Node[] as unknown as Set<AttrBoxDataNode>);
    const curKey: string | undefined = this.getData('curKey');
    if (current.data && current.data.items) {
      if (curKey !== undefined) { current.data.items[curKey].push(item); }
    }
  }

  function exitAttrBox (this: CompileContext, token: Token): void {
    const node: AttrBoxDataNode = this.exit(token as any) as Node as unknown as AttrBoxDataNode;
    // empty value: a key with no value tokens resolves '' (null)
    if (node.data && node.data.items) {
      for (const items of Object.values(node.data.items)) {
        if (items.length === 0) { items.push(caml.resolve('')); }
      }
    }
  }

  // util

  function top<T>(stack: Set<T>): T {
    return Array.from(stack)[Array.from(stack).length - 1];
  }
}
