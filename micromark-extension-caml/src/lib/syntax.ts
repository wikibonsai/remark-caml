import type { Code, Extension, Point } from 'micromark-util-types';
import { ConstructRecord } from 'micromark/dev/lib/create-tokenizer';

import { codes } from 'micromark-util-symbol/codes';

import { CamlOptions } from '../util/types';
import { keyUsableCharCodes } from '../util/const';

import { ok as assert } from 'uvu/assert';
import { push } from 'micromark-util-chunked';
import type { Event } from 'micromark/dev/lib/compile';
import type { Tokenizer } from 'micromark/dev/lib/initialize/document';
import type { State, Effects, TokenizeContext } from 'micromark/dev/lib/create-tokenizer';
import type { /*Code,*/ Resolver } from 'micromark-util-types';

import { types as UnifiedTypeToken } from 'micromark-util-symbol/types';
import {
  markdownLineEnding,
  markdownLineEndingOrSpace,
  markdownSpace,
} from 'micromark-util-character';
import { factorySpace } from 'micromark-factory-space';

import { RGX } from 'caml-mkdn';

import {
  markdownBullet,
  CamlToken,
} from '../util/const';


const keyPrefixMarker = ':';
const keyMarker = '::';
const listBulletMarker = '- '; // only listBulletMarker.length used -- have to use markdownBullet() function to test for -*+

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const syntaxCaml = (function (opts?: Partial<CamlOptions>): Extension {
  const flow: ConstructRecord = {} as ConstructRecord;
  /* eslint-disable indent */
  // hooks                            // w/ prefix
  const hooks: Code[] = ([] as Code[]).concat([codes.colon])
                                      // w/out prefix
                                      .concat(Object.values(keyUsableCharCodes));
  /* eslint-enable indent */
  // todo: any way to make this...nicer?
  for (const code of hooks) {
    if (code !== null) {
      flow[code] = {
        name: 'caml',
        tokenize: tokenizeCaml as Tokenizer,
        concrete: true,
        resolveAll: resolveAttrs as Resolver,
      };
    }
  }
  // assemble extension
  return { flow };

  // construct functions

  function resolveAttrs(this: Resolver, events: Event[], context: TokenizeContext): Event[] {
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

  function tokenizeCaml (this: TokenizeContext, effects: Effects, ok: State, nok: State): State {
    // skip '@typescript-eslint/no-this-alias'
    // eslint-disable-next-line
    const self: TokenizeContext = this;
    // in-
    let inListComma: boolean;
    // is-
    // 'is-' signifies the kind of list the current construct might be.
    // if values continue on the same line, it can only be a comma-separated list
    // if values continue on the next line, it can only be a mkdn-separated list
    // then, if no valid value is found, it is either a single variant (from comma) or
    // an invalid value
    let isListComma: boolean;
    let isListMkdn: boolean;
    // has-
    let hasKey: boolean;
    let hasValue: boolean;
    // consumed-
    let consumedKeyWhiteSpace: boolean;
    let consumedBulletWhiteSpace: boolean;
    // cursors
    let cursorKeyPrefixMarker: number = 0;
    let cursorKeyMarker: number = 0;
    // cursors below need to be reset for each value (for list attrs)
    let cursorListBulletMarker: number = 0;
    // escape comma-separation when in double or single quotes
    let inDoubleQuote: boolean = false;
    let inSingleQuote: boolean = false;
    // typed wikilink detection: track consecutive closing brackets
    let closeBracketCount: number = 0;
    // labelled-wikilink detection: net '[' vs ']' depth, to spot a pipe inside '[[ ]]'
    let bracketDepth: number = 0;
    // multi-line string state
    let isMultiLineStr: boolean = false;

    return start;

    // each function is given an 'end', 'invalid', and 'continue' comment
    // to help guide the eye more quickly to the desired line...:
    // 
    // 'end'     : is the condition by which to kick out of this function.
    // 'invalid' : are checks on whether or not to kick out and invalidate the current token ('nok')
    // 'continue': continue on to the next function ('ok')

    function start (code: Code): State | void {
      // 'attr' must start at the start of a line
      // from: https://github.com/micromark/micromark-extension-frontmatter/blob/main/dev/lib/syntax.js#L75
      const position: Point = self.now();
      const lineFirstChar: boolean = (position.column === 1);
      if (!lineFirstChar) {
        return nok(code);
      }
      effects.enter(CamlToken.camlAttr as any);
      // w/ prefix
      if (code === codes.colon) {
        effects.enter(CamlToken.camlKeyPrfxMarker as any);
        return consumeKeyPrefixMarker(code);
      }
      // w/out prefix
      if ((code !== null) && RGX.VALID_CHARS.KEY.test(String.fromCharCode(code))) {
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
      if (!RGX.VALID_CHARS.KEY.test(String.fromCharCode(code))) {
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
      // one whitespace is allowed for padding between
      // attrtype marker '::' and left marker '[['
      // todo:
      //  https://github.com/micromark/micromark-extension-gfm-footnote/blob/main/dev/lib/syntax.js#L405
      //  return factorySpace(effects, done, 'gfmFootnoteDefinitionWhitespace')
      // 	- padding? https://github.com/micromark/micromark-extension-math/blob/main/dev/lib/math-text.js#L169
      // 	- factorySpace? https://github.com/micromark/micromark-extension-math/blob/main/dev/lib/math-flow.js#L162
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
      // mkdn
      if (markdownLineEnding(code)) {
        isListMkdn = true;
        return listMkdnItemStart(code);
      }
      // multi-line string indicator (>, |, >-, >+, |-, |+)
      if (code === codes.greaterThan || code === codes.verticalBar) {
        isListComma = true;
        isMultiLineStr = true;
        effects.enter(CamlToken.camlValTxt as any);
        return consumeMultiLineIndicator(code);
      }
      // single / first comma
      if ((code !== null) && RGX.VALID_CHARS.VAL.test(String.fromCharCode(code))) {
        isListComma = true;
        effects.enter(CamlToken.camlValTxt as any);
        return consumeValue(code);
      }
      return nok(code);
    }

    // ref: https://github.com/micromark/micromark/blob/main/packages/micromark-core-commonmark/dev/lib/code-fenced.js#L125
    function listMkdnItemStart(code: Code): State | void {
      // continue
      if (code === codes.eof) {
        return done(code);
      }
      if (markdownLineEnding(code)) {
        return effects.attempt(
          { partial: true, tokenize: consumeMkdnListLineEnding as any, },
          consumeListBullet,
          done,
        )(code);
      }
      // invalid
      if (!markdownBullet(code)) { return nok(code); }
      // end
      return consumeListBullet(code);
    }

    // a mkdn-list bullet is a bullet char (-*+) followed by a SINGLE space, per
    // caml-mkdn's canonical RGX.MARKER.BULLET (= /[^\S\r\n]{0,4}([+*-]) /). markdownBullet()
    // only matches the char, so the "+ space" half is enforced here. rejecting '--'/'**'/'-x'
    // (bullet not followed by a space) is what makes 'key::\n---' fall through cleanly to
    // markdown (setext heading) instead of being mis-consumed and emptied (data-loss).
    function consumeListBullet (code: Code): State | void {
      const bulletAndSpace: number = 2;
      // end
      if (cursorListBulletMarker === bulletAndSpace) {
        effects.exit(CamlToken.camlListBullet as any);
        consumedBulletWhiteSpace = false;
        cursorListBulletMarker = 0;
        // check for multi-line string indicator after bullet
        if (code === codes.greaterThan || code === codes.verticalBar) {
          isMultiLineStr = true;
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
      // position 1: require EXACTLY one space after the bullet char (rejects '--', '**', '-x')
      if (!markdownSpace(code)) { return nok(code); }
      consumedBulletWhiteSpace = true;
      cursorListBulletMarker++;
      effects.consume(code);
      return consumeListBullet;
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
      if ((code !== null) && RGX.VALID_CHARS.VAL.test(String.fromCharCode(code))) {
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
        // claim the attr at bare EOF too (a value not terminated by a newline) —
        // parity with markdown-it-caml / marked-caml, which accept a final line with
        // no trailing '\n'. the fork below routes to consumeListComma -> done(eof).
        || (code === codes.eof)
      ) {
        if (!hasValue) { return nok(code); }
        closeBracketCount = 0;
        bracketDepth = 0;
        effects.exit(CamlToken.camlValTxt as any);
        // fork or end
        // list-comma-separated
        if (isListComma) {
          return consumeListComma(code);
        }
        // list-mkdn-separated
        if (isListMkdn) {
          return listMkdnItemStart(code);
        }
      }
      // invalid
      if ((code === null) || !RGX.VALID_CHARS.VAL.test(String.fromCharCode(code))) {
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
      // track consecutive closing brackets. don't reset on whitespace, so trailing text
      // AFTER a space still trips the reject above ('[[target]] text' is a typed wikilink,
      // not a wikiattr) — parity with markdown-it-caml / marked-caml's '\]\][ \t]*[^\s,\]]'.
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
      // labelled wikilinks are typed wikilinks, not attrs: a pipe inside '[[ ]]'
      // ('[[target|label]]') means display-text prose, so caml defers (nok) and a
      // co-registered wikirefs renders the typed wikilink. (A bare '[[target]]' stays a
      // wikiattr; a plain string with a pipe has no '[[' context and is unaffected.)
      if (code === codes.verticalBar && bracketDepth >= 2) {
        return nok(code);
      }
      // continue
      if (!markdownLineEndingOrSpace(code)) {
        hasValue = true;
        // double quote
        if (codes.quotationMark === code) {
          inDoubleQuote = !inDoubleQuote;
        }
        // single quote
        if (codes.apostrophe === code) {
          inSingleQuote = !inSingleQuote;
        }
      }
      effects.consume(code);
      return consumeValue;
    }
    // multi-line string: consume indicator (>, |, >-, >+, |-, |+)
    function consumeMultiLineIndicator (code: Code): State | void {
      // consume '>' or '|'
      if (code === codes.greaterThan || code === codes.verticalBar) {
        effects.consume(code);
        return consumeMultiLineIndicatorSuffix;
      }
      return nok(code);
    }

    function consumeMultiLineIndicatorSuffix (code: Code): State | void {
      // optional suffix: '-' (strip), '+' (keep)
      if (code === codes.dash || code === codes.plusSign) {
        effects.consume(code);
        return consumeMultiLineExpectNewline;
      }
      // newline immediately after indicator
      if (markdownLineEnding(code)) {
        return consumeMultiLineExpectNewline(code);
      }
      // invalid: indicator must be followed by newline (or suffix then newline)
      return nok(code);
    }

    function consumeMultiLineExpectNewline (code: Code): State | void {
      if (markdownLineEnding(code)) {
        hasValue = true;
        return consumeMultiLineAtLineEnding(code);
      }
      // invalid: expected newline after indicator
      return nok(code);
    }

    // at a line ending during multi-line string: attempt to continue
    function consumeMultiLineAtLineEnding (code: Code): State | void {
      if (markdownLineEnding(code) || code === codes.eof) {
        return effects.attempt(
          { partial: true, tokenize: consumeMultiLineLineEnding as any, },
          consumeMultiLineContentRest,
          consumeMultiLineDone,
        )(code);
      }
      return consumeMultiLineDone(code);
    }

    function consumeMultiLineContentRest (code: Code): State | void {
      // end of line
      if (markdownLineEnding(code) || code === codes.eof) {
        return consumeMultiLineAtLineEnding(code);
      }
      // consume any character on the line
      effects.consume(code);
      return consumeMultiLineContentRest;
    }

    function consumeMultiLineDone (code: Code): State | void {
      effects.exit(CamlToken.camlValTxt as any);
      isMultiLineStr = false;
      return done(code);
    }

    // fin(ish)
    function done (code: Code): State | void {
      if (!markdownLineEnding(code) && (code !== codes.eof)) { return nok(code); }
      if (!hasKey || !hasValue) { return nok(code); }
      effects.exit(CamlToken.camlAttr as any);
      return ok(code);
    }
  }

  // partial tokenizers

  function bulletLookahead(this: Tokenizer, effects: Effects, ok: State, nok: State): State {
    return start;

    // function start (code: Code): State | void {
    //   self._gfmTableDynamicInterruptHack = true;

    //   effects.check(
    //     self.parser.constructs.flow,
    //     function (code) {
    //       self._gfmTableDynamicInterruptHack = false;
    //       return nok(code);
    //     },
    //     function (code) {
    //       self._gfmTableDynamicInterruptHack = false;
    //       return isBullet(code);
    //     }
    //   )(code);
    // };

    function start(code: Code) {
      if (markdownBullet(code)) {
        return ok(code);
      }
      return nok(code);
    }
  }

  function consumeMultiLineLineEnding(this: Tokenizer, effects: Effects, ok: State, nok: State): State {
    return start;

    function start (code: Code): State | void {
      if (!markdownLineEnding(code)) { return nok(code); }
      effects.enter(UnifiedTypeToken.lineEnding);
      effects.consume(code);
      effects.exit(UnifiedTypeToken.lineEnding);
      return checkNext;
    }

    function checkNext (code: Code): State | void {
      // blank line (another newline) — continue multi-line block (trailing newline for chomping)
      if (markdownLineEnding(code)) {
        return ok(code);
      }
      // indented line — continue multi-line block
      if (markdownSpace(code)) {
        return ok(code);
      }
      // EOF: include this newline in the token (trailing newline for folded mode)
      if (code === codes.eof) {
        return ok(code);
      }
      // non-indented, non-blank line — end multi-line block
      return nok(code);
    }
  }

  function consumeMkdnListLineEnding(this: Tokenizer, effects: Effects, ok: State, nok: State): State {
    return start;

    function start (code: Code): State | void {
      if (!markdownLineEnding(code)) { return nok(code); }
      effects.enter(CamlToken.listLineEnding as any);
      effects.consume(code);
      effects.exit(CamlToken.listLineEnding as any);
      return prefix;
    }

    function prefix (code: Code): State | void {
      return factorySpace(effects, effects.check(
        { partial: true, tokenize: bulletLookahead as any, },
        // isBullet,
        ok,
        nok,
      ), UnifiedTypeToken.linePrefix)(code);
    }

    // function isBullet(code: Code) {
    //   if (markdownBullet(code)) {
    //     return ok(code);
    //   }
    //   return nok(code);
    // }
  }
});
