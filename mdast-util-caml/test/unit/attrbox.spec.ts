import assert from 'node:assert/strict';

import type * as camlExtension from '@wikibonsai/micromark-extension-caml';

import type { AttrBoxNode, AttrGroupNode } from '../../src';
import {
  addAttrKey,
  addAttrVal,
  addWikiAttrString,
  buildAttrBox,
} from '../../src/lib/attrbox';


/** the builder options with every field filled, as initAttrBox passes them */
interface BuilderOpts {
  attrs: {
    render: boolean;
  };
  cssNames: camlExtension.OptCssNames;
}

const fullOpts: BuilderOpts = {
  attrs: { render: true },
  cssNames: {
    attr: 'attr',
    attrbox: 'attrbox',
    attrItem: 'attr-item',
    key: 'key__',
    wiki: 'wiki',
    invalid: 'invalid',
    reftype: 'reftype__',
    doctype: 'doctype__',
  },
};

function emptyGroup(): AttrGroupNode {
  return {
    type: 'attr-group',
    children: [],
    data: { hName: 'div', hProperties: { className: ['attr-item'] } },
  };
}

interface KeyParams {
  key: string | undefined;
  expected: unknown;
}

const testAddAttrKey = (params: KeyParams): (() => void) => (): void => {
  const group: AttrGroupNode = emptyGroup();
  addAttrKey(group, params.key, fullOpts);
  assert.deepStrictEqual(group.children, [params.expected]);
};

interface ValParams {
  val: camlExtension.AttrDataPrimitive;
  expected: unknown;
}

const testAddAttrVal = (params: ValParams): (() => void) => (): void => {
  const group: AttrGroupNode = emptyGroup();
  addAttrVal(group, 'k', params.val, fullOpts);
  assert.deepStrictEqual(group.children, [params.expected]);
};

interface WikiParams {
  filename: string;
  expected: unknown;
}

const testAddWikiAttrString = (params: WikiParams): (() => void) => (): void => {
  const group: AttrGroupNode = emptyGroup();
  addWikiAttrString(group, 'k', params.filename, fullOpts);
  assert.deepStrictEqual(group.children, [params.expected]);
};

interface BuildParams {
  attrData: camlExtension.AttrData;
  expected: AttrBoxNode;
}

const testBuildAttrBox = (params: BuildParams): (() => void) => (): void => {
  assert.deepStrictEqual(buildAttrBox(params.attrData, fullOpts), params.expected);
};

describe('attrbox', () => {

  describe('addAttrKey', () => {

    it('a key becomes a dt with the slugged key class', testAddAttrKey({
      key: ' My Key ',
      expected: {
        type: 'attr-key',
        children: [{ type: 'text', value: 'My Key' }],
        data: { hName: 'dt', hProperties: { className: ['key__my-key'] } },
      },
    }));

    it('a missing key becomes a dt with no class and the text key error', testAddAttrKey({
      key: undefined,
      expected: {
        type: 'attr-key',
        children: [{ type: 'text', value: 'key error' }],
        data: { hName: 'dt', hProperties: undefined },
      },
    }));

  });

  describe('addAttrVal', () => {

    it('a one-line value becomes a dd span with its type class', testAddAttrVal({
      val: { type: 'int', string: '1', value: 1 },
      expected: {
        type: 'attr-val',
        children: [{
          type: 'int',
          children: [{ type: 'text', value: '1' }],
          data: { hName: 'span', hProperties: { className: ['attr', 'int'] } },
        }],
        data: { hName: 'dd' },
      },
    }));

    it(
      'a multi-line value shows its resolved text with br elements and kept indents',
      testAddAttrVal({
        val: {
          type: 'string',
          string: '|\n'
                + '  a\n'
                + '    b\n',
          value: 'a\n'
               + '  b\n',
        },
        expected: {
          type: 'attr-val',
          children: [{
            type: 'string',
            children: [{
              type: 'text',
              value: 'a\n'
                   + '  b\n',
            }],
            data: {
              hName: 'span',
              hProperties: { className: ['attr', 'string'] },
              hChildren: [
                { type: 'text', value: 'a' },
                { type: 'element', tagName: 'br', properties: {}, children: [] },
                { type: 'text', value: '  b' },
                { type: 'element', tagName: 'br', properties: {}, children: [] },
              ],
            },
          }],
          data: { hName: 'dd' },
        },
      }),
    );

    it('a value with no type gets the valtype-error class', testAddAttrVal({
      val: { type: '', string: 'v', value: 'v' },
      expected: {
        type: 'attr-val',
        children: [{
          type: '',
          children: [{ type: 'text', value: 'v' }],
          data: { hName: 'span', hProperties: { className: ['attr', 'valtype-error'] } },
        }],
        data: { hName: 'dd' },
      },
    }));

  });

  describe('addWikiAttrString', () => {

    it('a wiki value becomes a string span showing the literal wikiref', testAddWikiAttrString({
      filename: 'fname-a',
      expected: {
        type: 'attr-val',
        children: [{
          type: 'wikiattr',
          children: [{ type: 'text', value: '[[fname-a]]' }],
          data: { hName: 'span', hProperties: { className: ['attr', 'string'] } },
        }],
        data: { hName: 'dd' },
      },
    }));

  });

  describe('buildAttrBox', () => {

    it('no attr data builds an attrbox with an empty list', testBuildAttrBox({
      attrData: {},
      expected: {
        type: 'attrbox',
        children: [{ type: 'attrbox-list', children: [], data: { hName: 'dl' } }],
        data: { items: {}, hName: 'aside', hProperties: { className: ['attrbox'] } },
      } as AttrBoxNode,
    }));

  });

});
