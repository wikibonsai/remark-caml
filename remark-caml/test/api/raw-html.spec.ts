import assert from 'node:assert/strict';
import type * as Uni from 'unist';
import { Processor, unified } from 'unified';
import remarkParse from 'remark-parse';

import { remarkCaml } from '../../src';
import { buildProcessor } from '../setup';


// raw html is text: the syntax extension disables micromark's htmlFlow and htmlText
// constructs, so a tag beside an attr yields no `html` node and the attr parses to its
// attrbox, the same way the caml index counts it.

/** a raw html case: the markdown, the node the attr parses to, the html */
interface RawHtmlCase {
  mkdn: string;
  /** the mdast node type the attr parses to */
  node: string;
  html: string;
}

/** every node type in the tree, in document order */
function nodeTypes(node: Uni.Node): string[] {
  const types: string[] = [node.type];
  if ('children' in node) {
    for (const child of (node as Uni.Parent).children) {
      types.push(...nodeTypes(child));
    }
  }
  return types;
}

const testRawHtml = (cse: RawHtmlCase): (() => void) => (): void => {
  // tree: the attrbox node is there, no html node is
  const remark: Processor = unified().use(remarkParse)
                                     .use(remarkCaml, {});
  const tree: Uni.Node = remark.runSync(remark.parse(cse.mkdn));
  const types: string[] = nodeTypes(tree);
  assert.ok(
    types.includes(cse.node),
    `expected a '${cse.node}' node, got ${JSON.stringify(types)}`,
  );
  assert.ok(
    !types.includes('html'),
    `expected no 'html' node, got ${JSON.stringify(types)}`,
  );
  // html: the tag is escaped text, the attrbox renders
  const processor: Processor = buildProcessor({});
  const actlHtml: string = String(processor.processSync(cse.mkdn));
  assert.strictEqual(
    actlHtml.replace(/\n/g, ''),
    cse.html.replace(/\n/g, ''),
  );
};

describe('remark-caml: raw html', () => {

  context('a tag reads as text and the attr beside it parses', () => {

    it('tag line, attr below; the tag escapes and the attrbox renders', testRawHtml({
      mkdn: '<tag>\n'
          + ': k :: v\n',
      node: 'attrbox',
      html: '<aside class="attrbox">'
          +   '<dl>'
          +     '<div class="attr-item">'
          +       '<dt class="key__k">'
          +         'k'
          +       '</dt>'
          +       '<dd>'
          +         '<span class="attr string">'
          +           'v'
          +         '</span>'
          +       '</dd>'
          +     '</div>'
          +   '</dl>'
          + '</aside>\n'
          + '<p>&#x3C;tag></p>',
    }));

    it('attr between div lines; both div lines escape and the attrbox renders', testRawHtml({
      mkdn: '<div>\n'
          + ': k :: v\n'
          + '</div>\n',
      node: 'attrbox',
      html: '<aside class="attrbox">'
          +   '<dl>'
          +     '<div class="attr-item">'
          +       '<dt class="key__k">'
          +         'k'
          +       '</dt>'
          +       '<dd>'
          +         '<span class="attr string">'
          +           'v'
          +         '</span>'
          +       '</dd>'
          +     '</div>'
          +   '</dl>'
          + '</aside>\n'
          + '<p>&#x3C;div></p>\n'
          + '<p>&#x3C;/div></p>',
    }));

  });

});
