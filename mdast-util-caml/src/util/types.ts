/** mdast node types for caml attrs: the raw `attrbox-data` node and the rendered attrbox tree */
import * as Uni from 'unist';

import type * as camlExtension from '@wikibonsai/micromark-extension-caml';

import { WIKI } from './const';


// Add custom data tracked to turn markdown into a tree.
declare module 'mdast-util-from-markdown' {
  interface CompileData {
    /**
     * track the current attribute key
     */
    curKey?: string;
  }
}

// node types

// node data note:
//
// it might feel like some data properties commit data duplicatation (because they are),
// but this is intentional.
// this data provides the end-user with a more direct means of inspecting
// the shape of the attribute-wikilink data, as opposed to sifting through
// html properties (hName, hProperties, hChildren...) to figure it out.

// attr nodes

// note: this node simply holds data from markdown caml-attributes,
//       which is used to build the html attrbox
export interface AttrBoxDataNode extends Uni.Data {
  type: 'attrbox-data';
  data: {
    items: camlExtension.AttrData;
  }
}

/** the rendered attrbox: an `aside` holding the attrs' `dl`, with the attr data in `items` */
export interface AttrBoxNode extends Uni.Parent {
  type: 'attrbox';
  children: AttrBoxListNode[];
  data: {
    items: camlExtension.AttrData;
    // rehype properties
    hName: 'aside';
    hProperties: any;
  };
}

/** a `div` grouping attr keys and values */
export interface AttrGroupNode extends Uni.Parent {
  type: 'attr-group';
  children: (AttrKeyNode | AttrValNode)[];
  data: {
    hName: 'div';
    hProperties?: {
      className?: string[];
    };
  };
}

/** the attrbox's `dl` of attr keys, values and groups */
export interface AttrBoxListNode extends Uni.Parent {
  type: 'attrbox-list';
  children: (AttrKeyNode | AttrValNode | AttrGroupNode)[];
  data: {
    hName: 'dl';
  };
}

/** an attr key, rendered as a `dt` */
export interface AttrKeyNode extends Uni.Parent {
  type: 'attr-key';
  children: any[]; // text node: https://github.com/syntax-tree/mdast#text
  data: {
    hName: 'dt';
    /** the key's class (key__<slug>) -- the dt wears the key's color */
    hProperties?: { className: string[] };
  }
}

/** an attr value, rendered as a `dd` */
export interface AttrValNode extends Uni.Parent {
  type: 'attr-val';
  // ...or caml's 'WikiAttrNode' (using 'any' to avoid importing wikirefs)
  children: (camlExtension.AttrDataPrimitive | any)[];
  data: {
    hName: 'dd';
  }
}

// caml primitives

/** a primitive caml value, rendered as a `span` */
export interface PrimitiveAttrNode extends Uni.Parent {
  type: string;
  children: any[]; // text node: https://github.com/syntax-tree/mdast#text
  data: {
    // 'item' data stored in top-level 'AttrNode'
    hName: 'span';
    hProperties: any | null;
  };
}

// todo: link to micromark-extension-wikirefs instance
// this interface is to help cut down on interdependencies between caml + wikirefs

/** a wiki attr value, rendered as an `a` */
export interface WikiAttrNode extends Uni.Parent {
  type: typeof WIKI.ATTR;
  children: any[]; // text node: https://github.com/syntax-tree/mdast#text
  data: {
    // 'item' data stored in top-level 'AttrBoxNode'
    hName: 'a';
    hProperties: any | null;
  };
}
