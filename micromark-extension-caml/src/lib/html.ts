/**
 * micromark html extension for caml attrs: collects each attr's key and values off the
 * token stream and renders the attrbox html in place
 */
import { ok as assert } from 'uvu/assert';
import type { CompileContext, HtmlExtension } from 'micromark-util-types';
import { Token } from 'micromark/lib/create-tokenizer';

import * as caml from '@wikibonsai/caml';
import * as twine from '@wikibonsai/twine-utils';

import type {
  AttrData,
  AttrDataPrimitive,
  CamlOptionOverrides,
  CamlOptions,
  OptAttr,
  OptCssNames,
} from '../util/types';


// defaults
const defaultCssNames: OptCssNames = {
  attr: 'attr',
  attrbox: 'attrbox',
  attrItem: 'attr-item',
  key: 'key__',
  wiki: 'wiki',
  invalid: 'invalid',
  reftype: 'reftype__',
  doctype: 'doctype__',
};

const defaultAttrs: OptAttr = {
  render: true,
};

/**
 * default wiki-value resolvers, DUPLICATED from micromark-extension-wikirefs so
 * micromark-extension-caml stays standalone (no wikirefs install). Media-extension
 * handling is intentionally omitted (caml attr values are note refs, not media).
 * Keep in sync with:
 * https://github.com/wikibonsai/remark-wikirefs/blob/main/micromark-extension-wikirefs/src/util/defaults.ts
 */
function defaultResolveHtmlHref(fname: string): string {
  return '/' + fname.trim().toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '');
}
function defaultResolveHtmlText(fname: string): string {
  return fname.replace(/-/g, ' ');
}

