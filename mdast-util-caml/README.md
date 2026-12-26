# `mdast-util-caml`

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)
[![NPM package](https://img.shields.io/npm/v/@wikibonsai/mdast-util-caml)](https://npmjs.org/package/@wikibonsai/mdast-util-caml)

Extension for [`mdast-util-from-markdown`](https://github.com/syntax-tree/mdast-util-from-markdown) and [`mdast-util-to-markdown`](https://github.com/syntax-tree/mdast-util-to-markdown) to support [CAML](https://github.com/wikibonsai/caml) attributes.  Converts the token stream produced by [`micromark-extension-caml`](https://github.com/wikibonsai/remark-caml/tree/master/micromark-extension-caml) into an abstract syntax tree.  

Note that this extension only parses the input -- it is up to you to track and store attribute metadata.

Using [`remark`](https://github.com/remarkjs/remark)?  You probably shouldn’t use this package directly, but instead use [`remark-caml`](https://github.com/wikibonsai/remark-caml/tree/master/remark-caml).  See [`micromark-extension-caml`](https://github.com/wikibonsai/remark-caml/tree/master/micromark-extension-caml) for a full description of the supported syntax.


🕸 Weave a semantic web in your [🎋 WikiBonsai](https://github.com/wikibonsai/wikibonsai) digital garden.

## Install

This package is [ESM only](https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c). Install [`mdast-util-caml`](https://www.npmjs.com/package/@wikibonsai/mdast-util-caml) on `npm`.

```
$ npm install @wikibonsai/mdast-util-caml
```

## Usage

### Markdown to AST

```js
import { fromMarkdown } from 'mdast-util-from-markdown';
import { syntaxCaml } from '@wikibonsai/micromark-extension-caml';
import { fromMarkdownCaml, initAttrBox } from '@wikibonsai/mdast-util-caml';

let ast = fromMarkdown(':attrtype::value\n', {
  extensions: [syntaxCaml()],
  mdastExtensions: [fromMarkdownCaml()],
});

// merge every 'attrbox-data' node in the tree into one renderable 'attrbox' node
// (undefined when the tree has no caml attrs)
let attrbox = initAttrBox(ast);
```

...is first converted to a data node which takes the form below:

```json
{
  "type": "attrbox-data",
  "data": {
    "items": {
      "attrtype": [
        {
          "type": "string",
          "value": "string",
          "string": "string",
        }
      ],
    },
  }
}
```

Data nodes like this are then extracted after render, are merged, and a single attrbox node is generated and inserted at the top of the document in the abstract syntax tree. It has the form below, where:

* `data.items` contains the original markdown source parsed into the individual components of the caml attr.

```json
{
  "type": "attrbox",
  "data": {
    "items": {
      "attrtype": [
        {
          "type": "string",
          "value": "string",
          "string": "string",
        }
      ],
    },
    "hName": "aside",
    "hProperties": {
      "className": ["attrbox"],
    },
  },
  "children": [
    {
      "type": "attrbox-list",
      "children": [{
          "type": "attr-key",
          "data": {
            "hName": "dt"
          },
          "children": [{
            "type": "text",
            "value": "attrtype",
          }],
        },
        {
          "type": "attr-val",
          "data": {
            "hName": "dd"
          },
          "children": [{
            "type": "text",
            "value": "value",
          }],
        },
      ],
      "data": {
        "hName": "dl"
      },
    },
  ],
}
```

### AST to Markdown

Taking the `ast` from the previous example,

```js
import { toMarkdown } from 'mdast-util-to-markdown';
import { toMarkdownCaml } from '@wikibonsai/mdast-util-caml';

let markdownString = toMarkdown(ast, {
  extensions: [toMarkdownCaml()],
}).trim();
```

The result will be:

```markdown
:attrtype::value
```

## Syntax

For syntax specifications, see the [caml spec](https://github.com/wikibonsai/caml/tree/main/spec).

## System

The from-markdown extension turns the token stream from [micromark-extension-caml](https://github.com/wikibonsai/remark-caml/tree/master/micromark-extension-caml) into one `attrbox-data` node per attr, the attrbox builder merges every `attrbox-data` node in a tree into one renderable `attrbox` tree, and the to-markdown extension serializes `attrbox-data` nodes back to caml attrs. Values resolve through [caml](https://github.com/wikibonsai/caml); key slugs come from [twine-utils](https://github.com/wikibonsai/twine-utils).

```mermaid
%% wb:diagram system
%% wb:unbound consumers
%% wb:role blue = stateless compute
%% wb:role amber = writes state
flowchart TB
    subgraph utils[" "]
        fromMarkdown["<b>fromMarkdownCaml</b><br/>from-markdown extension: builds an attrbox-data node per attr<br/>owns: curKey on the compile data<hr/><i>src/lib/fromMarkdown.ts, src/util/types.ts</i>"]
        attrbox["<b>initAttrBox</b><br/>merges every attrbox-data node into one attrbox tree with hast hints<br/>owns: nothing<hr/><i>src/lib/attrbox.ts, src/util/const.ts, src/util/types.ts</i>"]
        toMarkdown["<b>toMarkdownCaml</b><br/>to-markdown extension: serializes attrbox-data nodes to caml attrs<br/>owns: nothing<hr/><i>src/lib/toMarkdown.ts</i>"]
    end

    consumers["<b>consumers</b><br/>own the from-markdown and to-markdown calls and the tree"]

    utils -.->|"options in, attrbox-data nodes, attrbox node and markdown out"| consumers
    fromMarkdown -.->|"attrBox, attrKey and attrVal tokens in, attrbox-data nodes out"| consumers
    attrbox -.->|"tree in, attrbox node out"| consumers
    toMarkdown -.->|"attrbox-data nodes in, markdown out"| consumers

    style utils stroke:#5a8fd6,stroke-width:2px,fill:none
    style fromMarkdown stroke:#c99a2e,stroke-width:2px,fill:none
    style consumers stroke-dasharray:6 4,fill:none
```

## Options

```js
let opts = {
  attrs: {
    render: boolean;
    toMarkdown: {
      format: 'none' | 'pad';
      listKind: 'comma' | 'mkdn';
      prefixed: boolean;
    },
  },
  cssNames: {
    attr: string;
    attrbox: string;
    attrItem: string;
    key: string;
    // [[wikiattr]]-related
    invalid: string;
    wiki: string;
    reftype: string;
    doctype: string;
  },
};
```

### Options Descriptions

See [`remark-caml` readme](https://github.com/wikibonsai/remark-caml#options-descriptions) for option descriptions.

## API

### `fromMarkdownCaml()`

```ts
fromMarkdownCaml(opts?: CamlOptionOverrides): Extension
```

The fromMarkdown extension. It turns each attr's tokens into one `attrbox-data` node whose `data.items` maps each key to its resolved values. Pass it in `mdastExtensions`, beside micromark's `syntaxCaml()`.

- `opts`: takes the same options as the other extensions; it reads none of them.
- returns: the fromMarkdown extension.

### `toMarkdownCaml()`

```ts
toMarkdownCaml(opts?: CamlOptionOverrides): Options
```

The toMarkdown extension. It serializes `attrbox-data` nodes back to caml attr lines, formatted by `attrs.toMarkdown`.

- `opts`: `attrs.toMarkdown` sets the format, the list kind and the colon prefix (see [Options](#options)).
- returns: the toMarkdown extension.

### `initAttrBox()`

```ts
initAttrBox(tree: Node, opts?: CamlOptionOverrides): AttrBoxNode | undefined
```

Merges every `attrbox-data` node in a tree into one `attrbox` node, with the hast hints a renderer needs. The values of a key that repeats across attrs collect under that key.

- `tree`: the mdast tree to read; it is not changed.
- `opts`: the css names the attrbox's classes use (see [Options](#options)).
- returns: the attrbox node, or `undefined` when the tree holds no attr.
