import assert from 'node:assert/strict';

import { parse } from 'micromark/lib/parse';
import { preprocess } from 'micromark/lib/preprocess';
import { postprocess } from 'micromark/lib/postprocess';
import type { Event } from 'micromark-util-types';

import { syntaxCaml } from '../../src';


interface EnterExitParams {
  mkdn: string;
  count: number; // attrBox enter count == exit count
}

interface KeyTextParams {
  mkdn: string;
  key: string; // text of the attrKey exit token
}

interface ValTextParams {
  mkdn: string;
  vals: string[]; // text of each attrVal exit token, in order
  trim?: boolean; // comma list items carry their leading space in the token
}

interface BoundaryParams {
  mkdn: string;
  tokenType: string; // enter event to inspect
  column: number;
  line?: number;
}

interface ListEndParams {
  mkdn: string;
  line: number; // line the paragraph after the list starts on
}

/**
 * Helper: run micromark's low-level parse pipeline and return the
 * resolved event list so we can inspect token types and boundaries.
 */
function getEvents(mkdn: string): Event[] {
  const parser = parse({ extensions: [syntaxCaml()] });
  const chunks = preprocess()(mkdn, undefined, true);
  const events = postprocess(parser.document().write(chunks));
  return events;
}

/**
 * Helper: extract events matching a given token type.
 */
function filterEvents(events: Event[], tokenType: string): Event[] {
  return events.filter((e) => e[1].type === tokenType);
}

/**
 * Helper: get the source text for a token from an event, using the
 * token's start/end points to slice the original markdown.
 */
function tokenText(mkdn: string, event: Event): string {
  const lines = mkdn.split('\n');
  const start = event[1].start;
  const end = event[1].end;

  if (start.line === end.line) {
    return lines[start.line - 1].slice(start.column - 1, end.column - 1);
  }

  // multi-line: stitch together
  const parts: string[] = [];
  for (let line = start.line; line <= end.line; line++) {
    const lineText = lines[line - 1] || '';
    if (line === start.line) {
      parts.push(lineText.slice(start.column - 1));
    } else if (line === end.line) {
      parts.push(lineText.slice(0, end.column - 1));
    } else {
      parts.push(lineText);
    }
  }
  return parts.join('\n');
}

// runners

const testEnterExit = (params: EnterExitParams): (() => void) => (): void => {
  const attrBoxEvents: Event[] = filterEvents(getEvents(params.mkdn), 'attrBox');
  const enters: Event[] = attrBoxEvents.filter((e) => e[0] === 'enter');
  const exits: Event[] = attrBoxEvents.filter((e) => e[0] === 'exit');
  assert.strictEqual(enters.length, params.count, `should have ${params.count} attrBox enter(s)`);
  assert.strictEqual(exits.length, params.count, `should have ${params.count} attrBox exit(s)`);
};

const testKeyText = (params: KeyTextParams): (() => void) => (): void => {
  const keyEvents: Event[] = filterEvents(getEvents(params.mkdn), 'attrKey');
  assert.ok(keyEvents.length > 0, 'should have attrKey events');
  // find the exit event (has the final boundaries)
  const keyExit: Event | undefined = keyEvents.find((e) => e[0] === 'exit');
  assert.ok(keyExit, 'should have an attrKey exit event');
  assert.strictEqual(tokenText(params.mkdn, keyExit!), params.key);
};

const testValText = (params: ValTextParams): (() => void) => (): void => {
  const valEvents: Event[] = filterEvents(getEvents(params.mkdn), 'attrVal');
  const valExits: Event[] = valEvents.filter((e) => e[0] === 'exit');
  assert.strictEqual(
    valExits.length,
    params.vals.length,
    `should have ${params.vals.length} attrVal exit(s)`,
  );
  const texts: string[] = valExits.map((e) => tokenText(params.mkdn, e));
  assert.deepStrictEqual(params.trim ? texts.map((t) => t.trim()) : texts, params.vals);
};

const testBoundary = (params: BoundaryParams): (() => void) => (): void => {
  const events: Event[] = filterEvents(getEvents(params.mkdn), params.tokenType);
  const enter: Event | undefined = events.find((e) => e[0] === 'enter');
  assert.ok(enter, `should have ${params.tokenType} enter`);
  assert.strictEqual(
    enter![1].start.column,
    params.column,
    `${params.tokenType} should start at column ${params.column}`,
  );
  if (params.line !== undefined) {
    assert.strictEqual(
      enter![1].start.line,
      params.line,
      `${params.tokenType} should start at line ${params.line}`,
    );
  }
};

