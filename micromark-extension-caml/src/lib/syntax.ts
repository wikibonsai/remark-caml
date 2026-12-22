/**
 * micromark syntax extension for caml attrs: a document (container) construct that
 * tokenizes `: key :: value` lines, comma lists, `- item` value lines, and block scalars
 */
import type { Code, Construct, Extension, Point } from 'micromark-util-types';
import { ConstructRecord } from 'micromark/dev/lib/create-tokenizer';
import { codes } from 'micromark-util-symbol/codes';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { ok as assert } from 'uvu/assert';
import type { Event } from 'micromark/dev/lib/compile';
import type { Tokenizer } from 'micromark/dev/lib/initialize/document';
import type { State, Effects, TokenizeContext } from 'micromark/dev/lib/create-tokenizer';
import type { Resolver } from 'micromark-util-types';
import { types as UnifiedTypeToken } from 'micromark-util-symbol/types';
import {
  markdownLineEnding,
  markdownLineEndingOrSpace,
  markdownSpace,
} from 'micromark-util-character';
import { factorySpace } from 'micromark-factory-space';

import * as caml from '@wikibonsai/caml';

import { CamlOptionOverrides } from '../util/types';
import { keyUsableCharCodes } from '../util/const';
import {
  markdownBullet,
  CamlToken,
} from '../util/const';


// markers inherited from caml-mkdn (the single source of truth), consumed char-by-char
// via `.charCodeAt()` / `.length` — mirrors micromark-extension-wikirefs' use of
// `wikirefs.CONST.MARKER.PREFIX` / `.TYPE`.

const keyPrefixMarker: string = caml.CONST.MARKER.KEY_PRFX;
const keyMarker: string = caml.CONST.MARKER.COL;

/**
 * internal line endings inside a multi-line block scalar. NOT `types.lineEnding`:
 * the default html compiler renders `lineEnding` as a literal '\n', which would leak
 * stray newlines before the attrbox. an unknown type has no compiler handler (emits
 * nothing); the block's raw text is still captured by the enclosing camlValTxt token
 * via sliceSerialize (position-based), so resolve() sees the whole block
 */
const camlValLineEnding: string = 'camlValLineEnding';

/** cross-line state carried on `self.containerState` (micromark restores it per line) */
interface CamlContainerState {
  open?: boolean;       // camlAttr enter emitted
  isListMkdn?: boolean; // this attr expects '- item' value lines on subsequent lines
  _closeFlow?: boolean; // micromark's document closes the current flow after this line
}

// caml is a micromark container (document) construct: its `continuation` runs BEFORE
// new-container detection, so it claims '- item' value lines and releases '> quote',
// '---' and plain lines, letting blockquote / setext form naturally without `concrete`.
//
// line 1 (single value, comma list, block scalar) is handled in `tokenize` (open); a
// block scalar spans lines as one camlValTxt token (html.ts sliceSerialize's it whole).
// later '- item' lines are handled one per line in `continuation` (one camlValTxt each).
// a bare key (`key::\n- item`) needs a non-consuming lookahead for a '- ' first item;
// if absent, the attr opens with an empty value.

