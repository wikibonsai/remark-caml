# `remark-caml`

[![A WikiBonsai Project](https://img.shields.io/badge/%F0%9F%8E%8B-A%20WikiBonsai%20Project-brightgreen)](https://github.com/wikibonsai/wikibonsai)
[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)

Following [convention](https://github.com/micromark/micromark/discussions/56), this repository contains **three separate `npm` packages** that add [CAML](https://github.com/wikibonsai/caml) attribute syntax to the `remark` Markdown parser.

* [`micromark-extension-caml`](https://www.npmjs.com/package/micromark-extension-caml) defines a new [syntax extension](https://github.com/micromark/micromark#syntaxextension) for `micromark`, which is responsible for converting markdown syntax to a token stream
* [`mdast-util-caml`](https://www.npmjs.com/package/mdast-util-caml) describes how to convert tokens output by `micromark-extension-caml` into an `mdast` syntax tree, and how to serialize that tree back to markdown.
* [`remark-caml`](https://www.npmjs.com/package/remark-caml) encapsulates the above functionality into a `remark` plugin.

For more information, see the individual folders for each package.

🕸 Weave a semantic web in your [🎋 WikiBonsai](https://github.com/wikibonsai/wikibonsai) digital garden.

## System

The three packages stack: `micromark-extension-caml` tokenizes attrs and renders them as html, `mdast-util-caml` turns those tokens into mdast nodes and back into markdown, and `remark-caml` wires both into a unified processor and hoists every attr into one attrbox. The attr grammar and value resolver come from [caml](https://github.com/wikibonsai/caml); slugs and html escaping from [twine-utils](https://github.com/wikibonsai/twine-utils).

```mermaid
%% wb:diagram system
%% wb:unbound consumers
%% wb:pkg caml = caml
%% wb:pkg twine = twine-utils
%% wb:role amber = writes state
flowchart BT
    consumers["<b>consumers</b><br/>own the micromark call, the mdast tree, or the unified processor"]

    remark["<b>remark-caml</b><br/>remark plugin: registers the extensions and hoists every attr into one attrbox<br/>owns: attrBox flag and the extension lists on the processor data<hr/><i>remark-caml/src/index.ts, remark-caml/src/warn.ts</i>"]

    subgraph layers[" "]
        mdast["<b>mdast-util-caml</b><br/>from-markdown and to-markdown extensions plus the attrbox builder<br/>owns: curKey on the compile data<hr/><i>mdast-util-caml/src/lib/fromMarkdown.ts, mdast-util-caml/src/lib/attrbox.ts, mdast-util-caml/src/lib/toMarkdown.ts</i>"]
        micromark["<b>micromark-extension-caml</b><br/>syntax and html extensions plus the option and attr data types<br/>owns: attrStack and curKey on the compile data<hr/><i>micromark-extension-caml/src/lib/syntax.ts, micromark-extension-caml/src/lib/html.ts, micromark-extension-caml/src/util/types.ts</i>"]
    end

    caml["<b>caml</b><br/>the attr grammar and value resolver"]
    twine["<b>twine-utils</b><br/>slugs and html escaping"]

    consumers -->|"options, processor, tree"| remark
    remark -->|"tree with one attrbox"| consumers
    remark -->|"options"| micromark
    remark -->|"options, tree"| mdast
    mdast -->|"attrbox node"| remark
    consumers -->|"markdown"| micromark
    micromark -->|"attrBox, attrKey, attrVal tokens"| mdast
    micromark -->|"html"| consumers
    mdast -->|"attrbox-data nodes, attrbox node, markdown"| consumers

    mdast -.-> micromark
    micromark -.-> caml
    micromark -.-> twine
    mdast -.-> caml
    mdast -.-> twine

    style layers stroke:#c99a2e,stroke-width:2px,fill:none
    style remark stroke:#c99a2e,stroke-width:2px,fill:none
    style consumers stroke-dasharray:6 4,fill:none
    style caml stroke-dasharray:6 4,fill:none
    style twine stroke-dasharray:6 4,fill:none
```

## Contributing

Pull requests for bugfixes or new features / options are welcome.  Be aware that changes to the syntax extension `micromark-extension-caml` may also have an impact on the other two packages, and you will need to test all three.