const testListEnd = (params: ListEndParams): (() => void) => (): void => {
  // go
  const events: Event[] = getEvents(params.mkdn);
  // assert
  const boxExit: number = events.findIndex(
    (e: Event): boolean => (e[0] === 'exit') && (e[1].type === 'attrBox'),
  );
  const paragraphEnter: number = events.findIndex(
    (e: Event): boolean => (e[0] === 'enter')
                        && (e[1].type === 'paragraph')
                        && (e[1].start.line === params.line),
  );
  assert.ok(boxExit > -1, 'should have an attrBox exit');
  assert.ok(paragraphEnter > -1, `should have a paragraph starting at line ${params.line}`);
  assert.ok(boxExit < paragraphEnter, 'the attrBox should exit before the paragraph enters');
};

describe('micromark token assertions', () => {

  describe('attrBox enter/exit events', () => {

    it('single prefixed attr should have matching attrBox enter and exit', testEnterExit({
      mkdn: ':title::Hello World\n',
      count: 1,
    }));

    it('single unprefixed attr should have matching attrBox enter and exit', testEnterExit({
      mkdn: 'title::Hello World\n',
      count: 1,
    }));

    it('multiple attrs should each have their own attrBox enter/exit pair', testEnterExit({
      mkdn: ':title::Hello\n'
          + ':author::World\n',
      count: 2,
    }));

  });

  describe('attrKey token content', () => {

    it('prefixed attr key should contain correct text', testKeyText({
      mkdn: ':title::value\n',
      key: 'title',
    }));

    it('unprefixed attr key should contain correct text', testKeyText({
      mkdn: 'author::value\n',
      key: 'author',
    }));

    it('key with spaces should preserve internal spaces', testKeyText({
      mkdn: ':my key::value\n',
      key: 'my key',
    }));

  });

  describe('attrVal token content', () => {

    it('single value should contain correct text', testValText({
      mkdn: ':title::Hello World\n',
      vals: ['Hello World'],
    }));

    it('comma-separated values should produce multiple attrVal tokens', testValText({
      mkdn: ':tags::foo, bar, baz\n',
      vals: ['foo', 'bar', 'baz'],
      trim: true,
    }));

    it('mkdn list values should produce multiple attrVal tokens', testValText({
      mkdn: ':tags::\n'
          + '- alpha\n'
          + '- beta\n',
      vals: ['alpha', 'beta'],
    }));

  });

  describe('token boundaries', () => {

    it('attrBox should span from start of line to end of attr', testBoundary({
      mkdn: ':title::value\n',
      tokenType: 'attrBox',
      column: 1,
      line: 1,
    }));

    // prefix ':' is column 1, so key starts at column 2
    it('attrKey start column should account for prefix marker', testBoundary({
      mkdn: ':title::value\n',
      tokenType: 'attrKey',
      column: 2,
    }));

    it('unprefixed attrKey should start at column 1', testBoundary({
      mkdn: 'title::value\n',
      tokenType: 'attrKey',
      column: 1,
    }));

  });

  describe('attrBox ends with its list', () => {

    it('a block item after an inline item; the attrBox exits before the prose', testListEnd({
      mkdn: ':tag::\n'
          + '- a\n'
          + '- |\n'
          + '  line one\n'
          + '\n'
          + 'some text\n',
      line: 6,
    }));

    it('a block-only list; the attrBox exits before the prose', testListEnd({
      mkdn: ':tag::\n'
          + '- |\n'
          + '  line one\n'
          + '\n'
          + 'some text\n',
      line: 5,
    }));

    it('prose on the line after the block; the attrBox exits before it', testListEnd({
      mkdn: ':tag::\n'
          + '- |\n'
          + '  line one\n'
          + 'some text\n',
      line: 4,
    }));

    it('prose before and after; the attrBox exits before the later prose', testListEnd({
      mkdn: 'intro\n'
          + '\n'
          + ':tag::\n'
          + '- |\n'
          + '  line one\n'
          + '\n'
          + 'some text\n',
      line: 7,
    }));

  });

});
