# `micromark-extension-caml`

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)
[![NPM package](https://img.shields.io/npm/v/@wikibonsai/micromark-extension-caml)](https://npmjs.org/package/@wikibonsai/micromark-extension-caml)

A **[`micromark`](https://github.com/micromark/micromark)** syntax extension for [CAML](https://github.com/wikibonsai/caml) attributes, providing the low-level modules for integrating with the micromark tokenizer and the micromark HTML compiler.

You probably shouldn’t use this package directly, but instead use [`mdast-util-caml`](https://github.com/wikibonsai/remark-caml/tree/master/mdast-util-caml) with [mdast](https://github.com/syntax-tree/mdast) or [`remark-caml`](https://github.com/wikibonsai/remark-caml/tree/master/remark-caml) with [remark](https://github.com/remarkjs/remark).

Note that this extension only parses the input -- it is up to you to track and store attribute metadata.

🕸 Weave a semantic web in your [🎋 WikiBonsai](https://github.com/wikibonsai/wikibonsai) digital garden.

## Install

This package is [ESM only](https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c). Install [`micromark-extension-caml`](https://www.npmjs.com/package/@wikibonsai/micromark-extension-caml) on `npm`.

```
$ npm install @wikibonsai/micromark-extension-caml
```

## Usage

```js
import { micromark } from 'micromark';
import { htmlCaml, syntaxCaml } from '@wikibonsai/micromark-extension-caml';

let serialized = micromark(':attrtype::value\n', {
  extensions: [syntaxCaml()],
  htmlExtensions: [htmlCaml()],
});
```

`syntaxCaml` tokenizes each attr; `htmlCaml` renders each attr in place as its own attrbox (an `<aside class="attrbox">` holding a `<dl>` of keys and values). Collecting every attr of a document into one attrbox at the top is a tree-level step: use [`mdast-util-caml`](https://github.com/wikibonsai/remark-caml/tree/master/mdast-util-caml)'s `initAttrBox` or the [`remark-caml`](https://github.com/wikibonsai/remark-caml/tree/master/remark-caml) plugin for that. To get an abstract syntax tree instead of html, use `mdast-util-caml`.

## Options

```js
let opts = {
  attrs: {
    render: boolean;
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
  // wiki value resolvers; a co-installed wikirefs plugin's resolvers may be passed here
  resolveHtmlHref: (fname: string) => string | undefined;
  resolveHtmlText: (fname: string) => string | undefined;
  resolveDocType: (fname: string) => string | undefined;
  baseUrl: string;
};
```

## Syntax

For syntax specifications, see the [caml spec](https://github.com/wikibonsai/caml/tree/main/spec).

### Options Descriptions

See [`remark-caml` readme](https://github.com/wikibonsai/remark-caml#options-descriptions) for option descriptions.

## System

The syntax extension tokenizes each caml attr as a document construct and names the tokens the html extension listens for; the html extension collects each attr's keys and values on the compile data and renders them as an attrbox in place. The syntax extension also disables micromark's own `htmlFlow` and `htmlText` constructs, so raw html reads as text and an attr beside a tag still parses. Attr markers, key and value character rules, and value resolution come from [caml](https://github.com/wikibonsai/caml); key slugs and html escaping from [twine-utils](https://github.com/wikibonsai/twine-utils).

```mermaid
%% wb:diagram system
%% wb:unbound consumers
%% wb:role blue = stateless compute
%% wb:role amber = writes state
flowchart TB
    subgraph extensions[" "]
        syntax["<b>syntaxCaml</b><br/>document construct: tokenizes keys, values, comma lists, item lines, and block scalars<br/>owns: nothing<hr/><i>src/lib/syntax.ts, src/util/const.ts, src/util/types.ts</i>"]
        html["<b>htmlCaml</b><br/>html extension: renders each attr as an attrbox in place<br/>owns: attrStack and curKey on the compile data<hr/><i>src/lib/html.ts, src/util/types.ts</i>"]
    end

    consumers["<b>consumers</b><br/>own the micromark call and its extension lists"]

    syntax -->|"markdown in, attrBox, attrKey and attrVal tokens out"| html
    extensions -.->|"options in, Extension and HtmlExtension out"| consumers
    syntax -.->|"markdown in, attrBox, attrKey and attrVal tokens out"| consumers
    html -->|"attrBox, attrKey and attrVal tokens in, html out"| consumers

    style extensions stroke:#5a8fd6,stroke-width:2px,fill:none
    style html stroke:#c99a2e,stroke-width:2px,fill:none
    style consumers stroke-dasharray:6 4,fill:none
```

## API

### `syntaxCaml()`

```ts
syntaxCaml(opts?: CamlOptionOverrides): Extension
```

The micromark syntax extension. It tokenizes each caml attr as a document construct and emits `attrBox`, `attrKey` and `attrVal` tokens. Pass it in `extensions`.

- `opts`: takes the same options as `htmlCaml`; the tokenizer reads none of them.
- returns: the syntax extension.

### `htmlCaml()`

```ts
htmlCaml(opts?: CamlOptionOverrides): HtmlExtension
```

The micromark html extension. It renders each attr in place as its own attrbox: an `<aside class="attrbox">` holding a `<dl>` with a `<dt>` per key and a `<dd>` per value. Pass it in `htmlExtensions`, beside `syntaxCaml()`. With `attrs.render` off, it renders nothing for the attr.

- `opts`: the css names, the render toggle and the wiki value resolvers (see [Options](#options)).
- returns: the html extension.

### `CamlOptionOverrides`

```ts
interface CamlOptionOverrides {
  attrs?: OptAttrOverrides | OptAttrToMkdnOverrides;
  cssNames?: OptCssNameOverrides;
  resolveHtmlHref?: (fname: string) => string | undefined;
  resolveHtmlText?: (fname: string) => string | undefined;
  resolveDocType?: (fname: string) => string | undefined;
  baseUrl?: string;
}
```

The options both extensions take: each `CamlOptions` field, optional, and an unset one keeps its default. Each nested options type has a twin with every field optional: `OptCssNameOverrides`, `OptAttrOverrides`, `OptAttrToMkdnOverrides`, and `OptToMarkdownOverrides` for `attrs.toMarkdown`.
