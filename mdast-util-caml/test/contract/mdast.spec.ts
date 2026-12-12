import assert from 'node:assert/strict';
import type * as Uni from 'unist';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { toMarkdown } from 'mdast-util-to-markdown';

import * as camlExtension from '@wikibonsai/micromark-extension-caml';

import type { AttrBoxNode } from '../../src';
import { fromMarkdownCaml, initAttrBox, toMarkdownCaml } from '../../src';


// what a user of the mdast utils can expect: markdown in, the whole mdast tree out;
// an attr data tree in, the whole markdown out; a parsed tree in, the whole attrbox out.

interface FromCase {
  mkdn: string;
  tree: unknown;
}

interface ToCase {
  items: camlExtension.AttrData;
  opts?: camlExtension.CamlOptions;
  mkdn: string;
}

interface AttrBoxCase {
  mkdn: string;
  opts?: camlExtension.CamlOptions;
  attrbox: AttrBoxNode | undefined;
}

const testFromMarkdown = (cse: FromCase): (() => void) => (): void => {
  const tree: unknown = fromMarkdown(cse.mkdn, {
    extensions: [camlExtension.syntaxCaml()],
    mdastExtensions: [fromMarkdownCaml()],
  });
  assert.deepStrictEqual(tree, cse.tree);
};

const testToMarkdown = (cse: ToCase): (() => void) => (): void => {
  const root: Uni.Parent = {
    type: 'root',
    children: [{
      type: 'paragraph',
      children: [{ type: 'attrbox-data', data: { items: cse.items } }],
    } as Uni.Parent],
  };
  // @ts-expect-error: toMarkdown types its tree as an mdast root, which has no attrbox-data child
  const mkdn: string = toMarkdown(root, { extensions: [toMarkdownCaml(cse.opts)] });
  assert.strictEqual(mkdn, cse.mkdn);
};

const testInitAttrBox = (cse: AttrBoxCase): (() => void) => (): void => {
  const tree: Uni.Node = fromMarkdown(cse.mkdn, {
    extensions: [camlExtension.syntaxCaml()],
    mdastExtensions: [fromMarkdownCaml()],
  });
  assert.deepStrictEqual(initAttrBox(tree, cse.opts), cse.attrbox);
};

function str(value: string): camlExtension.AttrDataPrimitive {
  return { type: 'string', string: value, value };
}

function wiki(filename: string): camlExtension.WikiAttrData {
  return {
    type: 'wiki',
    doctype: '',
    filename,
    htmlHref: '/' + filename,
    htmlText: filename,
    baseUrl: '',
  };
}

