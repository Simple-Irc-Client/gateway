import { describe, it, expect } from 'vitest';
import { textCodecFor } from './text-codec.js';

const codecFor = (label: string) => {
  const codec = textCodecFor(label);
  if (!codec) {
    throw new Error(`no codec for ${label}`);
  }
  return codec;
};

describe('textCodecFor', () => {
  it.each(['utf8', 'CP1251', 'CP1252', 'CP1254', 'KOI8-R', 'iso-2022-jp', 'latin1', 'iso-8859-2'])(
    'accepts the label %s',
    (label) => {
      expect(textCodecFor(label)).toBeDefined();
    }
  );

  it.each(['klingon', 'utf-16le', 'replacement', 'x-user-defined'])('refuses the label %s', (label) => {
    expect(textCodecFor(label)).toBeUndefined();
  });

  it('round-trips Cyrillic through CP1251', () => {
    const codec = codecFor('CP1251');
    const bytes = codec.encode('Привет');
    expect(bytes).toEqual(Buffer.from([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2]));
    expect(codec.decode(bytes)).toBe('Привет');
  });

  it('decodes KOI8-R', () => {
    expect(codecFor('KOI8-R').decode(Buffer.from([0xf0, 0xd2, 0xc9, 0xd7, 0xc5, 0xd4]))).toBe('Привет');
  });

  it('encodes Japanese as ISO-2022-JP, returning to ASCII at the end', () => {
    const bytes = codecFor('iso-2022-jp').encode('a日本b');
    expect(bytes).toEqual(Buffer.from('a\x1b$BF|K\\\x1b(Bb', 'latin1'));
  });

  it('decodes ISO-2022-JP', () => {
    expect(codecFor('iso-2022-jp').decode(Buffer.from('a\x1b$BF|K\\\x1b(Bb', 'latin1'))).toBe('a日本b');
  });

  it('sends characters ISO-2022-JP cannot hold as ?', () => {
    const bytes = codecFor('iso-2022-jp').encode('日☃x');
    expect(bytes).toEqual(Buffer.from('\x1b$BF|\x1b(B?x', 'latin1'));
  });
});
