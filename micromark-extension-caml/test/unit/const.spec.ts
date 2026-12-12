import assert from 'node:assert/strict';
import type { Code } from 'micromark-util-types';

import { keyUsableCharCodes, markdownBullet } from '../../src/util/const';


interface BulletParams {
  code: Code;
  bullet: boolean;
}

interface KeyCharParams {
  char: string;
  usable: boolean;
}

const testBullet = (params: BulletParams): (() => void) => (): void => {
  assert.strictEqual(markdownBullet(params.code), params.bullet);
};

const testKeyChar = (params: KeyCharParams): (() => void) => (): void => {
  const codes: number[] = Object.values(keyUsableCharCodes);
  assert.strictEqual(codes.includes(params.char.charCodeAt(0)), params.usable);
};

describe('const', () => {

  describe('markdownBullet', () => {

    it('a dash is a bullet', testBullet({ code: '-'.charCodeAt(0), bullet: true }));

    it('an asterisk is a bullet', testBullet({ code: '*'.charCodeAt(0), bullet: true }));

    it('a plus sign is a bullet', testBullet({ code: '+'.charCodeAt(0), bullet: true }));

    it('a letter is not a bullet', testBullet({ code: 'a'.charCodeAt(0), bullet: false }));

    it('end of file is not a bullet', testBullet({ code: null, bullet: false }));

  });

  describe('keyUsableCharCodes', () => {

    it('a letter is usable in a key', testKeyChar({ char: 'a', usable: true }));

    it('a space is usable in a key', testKeyChar({ char: ' ', usable: true }));

    it('a colon is not usable in a key', testKeyChar({ char: ':', usable: false }));

    it('a backtick is not usable in a key', testKeyChar({ char: '`', usable: false }));

    it('a vertical bar is not usable in a key', testKeyChar({ char: '|', usable: false }));

    it('a square bracket is not usable in a key', testKeyChar({ char: '[', usable: false }));

  });

});