/** micromark html extension: renders each caml attr as an attrbox in place */
export function htmlCaml(opts: CamlOptionOverrides = {}): HtmlExtension {
  const cssNames: OptCssNames = { ...defaultCssNames, ...opts?.cssNames };
  const attrsOpts: OptAttr = { ...defaultAttrs, ...opts?.attrs };
  const resolveHtmlHref: (fname: string) => string | undefined =
    opts?.resolveHtmlHref ?? defaultResolveHtmlHref;
  const resolveHtmlText: (fname: string) => string | undefined =
    opts?.resolveHtmlText ?? defaultResolveHtmlText;
  // NB: no default for resolveDocType (unlike href/text). A filename always has a
  // sensible default href/text, but nothing has an inherent doctype — only the
  // consumer's index knows a file's type — so wikirefs exports no default to import.
  const resolveDocType: CamlOptions['resolveDocType'] = opts?.resolveDocType;
  const baseUrl: string = opts?.baseUrl ?? '';

  // note: enter/exit keys should match a token name
  return {
    enter: {
      attrBox: enterAttrBox,
    },
    exit: {
      attrKey: exitAttrKey,
      attrVal: exitAttrVal,
      attrBox: exitAttrBox,
    },
  };

  function enterAttrBox (this: CompileContext): void {
    // attrs
    let stack: AttrData[] = this.getData('attrStack' as any) as unknown as AttrData[];
    if (!stack) this.setData('attrStack' as any, (stack = []));
    stack.push({} as AttrData);
    // current key
    const curKey: string = this.getData('curKey' as any) as unknown as string;
    if (!curKey) this.setData('curKey' as any, '');
  }

  function exitAttrKey (this: CompileContext, token: Token): void {
    const key: string = this.sliceSerialize(token).trim();
    const stack: AttrData[] = this.getData('attrStack' as any) as unknown as AttrData[];
    const current: AttrData = top(stack);
    if (!Object.keys(current).includes(key)) {
      current[key] = [] as AttrDataPrimitive[];
    }
    this.setData('curKey' as any, key);
  }

  function exitAttrVal (this: CompileContext, token: Token): void {
    const value: string = this.sliceSerialize(token);
    const stack: AttrData[] = this.getData('attrStack' as any) as unknown as AttrData[];
    const current: AttrData = top(stack);
    const resolvedVal: caml.CamlValData = caml.resolve(value);
    const curKey: string = this.getData('curKey' as any) as unknown as string;
    current[curKey].push(resolvedVal);
  }

  function exitAttrBox (this: CompileContext): void {
    const stack: AttrData[] = this.getData('attrStack' as any) as unknown as AttrData[];
    const attrs: AttrData | undefined = stack.pop();
    assert((attrs !== undefined), 'in exitAttrBox(): problem with \'attrs\'');
    if (!attrs || !attrsOpts.render) return;
    // render attrbox html
    const keys: string[] = Object.keys(attrs);
    if (keys.length === 0) return;
    // empty value: a key with no value tokens resolves '' (null)
    for (const key of keys) {
      if ((attrs[key] as AttrDataPrimitive[]).length === 0) {
        (attrs[key] as AttrDataPrimitive[]).push(caml.resolve(''));
      }
    }
    this.raw('<aside class="' + cssNames.attrbox + '">\n');
    this.raw('<dl>\n');
    for (const key of keys) {
      this.raw('<div class="' + cssNames.attrItem + '">\n');
      // the key's class rides the dt: the cssNames.key prefix + the slug.
      // slug()'d class tokens are already safe; the display key is escaped here.
      const keyCls: string = cssNames.key + twine.slugify(key);
      this.raw('<dt class="' + keyCls + '">'
             +   twine.escapeHTML(key)
             + '</dt>\n',
      );
      const items: AttrDataPrimitive[] = attrs[key] as AttrDataPrimitive[];
      for (const item of items) {
        // wiki value: render as an <a> link, resolved via the wikirefs resolvers
        // (or the DUPLICATED defaults above). this <a> intentionally DUPLICATES the
        // anchor micromark-extension-wikirefs would build, so this extension stays
        // standalone (no wikirefs install). Keep the class contract in sync with
        // micromark-extension-wikirefs' wikiattr renderer:
        // https://github.com/wikibonsai/remark-wikirefs/blob/main/micromark-extension-wikirefs/src/lib/html-wikiattr.ts
        if (item.type === 'wiki') {
          const fname: string = String(item.value).replace(/^\[\[/, '').replace(/\]\]$/, '');
          const href: string | undefined = resolveHtmlHref(fname);
          const text: string = resolveHtmlText(fname) || fname;
          const doctype: string = resolveDocType ? (resolveDocType(fname) || '') : '';
          if (href) {
            // NO reftype__/key__ on the anchor: the key's class lives on the <dt>
            const classes: string[] = [cssNames.attr, cssNames.wiki];
            if (doctype.length > 0) {
              classes.push(cssNames.doctype + doctype.trim().toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, ''));
            }
            // note-derived href/text are escapeHTML()'d (canonical 5-char escape;
            // mirrors wikirefs' buildHTML safeHref/text) — resolvers see raw fnames,
            // escaping happens at this render boundary only
            const safeHref: string = twine.escapeHTML(baseUrl + href);
            this.raw('<dd>'
                   +   '<a class="' + classes.join(' ') + '"'
                   +     ' href="' + safeHref + '"'
                   +     ' data-href="' + safeHref + '">'
                   +       twine.escapeHTML(text)
                   +   '</a>'
                   + '</dd>\n',
            );
          } else {
            const invalidCls: string = [cssNames.attr, cssNames.wiki, cssNames.invalid].join(' ');
            this.raw('<dd>'
                   +   '<a class="' + invalidCls + '">'
                   +     '[[' + twine.escapeHTML(fname) + ']]'
                   +   '</a>'
                   + '</dd>\n',
            );
          }
          continue;
        }
        // for multi-line strings, display the resolved value
        const displayText: string = (item.string && item.string.includes('\n'))
                                  ? String(item.value)
                                  : item.string;
        // escape first (canonical 5-char escape from caml-mkdn), THEN convert
        // newlines to <br> so the <br> tags survive as intentional markup
        const htmlText: string = twine.escapeHTML(displayText).replace(/\n/g, '<br>');
        this.raw('<dd>'
               +   '<span class="' + cssNames.attr + ' ' + item.type + '">'
               +     htmlText
               +   '</span>'
               + '</dd>\n',
        );
      }
      this.raw('</div>\n');
    }
    this.raw('</dl>\n'
           + '</aside>\n');
  }

  // util

  function top<T>(stack: T[]): T {
    return stack[stack.length - 1];
  }
}
