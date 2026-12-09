import iconv from 'iconv-lite';

/** Converts IRC lines between text and the bytes of a connection's encoding. */
export interface TextCodec {
  decode(bytes: Buffer): string;
  encode(text: string): Buffer;
}

const ISO_2022_JP = 'iso-2022-jp';
// UTF-16 has no single-byte CR/LF to frame lines on; the others are not text encodings
const UNSUITABLE_ENCODINGS = new Set(['utf-16le', 'utf-16be', 'replacement', 'x-user-defined']);

const ESCAPE_TO_ASCII = [0x1b, 0x28, 0x42];
const ESCAPE_TO_JIS_X_0208 = [0x1b, 0x24, 0x42];
const QUESTION_MARK = 0x3f;
const ASCII_END = 0x80;
const EUC_JP_OFFSET = 0x80;
const EUC_JP_TWO_BYTE_START = 0xa1;

/**
 * Labels are read the way browsers read them (`utf8`, `latin1`, `CP1251`, `KOI8-R`, `iso-2022-jp`…), as the
 * desktop app does; `undefined` for an unknown or unsuitable one.
 */
export const textCodecFor = (label: string): TextCodec | undefined => {
  const encoding = canonicalEncoding(label);
  if (!encoding || UNSUITABLE_ENCODINGS.has(encoding)) {
    return undefined;
  }
  const decoder = new TextDecoder(encoding);
  const decode = (bytes: Buffer): string => decoder.decode(bytes);
  if (encoding === ISO_2022_JP) {
    return { decode, encode: encodeIso2022Jp };
  }
  if (!iconv.encodingExists(encoding)) {
    return undefined;
  }
  return { decode, encode: (text) => iconv.encode(text, encoding) };
};

const canonicalEncoding = (label: string): string | undefined => {
  try {
    return new TextDecoder(label.trim()).encoding;
  } catch {
    return undefined;
  }
};

/** iconv-lite has no ISO-2022-JP; its JIS X 0208 characters are EUC-JP's two-byte ones minus 0x80. */
const encodeIso2022Jp = (text: string): Buffer => {
  const bytes: number[] = [];
  let isInJis = false;
  const switchTo = (jis: boolean): void => {
    if (isInJis !== jis) {
      bytes.push(...(jis ? ESCAPE_TO_JIS_X_0208 : ESCAPE_TO_ASCII));
      isInJis = jis;
    }
  };

  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? QUESTION_MARK;
    const jis = codePoint < ASCII_END ? undefined : jisX0208Bytes(char);
    switchTo(jis !== undefined);
    bytes.push(...(jis ?? [codePoint < ASCII_END ? codePoint : QUESTION_MARK]));
  }
  switchTo(false);
  return Buffer.from(bytes);
};

const jisX0208Bytes = (char: string): number[] | undefined => {
  const euc = iconv.encode(char, 'euc-jp');
  const isTwoByte = euc.length === 2 && euc[0] >= EUC_JP_TWO_BYTE_START && euc[1] >= EUC_JP_TWO_BYTE_START;
  return isTwoByte ? [euc[0] - EUC_JP_OFFSET, euc[1] - EUC_JP_OFFSET] : undefined;
};
