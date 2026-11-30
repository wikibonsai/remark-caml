import assert from 'node:assert/strict';
import { defu } from 'defu';
import * as Uni from 'unist';
import { Processor, unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkStringify from 'remark-stringify';

import type * as camlExtension from '@wikibonsai/micromark-extension-caml';
import type * as camlUtil from '@wikibonsai/mdast-util-caml';
import { makeMockOptsForRenderOnly } from '@wikibonsai/wikirefs-spec';

import { remarkCaml } from '../../src';
import type { TestCaseMdast } from '../../../mdast-util-caml/test/types';
import { visitNodeType } from '../../../mdast-util-caml/test/util/visit';
import { mdastCases } from '../../../mdast-util-caml/test/cases';


// mdast node-shape tests (mkdn -> mdast, mdast -> mkdn). the html render tests live in
// render-wo-wiki.spec.ts / render-w-wiki.spec.ts (which share ./setup).

const mockOpts: Partial<camlExtension.CamlOptions> = makeMockOptsForRenderOnly();

function runMkdnToMdast(contextMsg: string, tests: TestCaseMdast[]): void {
  context(contextMsg, () => {

    let i: number = 0;
    for(const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      it(desc, () => {
        // merge suite options with case options
        const opts: Partial<camlExtension.CamlOptions> = defu(mockOpts, test.opts);
        const mkdn: string = test.mkdn;
        const expdNode: Partial<camlUtil.AttrBoxNode> = test.node as camlUtil.AttrBoxNode;
        // setup / go
        const processor: Processor = unified().use(remarkParse)
          .use(remarkCaml, opts);
        const actlAst: Uni.Parent = processor.parse(mkdn) as Uni.Parent;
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

function runMdastToMkdn(contextMsg: string, tests: TestCaseMdast[]): void {
  context(contextMsg, () => {

    let i: number = 0;
    for(const test of tests) {
      const desc: string = `[${('00' + (++i)).slice(-3)}] ` + (test.descr || '');
      it(desc, () => {
        // merge suite options with case options
        const opts: Partial<camlExtension.CamlOptions> = defu(mockOpts, test.opts);
        const node: Partial<camlUtil.AttrBoxNode> = test.node as camlUtil.AttrBoxNode;
        const expdMkdn: string = test.mkdn;
        // build ast: ast nodes will normally appear in paragraph
        //            context, which can affect symbol escaping
        const paragraph: Uni.Parent = {
          type: 'paragraph',
          children: [node as camlUtil.AttrBoxNode],
        };
        const root: Uni.Parent = {
          type: 'root',
          children: [paragraph],
        };
        const processor: Processor = unified().use(remarkStringify)
          .use(remarkCaml, opts);
        // go
        const actlMkdn: string = <string> processor.stringify(root);
        // assert
        assert.strictEqual(actlMkdn, expdMkdn);
      });
    }

  });
}

describe('remark-caml (mdast)', () => {

  describe('mdast', () => {

    runMkdnToMdast('mkdn -> mdast', mdastCases);
    runMdastToMkdn('mdast -> mkdn', mdastCases);

  });

});