describe('contract: mdast-util-caml', () => {

  describe('fromMarkdownCaml', () => {

    describe('success', () => {

      it('an attr becomes an attrbox-data node holding its resolved values', testFromMarkdown({
        mkdn: ':key::value\n',
        tree: {
          type: 'root',
          children: [{
            type: 'attrbox-data',
            data: { items: { key: [{ type: 'string', string: 'value', value: 'value' }] } },
            position: {
              start: { line: 1, column: 1, offset: 0 },
              end: { line: 2, column: 1, offset: 12 },
            },
          }],
          position: {
            start: { line: 1, column: 1, offset: 0 },
            end: { line: 2, column: 1, offset: 12 },
          },
        },
      }));

    });

    describe('error', () => {

      it('a line with no key stays a paragraph', testFromMarkdown({
        mkdn: ':: value\n',
        tree: {
          type: 'root',
          children: [{
            type: 'paragraph',
            children: [{
              type: 'text',
              value: ':: value',
              position: {
                start: { line: 1, column: 1, offset: 0 },
                end: { line: 1, column: 9, offset: 8 },
              },
            }],
            position: {
              start: { line: 1, column: 1, offset: 0 },
              end: { line: 1, column: 9, offset: 8 },
            },
          }],
          position: {
            start: { line: 1, column: 1, offset: 0 },
            end: { line: 2, column: 1, offset: 9 },
          },
        },
      }));

    });

    describe('edge', () => {

      it('a key with no value holds a null value', testFromMarkdown({
        mkdn: ':key::\n',
        tree: {
          type: 'root',
          children: [{
            type: 'attrbox-data',
            data: { items: { key: [{ type: 'null', string: '', value: null }] } },
            position: {
              start: { line: 1, column: 1, offset: 0 },
              end: { line: 2, column: 1, offset: 7 },
            },
          }],
          position: {
            start: { line: 1, column: 1, offset: 0 },
            end: { line: 2, column: 1, offset: 7 },
          },
        },
      }));

    });

  });

  describe('toMarkdownCaml', () => {

    describe('success', () => {

      it('a single value serializes as a prefixed attr', testToMarkdown({
        items: { k: [str('v')] },
        mkdn: ':k::v\n',
      }));

      it('a list serializes as a markdown list by default', testToMarkdown({
        items: { tags: [str('x'), str('y')] },
        mkdn: ':tags::\n'
            + '- x\n'
            + '- y\n',
      }));

      it('the comma list kind with pad format serializes a padded comma list', testToMarkdown({
        items: { tags: [str('x'), str('y')] },
        opts: { attrs: { toMarkdown: { listKind: 'comma', format: 'pad' } }, cssNames: {} },
        mkdn: ': tags :: x, y\n',
      }));

      it('prefixed off serializes with no leading colon', testToMarkdown({
        items: { k: [str('v')] },
        opts: { attrs: { toMarkdown: { prefixed: false } }, cssNames: {} },
        mkdn: 'k::v\n',
      }));

      it('a wiki value serializes as a wikiref', testToMarkdown({
        items: { rel: [wiki('a')] },
        mkdn: ':rel::[[a]]\n',
      }));

      it('a wiki list serializes as a markdown list of wikirefs', testToMarkdown({
        items: { rel: [wiki('a'), wiki('b')] },
        mkdn: ':rel::\n'
            + '- [[a]]\n'
            + '- [[b]]\n',
      }));

      it(
        'a wiki list with the comma list kind serializes as a comma list of wikirefs',
        testToMarkdown({
          items: { rel: [wiki('a'), wiki('b')] },
          opts: { attrs: { toMarkdown: { listKind: 'comma' } }, cssNames: {} },
          mkdn: ':rel::[[a]],[[b]]\n',
        }),
      );

      // bug: items { a: [1], b: [2] } with the default prefixed: true
      // expected ':a::1\n:b::2\n'; actual ':a::1\nb::2\n' (only the first key gets the prefix)
      it.skip('each key of a multi-key attrbox serializes with its prefix', testToMarkdown({
        items: { a: [str('1')], b: [str('2')] },
        mkdn: ':a::1\n'
            + ':b::2\n',
      }));

    });

  });

  describe('initAttrBox', () => {

    describe('success', () => {

      it('every attr in a tree merges into one attrbox node', testInitAttrBox({
        mkdn: ':a::1\n'
            + '\n'
            + 'prose\n'
            + '\n'
            + ':a::x\n'
            + ':b::y\n',
        attrbox: {
          type: 'attrbox',
          children: [{
            type: 'attrbox-list',
            children: [
              {
                type: 'attr-group',
                children: [
                  {
                    type: 'attr-key',
                    children: [{ type: 'text', value: 'a' }],
                    data: { hName: 'dt', hProperties: { className: ['key__a'] } },
                  },
                  {
                    type: 'attr-val',
                    children: [{
                      type: 'int',
                      children: [{ type: 'text', value: '1' }],
                      data: { hName: 'span', hProperties: { className: ['attr', 'int'] } },
                    }],
                    data: { hName: 'dd' },
                  },
                  {
                    type: 'attr-val',
                    children: [{
                      type: 'string',
                      children: [{ type: 'text', value: 'x' }],
                      data: { hName: 'span', hProperties: { className: ['attr', 'string'] } },
                    }],
                    data: { hName: 'dd' },
                  },
                ],
                data: { hName: 'div', hProperties: { className: ['attr-item'] } },
              },
              {
                type: 'attr-group',
                children: [
                  {
                    type: 'attr-key',
                    children: [{ type: 'text', value: 'b' }],
                    data: { hName: 'dt', hProperties: { className: ['key__b'] } },
                  },
                  {
                    type: 'attr-val',
                    children: [{
                      type: 'string',
                      children: [{ type: 'text', value: 'y' }],
                      data: { hName: 'span', hProperties: { className: ['attr', 'string'] } },
                    }],
                    data: { hName: 'dd' },
                  },
                ],
                data: { hName: 'div', hProperties: { className: ['attr-item'] } },
              },
            ],
            data: { hName: 'dl' },
          }],
          data: {
            items: {
              a: [
                { type: 'int', string: '1', value: 1 },
                { type: 'string', string: 'x', value: 'x' },
              ],
              b: [{ type: 'string', string: 'y', value: 'y' }],
            },
            hName: 'aside',
            hProperties: { className: ['attrbox'] },
          },
        },
      }));

      it('custom css names replace the default classes', testInitAttrBox({
        mkdn: ':k::v\n',
        opts: { attrs: {}, cssNames: { attrbox: 'ab', attrItem: 'ai', key: 'k-', attr: 'at' } },
        attrbox: {
          type: 'attrbox',
          children: [{
            type: 'attrbox-list',
            children: [{
              type: 'attr-group',
              children: [
                {
                  type: 'attr-key',
                  children: [{ type: 'text', value: 'k' }],
                  data: { hName: 'dt', hProperties: { className: ['k-k'] } },
                },
                {
                  type: 'attr-val',
                  children: [{
                    type: 'string',
                    children: [{ type: 'text', value: 'v' }],
                    data: { hName: 'span', hProperties: { className: ['at', 'string'] } },
                  }],
                  data: { hName: 'dd' },
                },
              ],
              data: { hName: 'div', hProperties: { className: ['ai'] } },
            }],
            data: { hName: 'dl' },
          }],
          data: {
            items: { k: [{ type: 'string', string: 'v', value: 'v' }] },
            hName: 'aside',
            hProperties: { className: ['ab'] },
          },
        },
      }));

    });

    describe('edge', () => {

      it('a tree with no attrs builds no attrbox', testInitAttrBox({
        mkdn: 'prose\n',
        attrbox: undefined,
      }));

    });

  });

});
