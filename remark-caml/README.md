# `remark-caml`

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![NPM package](https://img.shields.io/npm/v/remark-caml)](https://npmjs.org/package/remark-caml)

Plugin for [`remark`](https://github.com/remarkjs/remark) to support [CAML](https://github.com/wikibonsai/caml) attributes.  Relies on [`micromark-extension-caml`](https://github.com/wikibonsai/remark-caml/tree/master/micromark-extension-caml) for tokenization and [`mdast-util-caml`](https://github.com/wikibonsai/remark-caml/tree/master/mdast-util-caml) for converting markdown to/from abstract syntax trees.

Note that this extension only parses the input -- it is up to you to track and store attribute metadata.

🕸 Weave a semantic web in your [🎋 WikiBonsai](https://github.com/wikibonsai/wikibonsai) digital garden.

## Install

This package is [ESM only](https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c). Install [`remark-caml`](https://www.npmjs.com/package/remark-caml) on `npm`.

```
$ npm install @wikibonsai/remark-caml
```

## Usage

```javascript
const unified = require('unified')
const markdown = require('remark-parse')
const { remarkCaml } = require('@wikibonsai/remark-caml');

let processor = unified()
    .use(markdown)
    .use(remarkCaml, {})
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

For syntax specifications, see the [caml-spec](https://github.com/caml-mkdn/tree/main/spec) repo.

## Options

```js
let opts = {
  attrs: {
    render: boolean;
  },
  cssNames: {
    attr: string;
    attrbox: string;
    key: string;
  },
};
```

### Options Descriptions

#### `attrs`

These are options attrs-specific options.

#### `attrs.enable`

A boolean property that toggles parsing and rendering attrs on/off.

#### `attrs.render`

A boolean property that toggles rendering attrs on/off. This is useful in the scenario where attrs are used for metadata and not for display purposes; like a yaml-stand-in.

Rendering is for html output. With `render: true`, the attrs are collected into one `attrbox` node at the top of the tree, which `remark-stringify` cannot serialize. For markdown output (mkdn -> mkdn), set `render: false`: each attr stays in place and serializes back to caml.

#### `cssNames`

CSS classnames may be overridden here.

#### `cssNames.attr`

Classname for attrs. Default is `attr`.

#### `cssNames.attrbox`

Classname for the attrbox. Default is `attrbox`.

#### `cssNames.key`

Classname prefix for attr keys. Default is `key__`.