/** micromark syntax extension: tokenizes caml attrs as a document construct */
export const syntaxCaml = (function (
  opts?: CamlOptionOverrides, // eslint-disable-line @typescript-eslint/no-unused-vars
): Extension {
  const document: ConstructRecord = {} as ConstructRecord;
  const construct: Construct = {
    name: 'caml',
    tokenize: tokenizeCamlOpen as Tokenizer,
    continuation: { tokenize: tokenizeCamlContinuation as Tokenizer },
    exit: exitCaml,
    resolveAll: resolveAttrs as Resolver,
  };
  // hooks                            // w/ prefix
  const hooks: Code[] = ([] as Code[]).concat([codes.colon])
                                      // w/out prefix
                                      .concat(Object.values(keyUsableCharCodes));
  // as a *document* construct, caml must NOT share a hook code with a core
  // container, or it hijacks / corrupts the container stack: '>' (blockquote) and the
  // list bullets '-' '*' '+'. none of these can legitimately start a caml key, so
  // drop them from the hooks.
  const containerCodes: Code[] = [codes.greaterThan, codes.dash, codes.asterisk, codes.plusSign];
  for (const code of hooks) {
    if (code !== null && !containerCodes.includes(code)) {
      document[code] = construct;
    }
  }
  // assemble extension
  // raw html is text: `disable.null` names constructs micromark skips, so a tag opens no
  // html block (htmlFlow) or inline html (htmlText) and the attr beside it parses
  return { document, disable: { null: ['htmlFlow', 'htmlText'] } };

  // construct functions

  function resolveAttrs(this: Resolver, events: Event[]): Event[] {
    // current index
    let index: number = -1;

    while (++index < events.length) {
      // convert wikiattr token types to caml-friendly token types
      if (events[index][1].type.indexOf('caml') === 0) {
        switch (events[index][1].type as string) {
        // caml primitives
          case CamlToken.camlAttr:
            if (events[index][0] === 'enter') {
              (events[index][1] as any).type = 'attrBox';
            }
            if (events[index][0] === 'exit') {
              (events[index][1] as any).type = 'attrBox';
            }
            break;
          case CamlToken.camlKeyTxt:
            (events[index][1] as any).type = 'attrKey';
            break;
          case CamlToken.camlValTxt:
            (events[index][1] as any).type = 'attrVal';
            break;
          default: { break; }
        }
      }
    }
    return events;
  }

  // container exit: close the camlAttr token opened in `tokenizeCamlOpen`.
  function exitCaml(this: TokenizeContext, effects: Effects): void {
    effects.exit(CamlToken.camlAttr as any);
  }

  // OPEN (line 1): key + same-line value / comma list / multi-line block, OR bare key
  // followed (lookahead) by a '- item' list first line.
  function tokenizeCamlOpen (
    this: TokenizeContext,
    effects: Effects,
    ok: State,
    nok: State,
  ): State {
    // skip '@typescript-eslint/no-this-alias'
    // eslint-disable-next-line
    const self: TokenizeContext = this;
    const state: CamlContainerState = (self.containerState || {}) as CamlContainerState;
    // in-
    let inListComma: boolean;
    // is-
    let isListComma: boolean;
    // has-
    let hasKey: boolean;
    let hasValue: boolean;
    // consumed-
    let consumedKeyWhiteSpace: boolean;
    // cursors
    let cursorKeyPrefixMarker: number = 0;
    let cursorKeyMarker: number = 0;
    // escape comma-separation when in double or single quotes
    let inDoubleQuote: boolean = false;
    let inSingleQuote: boolean = false;
    // typed wikilink detection: track consecutive closing brackets
    let closeBracketCount: number = 0;
    // labelled-wikilink detection: net '[' vs ']' depth, to spot a pipe inside '[[ ]]'
    let bracketDepth: number = 0;

    return start;

    function start (code: Code): State | void {
      // 'attr' must start at the start of a line
      // from: https://github.com/micromark/micromark-extension-frontmatter/blob/main/dev/lib/syntax.js#L75
      const position: Point = self.now();
      const lineFirstChar: boolean = (position.column === 1);
      if (!lineFirstChar) {
        return nok(code);
      }
      effects.enter(CamlToken.camlAttr as any);
      state.open = true;
      // w/ prefix
      if (code === codes.colon) {
        effects.enter(CamlToken.camlKeyPrfxMarker as any);
        return consumeKeyPrefixMarker(code);
      }
      // w/out prefix
      if ((code !== null) && caml.RGX.VALID_CHARS.KEY.test(String.fromCharCode(code))) {
        effects.enter(CamlToken.camlKeyTxt as any);
        return consumeKeyTxt(code);
      }
      // invalid
      return nok(code);
    }

    function consumeKeyPrefixMarker (code: Code): State | void {
      // end
      if (cursorKeyPrefixMarker === keyPrefixMarker.length) {
        effects.exit(CamlToken.camlKeyPrfxMarker as any);
        effects.enter(CamlToken.camlKeyTxt as any);
        return consumeKeyTxt(code);
      }
      // invalid
      if (code !== keyPrefixMarker.charCodeAt(cursorKeyPrefixMarker)) {
        return nok(code);
      }
      // continue...
      effects.consume(code);
      cursorKeyPrefixMarker++;
      return consumeKeyPrefixMarker;
    }

    function consumeKeyTxt (code: Code): State | void {
      // end
      if (code === keyMarker.charCodeAt(cursorKeyMarker)) {
        if (!hasKey) return nok(code);
        effects.exit(CamlToken.camlKeyTxt as any);
        effects.enter(CamlToken.camlKeyMarker as any);
        return consumeKeyMarker(code);
      }
      // invalid
      if (markdownLineEnding(code) || code === codes.eof) {
        return nok(code);
      }
      if (!caml.RGX.VALID_CHARS.KEY.test(String.fromCharCode(code))) {
        return nok(code);
      }
      // continue
      if (!markdownLineEndingOrSpace(code)) {
        hasKey = true;
      }
      effects.consume(code);
      return consumeKeyTxt;
    }

    function consumeKeyMarker (code: Code): State | void {
      // end
      if (cursorKeyMarker === keyMarker.length) {
        effects.exit(CamlToken.camlKeyMarker as any);
        return forkKind(code);
      }
      // invalid
      if (code !== keyMarker.charCodeAt(cursorKeyMarker)) {
        return nok(code);
      }
      // continue
      effects.consume(code);
      cursorKeyMarker++;
      return consumeKeyMarker;
    }

    function forkKind (code: Code): State | void {
      // one whitespace is allowed for padding between marker '::' and value
      if (markdownSpace(code)) {
        if (consumedKeyWhiteSpace) {
          return nok(code);
        }
        consumedKeyWhiteSpace = true;
        effects.enter(UnifiedTypeToken.whitespace);
        effects.consume(code);
        effects.exit(UnifiedTypeToken.whitespace);
        return forkKind;
      }
      // bare key: lookahead (non-consuming) for a '- ' first item. if present -> open
      // as an mkdn-list container (value lines claimed by `continuation`). if absent
      // -> an empty-value attr (html.ts resolves it to null); continuation releases
      // the next line, so `key::\n> quote` / `key::\n---` still form after it.
      if (markdownLineEnding(code) || code === codes.eof) {
        return effects.check(
          { partial: true, tokenize: lookaheadListItem as any },
          onListConfirmed,
          onEmptyValue,
        )(code);
      }
      // multi-line string indicator (>, |, >-, >+, |-, |+): a single block-scalar
      // value that spans following indented/blank lines. consumed whole here (one
      // camlValTxt token) so html.ts can sliceSerialize the entire block.
      if (code === codes.greaterThan || code === codes.verticalBar) {
        isListComma = true;
        effects.enter(CamlToken.camlValTxt as any);
        return consumeMultiLineIndicator(code);
      }
      // single / first comma
      if ((code !== null) && caml.RGX.VALID_CHARS.VAL.test(String.fromCharCode(code))) {
        isListComma = true;
        effects.enter(CamlToken.camlValTxt as any);
        return consumeValue(code);
      }
      return nok(code);
    }

    // bare key confirmed as an mkdn list (a '- ' item follows). open with no value
    // yet; the value lines are claimed by `continuation`. ok at the line ending
    // (document then feeds an empty flow line; continuation runs on the next line).
    function onListConfirmed (code: Code): State | void {
      state.isListMkdn = true;
      // a bare key with a list is a valid attr even though open emitted no value.
      hasValue = true;
      return done(code);
    }

    // bare key with no '- item' list: a valid attr with an empty value (no camlValTxt).
    function onEmptyValue (code: Code): State | void {
      hasValue = true;
      return done(code);
    }

    function consumeListComma (code: Code): State | void {
      // continue
      if (markdownSpace(code)) {
        return factorySpace(effects, consumeListComma, UnifiedTypeToken.whitespace)(code);
      }
      if (code === codes.comma) {
        inListComma = true;
        effects.enter(CamlToken.camlListComma as any);
        effects.consume(code);
        effects.exit(CamlToken.camlListComma as any);
        return consumeListComma;
      }
      // end
      if (hasValue && (markdownLineEnding(code) || (code === codes.eof))) {
        return done(code);
      }
      // multi-line indicators in comma lists are treated as literal values
      if ((code !== null) && caml.RGX.VALID_CHARS.VAL.test(String.fromCharCode(code))) {
        if (!inListComma) { return nok(code); }
        effects.enter(CamlToken.camlValTxt as any);
        return consumeValue(code);
      }
      return nok(code);
    }

    function consumeValue (code: Code): State | void {
      // end
      if ((!inDoubleQuote && !inSingleQuote && (code === codes.comma))
        || markdownLineEnding(code)
        || (code === codes.eof)
      ) {
        if (!hasValue) { return nok(code); }
        closeBracketCount = 0;
        bracketDepth = 0;
        effects.exit(CamlToken.camlValTxt as any);
        // list-comma-separated
        if (isListComma) {
          return consumeListComma(code);
        }
        return done(code);
      }
      // invalid
      if ((code === null) || !caml.RGX.VALID_CHARS.VAL.test(String.fromCharCode(code))) {
        return nok(code);
      }
      // reject typed wikilinks: content after ']]' means this is a
      // typed wikilink (e.g. ':linktype::[[target]].'), not a wikiattr
      if (closeBracketCount >= 2
        && code !== codes.rightSquareBracket
        && code !== codes.comma
        && !markdownSpace(code)
      ) {
        return nok(code);
      }
      // track consecutive closing brackets.
      if (code === codes.rightSquareBracket) {
        closeBracketCount++;
      } else if (!markdownSpace(code)) {
        closeBracketCount = 0;
      }
      // track net bracket depth for labelled-wikilink detection
      if (code === codes.leftSquareBracket) {
        bracketDepth++;
      } else if (code === codes.rightSquareBracket && bracketDepth > 0) {
        bracketDepth--;
      }
      // labelled / headered wikilinks are typed wikilinks, not attrs
      if ((code === codes.verticalBar || code === codes.numberSign) && bracketDepth >= 2) {
        return nok(code);
      }
      // continue
      if (!markdownLineEndingOrSpace(code)) {
        hasValue = true;
        if (codes.quotationMark === code) {
          inDoubleQuote = !inDoubleQuote;
        }
        if (codes.apostrophe === code) {
          inSingleQuote = !inSingleQuote;
        }
      }
      effects.consume(code);
      return consumeValue;
    }

    // multi-line string: consume indicator (>, |, >-, >+, |-, |+)
    function consumeMultiLineIndicator (code: Code): State | void {
      if (code === codes.greaterThan || code === codes.verticalBar) {
        effects.consume(code);
        return consumeMultiLineIndicatorSuffix;
      }
      return nok(code);
    }

    function consumeMultiLineIndicatorSuffix (code: Code): State | void {
      if (code === codes.dash || code === codes.plusSign) {
        effects.consume(code);
        return consumeMultiLineExpectNewline;
      }
      if (markdownLineEnding(code)) {
        return consumeMultiLineExpectNewline(code);
      }
      return nok(code);
    }

    function consumeMultiLineExpectNewline (code: Code): State | void {
      if (markdownLineEnding(code)) {
        hasValue = true;
        return consumeMultiLineAtLineEnding(code);
      }
      return nok(code);
    }

    function consumeMultiLineAtLineEnding (code: Code): State | void {
      if (markdownLineEnding(code) || code === codes.eof) {
        return effects.attempt(
          { partial: true, tokenize: consumeMultiLineLineEnding as any },
          consumeMultiLineContentRest,
          consumeMultiLineDone,
        )(code);
      }
      return consumeMultiLineDone(code);
    }

    function consumeMultiLineContentRest (code: Code): State | void {
      if (markdownLineEnding(code) || code === codes.eof) {
        return consumeMultiLineAtLineEnding(code);
      }
      effects.consume(code);
      return consumeMultiLineContentRest;
    }

    function consumeMultiLineDone (code: Code): State | void {
      effects.exit(CamlToken.camlValTxt as any);
      return done(code);
    }

    // fin(ish) — open ends here. do NOT exit camlAttr (that is the container's job,
    // in exitCaml). just validate and ok at the line ending / eof.
    function done (code: Code): State | void {
      if (!markdownLineEnding(code) && (code !== codes.eof)) { return nok(code); }
      if (!hasKey || !hasValue) { return nok(code); }
      return ok(code);
    }
  }

  // CONTINUATION: runs at the start of each subsequent line. only mkdn-list attrs
  // continue (claiming '- item' value lines). everything else releases the line
  // (nok) so blockquotes / thematic breaks / paragraphs form after the attr.
  function tokenizeCamlContinuation (
    this: TokenizeContext,
    effects: Effects,
    ok: State,
    nok: State,
  ): State {
    // eslint-disable-next-line
    const self: TokenizeContext = this;
    const state: CamlContainerState = (self.containerState || {}) as CamlContainerState;
    let cursorListBulletMarker: number = 0;
    let hasValue: boolean = false;
    let closeBracketCount: number = 0;
    let bracketDepth: number = 0;
    let inDoubleQuote: boolean = false;
    let inSingleQuote: boolean = false;

    return start;

    function start (code: Code): State | void {
      // only mkdn-list attrs continue across lines
      if (!state.isListMkdn) { return nok(code); }
      if (code === codes.eof) { return nok(code); }
      // optional leading indentation before the bullet
      return factorySpace(effects, atBullet, UnifiedTypeToken.linePrefix)(code);
    }

    function atBullet (code: Code): State | void {
      if (!markdownBullet(code)) { return nok(code); }
      return consumeListBullet(code);
    }

    // a mkdn-list bullet is a bullet char (-*+) followed by a SINGLE space, per
    // caml-mkdn's canonical RGX.MARKER.BULLET.
    function consumeListBullet (code: Code): State | void {
      const bulletAndSpace: number = 2;
      // end
      if (cursorListBulletMarker === bulletAndSpace) {
        effects.exit(CamlToken.camlListBullet as any);
        // a list item may itself be a multi-line block scalar ('- |' / '- >'),
        // spanning subsequent indented lines. one camlValTxt token, consumed whole.
        if (code === codes.greaterThan || code === codes.verticalBar) {
          effects.enter(CamlToken.camlValTxt as any);
          return consumeMultiLineIndicator(code);
        }
        effects.enter(CamlToken.camlValTxt as any);
        return consumeValue(code);
      }
      // position 0: require a bullet char (-*+)
      if (cursorListBulletMarker === 0) {
        if (!markdownBullet(code)) { return nok(code); }
        effects.enter(CamlToken.camlListBullet as any);
        effects.consume(code);
        cursorListBulletMarker++;
        return consumeListBullet;
      }
      // position 1: require EXACTLY one space after the bullet char
      if (!markdownSpace(code)) { return nok(code); }
      cursorListBulletMarker++;
      effects.consume(code);
      return consumeListBullet;
    }

    // one mkdn-list item value: runs to the line ending / eof (one camlValTxt token).
    function consumeValue (code: Code): State | void {
      // end
      if (markdownLineEnding(code) || (code === codes.eof)) {
        if (!hasValue) { return nok(code); }
        effects.exit(CamlToken.camlValTxt as any);
        return ok(code);
      }
      // invalid
      if ((code === null) || !caml.RGX.VALID_CHARS.VAL.test(String.fromCharCode(code))) {
        return nok(code);
      }
      // reject typed wikilinks
      if (closeBracketCount >= 2
        && code !== codes.rightSquareBracket
        && code !== codes.comma
        && !markdownSpace(code)
      ) {
        return nok(code);
      }
      if (code === codes.rightSquareBracket) {
        closeBracketCount++;
      } else if (!markdownSpace(code)) {
        closeBracketCount = 0;
      }
      if (code === codes.leftSquareBracket) {
        bracketDepth++;
      } else if (code === codes.rightSquareBracket && bracketDepth > 0) {
        bracketDepth--;
      }
      if (code === codes.verticalBar && bracketDepth >= 2) {
        return nok(code);
      }
      // continue
      if (!markdownLineEndingOrSpace(code)) {
        hasValue = true;
        if (codes.quotationMark === code) {
          inDoubleQuote = !inDoubleQuote;
        }
        if (codes.apostrophe === code) {
          inSingleQuote = !inSingleQuote;
        }
      }
      effects.consume(code);
      return consumeValue;
    }

    // multi-line block scalar as a mkdn-list item value: consume the indicator
    // (>, |, >-, >+, |-, |+) then the following indented/blank lines as ONE
    // camlValTxt token (spanning lines within this single continuation run).
    function consumeMultiLineIndicator (code: Code): State | void {
      if (code === codes.greaterThan || code === codes.verticalBar) {
        effects.consume(code);
        return consumeMultiLineIndicatorSuffix;
      }
      return nok(code);
    }

    function consumeMultiLineIndicatorSuffix (code: Code): State | void {
      if (code === codes.dash || code === codes.plusSign) {
        effects.consume(code);
        return consumeMultiLineExpectNewline;
      }
      if (markdownLineEnding(code)) {
        return consumeMultiLineExpectNewline(code);
      }
      return nok(code);
    }

    function consumeMultiLineExpectNewline (code: Code): State | void {
      if (markdownLineEnding(code)) {
        hasValue = true;
        return consumeMultiLineAtLineEnding(code);
      }
      return nok(code);
    }

    function consumeMultiLineAtLineEnding (code: Code): State | void {
      if (markdownLineEnding(code) || code === codes.eof) {
        return effects.attempt(
          { partial: true, tokenize: consumeMultiLineLineEnding as any },
          consumeMultiLineContentRest,
          consumeMultiLineDone,
        )(code);
      }
      return consumeMultiLineDone(code);
    }

    function consumeMultiLineContentRest (code: Code): State | void {
      if (markdownLineEnding(code) || code === codes.eof) {
        return consumeMultiLineAtLineEnding(code);
      }
      effects.consume(code);
      return consumeMultiLineContentRest;
    }

    function consumeMultiLineDone (code: Code): State | void {
      effects.exit(CamlToken.camlValTxt as any);
      // the block's lines skip the flow, so its positions fall behind and a later
      // paragraph reads as a lazy line inside the attr; this line starts a fresh flow
      state._closeFlow = true;
      return ok(code);
    }
  }

  // partial tokenizers

  // non-consuming lookahead: is the NEXT line a '- ' mkdn-list item? (used by open to
  // disambiguate a bare `key::` from a paragraph/blockquote/thematic-break.)
  function lookaheadListItem (this: Tokenizer, effects: Effects, ok: State, nok: State): State {
    return start;

    function start (code: Code): State | void {
      if (!markdownLineEnding(code)) { return nok(code); }
      effects.enter(UnifiedTypeToken.lineEnding);
      effects.consume(code);
      effects.exit(UnifiedTypeToken.lineEnding);
      return prefix;
    }

    function prefix (code: Code): State | void {
      return factorySpace(effects, atBullet, UnifiedTypeToken.linePrefix)(code);
    }

    function atBullet (code: Code): State | void {
      if (!markdownBullet(code)) { return nok(code); }
      effects.enter(UnifiedTypeToken.data);
      effects.consume(code);
      effects.exit(UnifiedTypeToken.data);
      return afterBullet;
    }

    function afterBullet (code: Code): State | void {
      // bullet must be followed by a single space (conformance with RGX.MARKER.BULLET)
      if (markdownSpace(code)) { return ok(code); }
      return nok(code);
    }
  }

  function consumeMultiLineLineEnding(
    this: Tokenizer,
    effects: Effects,
    ok: State,
    nok: State,
  ): State {
    return start;

    function start (code: Code): State | void {
      if (!markdownLineEnding(code)) { return nok(code); }
      effects.enter(camlValLineEnding as any);
      effects.consume(code);
      effects.exit(camlValLineEnding as any);
      return checkNext;
    }

    function checkNext (code: Code): State | void {
      // blank line (another newline) — continue multi-line block
      if (markdownLineEnding(code)) {
        return ok(code);
      }
      // indented line — continue multi-line block
      if (markdownSpace(code)) {
        return ok(code);
      }
      // EOF: include this newline in the token
      if (code === codes.eof) {
        return ok(code);
      }
      // non-indented, non-blank line — end multi-line block
      return nok(code);
    }
  }
});
