import assert from 'node:assert/strict';
import * as Uni from 'unist';
import { toMarkdown } from 'mdast-util-to-markdown';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { defu } from 'defu';

import * as camlExtension from '@wikibonsai/micromark-extension-caml';

import type { TestCaseMdast, TestCaseMdastBuilder } from '../types';
import type {
  AttrBoxNode,
  AttrBoxDataNode,
} from '../../src/util/types';
import { visitNodeType } from '../util/patch-visit-util';
import { initAttrBox, fromMarkdownCaml, toMarkdownCaml } from '../../src';
import { mdastBuilderCases, mdastCases } from '../cases';


// setup

/**
 * never assigned in this suite (the render-only beforeEach below is commented out);
 * defu treats undefined as an empty layer, so the merge is a no-op by design
 */
let mockOpts: Partial<camlExtension.CamlOptions> | undefined;
let i: number = 0;

function runFromMarkdown(contextMsg: string, tests: TestCaseMdast[]): void {
  context(contextMsg, () => {

    for(const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      it(desc, () => {
        // test vars
        // merge suite options with case options
        const opts: Partial<camlExtension.CamlOptions> = defu(mockOpts, test.opts);
        const mkdn: string = test.mkdn;
        const expdNode: Partial<AttrBoxDataNode> = test.node as AttrBoxDataNode;
        // setup / go
        const actlAst: any = fromMarkdown(mkdn, {
          extensions: [camlExtension.syntaxCaml()],
          mdastExtensions: [
            fromMarkdownCaml(opts),
          ],
        } as any);
        // assert
        let visited: boolean = false;
        visitNodeType(actlAst, expdNode.type as string, (actlNode: any) => {
          visited = true;
          assert.strictEqual(actlNode.type, expdNode.type);
          assert.deepStrictEqual(actlNode.data, expdNode.data);
        });
        if (!visited) {
          console.error('ast node not visited');
        }
        assert.strictEqual(visited, true);
      });
    }

  });
}

function runToMarkdown(contextMsg: string, tests: TestCaseMdast[]): void {
  context(contextMsg, () => {

    for(const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      it(desc, () => {
        // test vars
        // merge suite options with case options
        const opts: Partial<camlExtension.CamlOptions> = defu(mockOpts, test.opts);
        const node: Partial<AttrBoxDataNode> = test.node as AttrBoxDataNode;
        const expdMkdn: string = test.mkdn;
        // setup
        // build mdast: mdast nodes will normally appear in paragraph
        //            context, which can affect symbol escaping
        const paragraph: Uni.Parent = {
          type: 'paragraph',
          children: [node as AttrBoxDataNode],
        };
        const root: Uni.Parent = {
          type: 'root',
          children: [paragraph],
        };
        // go
        // @ts-expect-error: "Argument of type 'Parent<Node<Data>, Data>'
        // is not assignable to parameter of type 'Node'."
        const actlMkdn: string = toMarkdown(root, {
          extensions: [toMarkdownCaml(opts)],
        });
        // assert
        assert.strictEqual(actlMkdn, expdMkdn);
      });
    }

  });
}

function runInitAttrBox(contextMsg: string, tests: TestCaseMdastBuilder[]): void {
  context(contextMsg, () => {

    for(const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      it(desc, () => {
        // test vars
        // merge suite options with case options
        const opts: any = defu(test.opts, mockOpts);
        const inNodes: AttrBoxDataNode[] = test.inNodes as AttrBoxDataNode[];
        const expdOutNode: AttrBoxNode = test.outNode as AttrBoxNode;
        // setup
        // build ast: ast nodes will normally appear in paragraph
        //            context, which can affect symbol escaping
        const paragraph: Uni.Parent = {
          type: 'paragraph',
          children: inNodes,
        };
        const root: Uni.Parent = {
          type: 'root',
          children: [paragraph],
        };
        const actlOutNode: AttrBoxNode | undefined = initAttrBox(root, opts);
        assert.deepStrictEqual(actlOutNode, expdOutNode);
      });
    }

  });
}

// caml mdast extension ALONE (no wikirefs). node-shape (mkdn -> mdast), roundtrip
// (mdast -> mkdn), attrbox builder, + the wiki-value-as-string-span regression. The
// co-registered coexistence tests live in nodes-w-wiki.spec.ts.
describe('caml alone (no wikirefs)', () => {

  // beforeEach(() => {
  //   mockOpts = makeMockOptsForRenderOnly();
  // });

  runFromMarkdown('mkdn -> mdast', mdastCases);
  runToMarkdown('mdast -> mkdn', mdastCases);
  runInitAttrBox('build attrbox', mdastBuilderCases);

  // regression: caml does NOT resolve wiki values — a wiki attr renders as a plain
  // string span (hName 'span', class [attr, wiki, keyslug], text [[fname]]), never
  // crashing on the primitive path. (Resolution to a link is a co-registered
  // remark-wikirefs concern.)
  it('wiki attr renders a string span, not an anchor (no crash)', () => {
    const dataNode: any = {
      type: 'attrbox-data',
      data: { items: { 'attrtype': [ { type: 'wiki', value: 'some-note' } ] } },
    };
    const root: Uni.Parent = {
      type: 'root',
      children: [ { type: 'paragraph', children: [dataNode] } as any ],
    };
    let out: AttrBoxNode | undefined;
    assert.doesNotThrow(() => { out = initAttrBox(root, {}); });
    const json: string = JSON.stringify(out);
    assert.ok(json.includes('"hName":"span"'), 'wiki value renders as a span');
    assert.ok(json.includes('[[some-note]]'), 'shows the literal [[fname]]');
    assert.ok(json.includes('"attrtype"'), 'className carries the keyslug');
    assert.ok(!json.includes('href'), 'no href — caml does not resolve');
  });

});
