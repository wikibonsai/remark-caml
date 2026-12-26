# `remark-caml`

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)
[![NPM package](https://img.shields.io/npm/v/@wikibonsai/remark-caml)](https://npmjs.org/package/@wikibonsai/remark-caml)

Plugin for [`remark`](https://github.com/remarkjs/remark) to support [CAML](https://github.com/wikibonsai/caml) attributes.  Relies on [`micromark-extension-caml`](https://github.com/wikibonsai/remark-caml/tree/master/micromark-extension-caml) for tokenization and [`mdast-util-caml`](https://github.com/wikibonsai/remark-caml/tree/master/mdast-util-caml) for converting markdown to/from abstract syntax trees.

Note that this extension only parses the input -- it is up to you to track and store attribute metadata.

🕸 Weave a semantic web in your [🎋 WikiBonsai](https://github.com/wikibonsai/wikibonsai) digital garden.

## Install

This package is [ESM only](https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c). Install [`remark-caml`](https://www.npmjs.com/package/@wikibonsai/remark-caml) on `npm`.

```
$ npm install @wikibonsai/remark-caml
```

## Usage

```js
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import { remarkCaml } from '@wikibonsai/remark-caml';

let processor = unified()
  .use(remarkParse)
  .use(remarkCaml, {});
```

Running the processor on the following markdown:

```markdown
:attrtype::value
```

Will produce the following `attrbox-data` node:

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

Which in turn will generate the following `attrbox` node:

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
        },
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

## Syntax

For syntax specifications, see the [caml spec](https://github.com/wikibonsai/caml/tree/main/spec).

## System

The plugin registers the syntax extension from [micromark-extension-caml](https://github.com/wikibonsai/remark-caml/tree/master/micromark-extension-caml) and the from-markdown and to-markdown extensions from [mdast-util-caml](https://github.com/wikibonsai/remark-caml/tree/master/mdast-util-caml) on the processor, then its transformer merges every `attrbox-data` node into one `attrbox` at the top of the tree and drops the in-place data nodes. The syntax extension reads raw html as text: it disables micromark's `htmlFlow` and `htmlText` constructs, so a tag renders as escaped text and an attr beside it still parses. It also sets an `attrBox` flag on the processor data so a co-registered [remark-wikirefs](https://github.com/wikibonsai/remark-wikirefs) leaves attr block parsing to this plugin.

```mermaid
%% wb:diagram system
%% wb:unbound consumers
%% wb:role amber = writes state
%% wb:role purple = owns state
flowchart TB
    warn["<b>remarkV13Warning</b><br/>one-shot console warning for a remark older than v13<br/>owns: warningIssued<hr/><i>src/warn.ts</i>"]

    plugin["<b>remarkCaml</b><br/>attacher registers the extensions; transformer hoists every attr into one attrbox<br/>owns: attrBox flag and the extension lists on the processor data<hr/><i>src/index.ts</i>"]

    consumers["<b>consumers</b><br/>own the unified processor and the tree"]

    warn -.->|"processor in, one-shot warning out"| plugin
    plugin -.->|"options, processor and tree in, extensions and tree with one attrbox out"| consumers

    style plugin stroke:#c99a2e,stroke-width:2px,fill:none
    style warn stroke:#9b7fc7,stroke-width:2px,fill:none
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

#### `attrs`

These are attr-specific options.

#### `attrs.render`

A boolean property that toggles rendering attrs on/off. This is useful in the scenario where attrs are used for metadata and not for display purposes; like a yaml-stand-in.

Rendering is for html output. With `render: true`, the attrs are collected into one `attrbox` node at the top of the tree, which `remark-stringify` cannot serialize. For markdown output (mkdn -> mkdn), set `render: false`: each attr stays in place and serializes back to caml.

#### `attrs.toMarkdown`

Options for serializing attrs back to markdown (mkdn -> mkdn).

#### `attrs.toMarkdown.format`

`'none'` writes `:key::value`; `'pad'` writes `: key :: value`. Default is `'none'`.

#### `attrs.toMarkdown.listKind`

How an attr with several values is written: `'comma'` keeps them on the key's line separated by commas; `'mkdn'` writes one `- value` line per value under the key. Default is `'mkdn'`.

#### `attrs.toMarkdown.prefixed`

A boolean property that toggles the leading colon before the key (`:key::value` vs `key::value`). Default is `true`.

#### `cssNames`

CSS classnames may be overridden here.

#### `cssNames.attr`

Classname for attrs. Default is `attr`.

#### `cssNames.attrbox`

Classname for the attrbox. Default is `attrbox`.

#### `cssNames.attrItem`

Classname for the `<div>` wrapping one attr's key and values. Default is `attr-item`.

#### `cssNames.key`

Classname prefix for attr keys; the key's slug is appended. Default is `key__`.

#### `cssNames.wiki`

Classname for a `[[wikiattr]]` value. Default is `wiki`.

#### `cssNames.invalid`

Classname for a `[[wikiattr]]` value that does not resolve to a file. Default is `invalid`.

#### `cssNames.reftype`

Classname prefix for a wikiattr value's reference type, kept for parity with the wikirefs plugins' `cssNames`. This plugin's own renderer puts the key's class on the `<dt>` (see `cssNames.key`) and adds no reftype class to the value's anchor. Default is `reftype__`.

#### `cssNames.doctype`

Classname prefix for a wikiattr value's document type, when a `resolveDocType` resolver is supplied. Default is `doctype__`.

## API

### `remarkCaml()`

```ts
remarkCaml(opts?: CamlOptionOverrides): (tree: Parent) => void
```

The remark plugin. Pass it to `unified().use()`. It registers the caml syntax, fromMarkdown and toMarkdown extensions on the processor. With `attrs.render` on, its transformer merges every attr into one attrbox at the top of the tree and drops the in-place `attrbox-data` nodes. Register it before remark-wikirefs, so that plugin leaves attr parsing to this one.

- `opts`: the render toggle, markdown format, css names and wiki value resolvers (see [Options](#options)).
- returns: the tree transformer.
