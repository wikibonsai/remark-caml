# `micromark-extension-caml`

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![NPM package](https://img.shields.io/npm/v/micromark-extension-caml)](https://npmjs.org/package/micromark-extension-caml)

A **[`micromark`](https://github.com/micromark/micromark)** syntax extension for [CAML](https://github.com/wikibonsai/caml) attributes, providing the low-level modules for integrating with the micromark tokenizer and the micromark HTML compiler.

You probably shouldn’t use this package directly, but instead use [`mdast-util-caml`](https://github.com/wikibonsai/remark-caml/tree/master/mdast-util-caml) with [mdast](https://github.com/syntax-tree/mdast) or [`remark-caml`](https://github.com/wikibonsai/remark-caml/tree/master/remark-caml) with [remark](https://github.com/remarkjs/remark).

Note that this extension only parses the input -- it is up to you to track and store attribute metadata.

🕸 Weave a semantic web in your [🎋 WikiBonsai](https://github.com/wikibonsai/wikibonsai) digital garden.

## Install

This package is [ESM only](https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c). Install [`micromark-extension-caml`]() on `npm`.

```
$ npm install @wikibonsai/micromark-extension-caml 
```

## Usage

```js
import micromark from 'micromark';
import { syntaxCaml, htmlCaml } from '@wikibonsai/micromark-extension-caml';

let serialized = micromark(':attrtype::value\n', {
    extensions: [syntaxCaml()],
    htmlExtensions: [htmlCaml()]
});
```

The serialized result will be the following.  To get an abstract syntax tree, use `mdast-util-caml` instead.

While data is extracted and stored in data tokens, no HTML is generated at the `micromark` level. To render directly to html, use [`mdast-util-caml`](https://github.com/wikibonsai/remark/caml/tree/main/mdast-util-caml).

## Options

```js
let opts = {
  attrs: {
    render: boolean;
  },
  cssNames: {
    attr: string;
    attrbox: string;
    // [[wikilinks]]-related
    invalid: string;
    valid: string;
  },
};
```

## Syntax

For syntax specifications, see the [caml-spec](https://github.com/caml-mkdn/tree/main/spec) repo.

### Options Descriptions

See [`remark-caml` readme](https://github.com/wikibonsai/remark-caml#options-descriptions) for option descriptions.

## System

The syntax extension tokenizes each caml attr as a document construct and names the tokens the html extension listens for; the html extension collects each attr's keys and values on the compile data and renders them as an attrbox in place. Attr markers, key and value character rules, and value resolution come from [caml](https://github.com/wikibonsai/caml); key slugs and html escaping from [twine-utils](https://github.com/wikibonsai/twine-utils).

```mermaid
%% wb:diagram system
%% wb:unbound consumers
%% wb:pkg caml = caml
%% wb:pkg twine = twine-utils
%% wb:role blue = stateless compute
%% wb:role amber = writes state
flowchart BT
    consumers["<b>consumers</b><br/>own the micromark call and its extension lists"]

    subgraph extensions[" "]
        syntax["<b>syntaxCaml</b><br/>document construct: tokenizes keys, values, comma lists, item lines, and block scalars<br/>owns: nothing<hr/><i>src/lib/syntax.ts, src/util/const.ts, src/util/types.ts</i>"]
        html["<b>htmlCaml</b><br/>html extension: renders each attr as an attrbox in place<br/>owns: attrStack and curKey on the compile data<hr/><i>src/lib/html.ts, src/util/types.ts</i>"]
    end

    caml["<b>caml</b><br/>the attr grammar and value resolver"]
    twine["<b>twine-utils</b><br/>slugs and html escaping"]

    consumers -->|"options"| extensions
    consumers -->|"markdown"| syntax
    syntax -->|"attrBox, attrKey, attrVal tokens"| html
    html -->|"html"| consumers

    syntax -.-> caml
    html -.-> caml
    html -.-> twine

    style extensions stroke:#5a8fd6,stroke-width:2px,fill:none
    style html stroke:#c99a2e,stroke-width:2px,fill:none
    style consumers stroke-dasharray:6 4,fill:none
    style caml stroke-dasharray:6 4,fill:none
    style twine stroke-dasharray:6 4,fill:none
```
