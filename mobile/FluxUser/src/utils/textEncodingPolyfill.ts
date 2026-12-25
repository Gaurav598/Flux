/**
 * Minimal standards-compatible UTF-8 TextEncoder / TextDecoder polyfill for
 * React Native Hermes (required by @stomp/stompjs v7).
 */
class PolyfillTextEncoder {
  readonly encoding = 'utf-8';

  encode(input = ''): Uint8Array {
    const str = String(input);
    const bytes: number[] = [];
    for (let i = 0; i < str.length; i++) {
      let code = str.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        const next = str.charCodeAt(++i);
        if (next >= 0xdc00 && next <= 0xdfff) {
          code = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
          bytes.push(
            0xf0 | (code >> 18),
            0x80 | ((code >> 12) & 0x3f),
            0x80 | ((code >> 6) & 0x3f),
            0x80 | (code & 0x3f),
          );
        } else {
          i--;
          bytes.push(0xef, 0xbf, 0xbd);
        }
      } else {
        bytes.push(
          0xe0 | (code >> 12),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f),
        );
      }
    }
    return new Uint8Array(bytes);
  }
}

class PolyfillTextDecoder {
  readonly encoding = 'utf-8';

  decode(input?: ArrayBuffer | ArrayBufferView): string {
    if (!input) {
      return '';
    }
    const bytes =
      input instanceof ArrayBuffer
        ? new Uint8Array(input)
        : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);

    let out = '';
    let i = 0;
    while (i < bytes.length) {
      const b1 = bytes[i++];
      if (b1 < 0x80) {
        out += String.fromCharCode(b1);
      } else if (b1 >= 0xc0 && b1 < 0xe0) {
        const b2 = bytes[i++] & 0x3f;
        out += String.fromCharCode(((b1 & 0x1f) << 6) | b2);
      } else if (b1 >= 0xe0 && b1 < 0xf0) {
        const b2 = bytes[i++] & 0x3f;
        const b3 = bytes[i++] & 0x3f;
        out += String.fromCharCode(((b1 & 0x0f) << 12) | (b2 << 6) | b3);
      } else if (b1 >= 0xf0) {
        const b2 = bytes[i++] & 0x3f;
        const b3 = bytes[i++] & 0x3f;
        const b4 = bytes[i++] & 0x3f;
        const cp =
          (((b1 & 0x07) << 18) | (b2 << 12) | (b3 << 6) | b4) - 0x10000;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
      } else {
        out += '\ufffd';
      }
    }
    return out;
  }
}

const g = globalThis as any;
if (typeof g.TextEncoder === 'undefined') {
  g.TextEncoder = PolyfillTextEncoder;
}
if (typeof g.TextDecoder === 'undefined') {
  g.TextDecoder = PolyfillTextDecoder;
}
