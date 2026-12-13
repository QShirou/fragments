// tests/unit/get-id-images.test.js
const sharp = require('sharp');
const { get, getRaw, useFragments } = require('./helpers/get-id-helpers');

const IMAGE_FORMATS = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};
// Sharp reports AVIF files as HEIF in metadata, even though the MIME type is image/avif.
const IMAGE_METADATA_FORMATS = { ...IMAGE_FORMATS, 'image/avif': 'heif' };
const IMAGE_TYPES = Object.keys(IMAGE_FORMATS);
// Test every image format as both a stored type and a requested type.
const IMAGE_CASES = IMAGE_TYPES.flatMap((from) => IMAGE_TYPES.map((to) => [from, to]));

describe('GET /v1/fragments/:id image conversions', () => {
  const createFragment = useFragments();
  const sources = {};

  // Encode a tiny image once per format and reuse it in every test.
  beforeAll(async () => {
    const svg = Buffer.from(
      '<svg width="2" height="2"><rect width="2" height="2" fill="red"/></svg>'
    );
    for (const type of IMAGE_TYPES) {
      sources[type] = await sharp(svg).toFormat(IMAGE_FORMATS[type]).toBuffer();
    }
  });

  describe('format matrix', () => {
    test.each(IMAGE_CASES)('converts %s to %s', async (from, to) => {
      const fragment = await createFragment(from, sources[from]);
      const res = await getRaw(fragment.id, to);

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe(to);
      expect(res.headers.vary).toMatch(/accept/i);
      // The response bytes must really contain the requested format.
      await expect(sharp(res.body).metadata()).resolves.toMatchObject({
        format: IMAGE_METADATA_FORMATS[to],
        width: 2,
        height: 2,
      });
    });

    test.each(IMAGE_TYPES)(
      'returns %s unchanged when requested in its own format',
      async (type) => {
        const fragment = await createFragment(type, sources[type]);
        const res = await getRaw(fragment.id, type);

        expect(res.statusCode).toBe(200);
        expect(res.body.equals(sources[type])).toBe(true);
      }
    );

    test('Content-Length describes the converted image', async () => {
      const fragment = await createFragment('image/png', sources['image/png']);
      const res = await getRaw(fragment.id, 'image/webp');

      expect(Number(res.headers['content-length'])).toBe(res.body.length);
    });
  });

  describe('Accept header priority', () => {
    test('prefers the highest q value among image types', async () => {
      const fragment = await createFragment('image/jpeg', sources['image/jpeg']);
      const res = await getRaw(fragment.id, 'image/avif;q=1.0, image/webp;q=0.9, image/png;q=0.8');

      expect(res.headers['content-type']).toBe('image/avif');
      await expect(sharp(res.body).metadata()).resolves.toMatchObject({ format: 'heif' });
    });

    test('skips entries with q=0', async () => {
      const fragment = await createFragment('image/png', sources['image/png']);
      const res = await getRaw(fragment.id, 'image/gif;q=0, image/webp;q=0.5');

      expect(res.headers['content-type']).toBe('image/webp');
    });

    test('client order breaks ties between equal q values', async () => {
      const fragment = await createFragment('image/jpeg', sources['image/jpeg']);
      const first = await getRaw(fragment.id, 'image/webp, image/png');
      const second = await getRaw(fragment.id, 'image/png, image/webp');

      expect(first.headers['content-type']).toBe('image/webp');
      expect(second.headers['content-type']).toBe('image/png');
    });

    test('image/* returns the original image unchanged', async () => {
      const fragment = await createFragment('image/jpeg', sources['image/jpeg']);
      const res = await getRaw(fragment.id, 'image/*');

      expect(res.headers['content-type']).toBe('image/jpeg');
      expect(res.body.equals(sources['image/jpeg'])).toBe(true);
    });

    test('a more specific type wins over image/* at equal q', async () => {
      const fragment = await createFragment('image/jpeg', sources['image/jpeg']);
      const res = await getRaw(fragment.id, 'image/*;q=0.8, image/png;q=0.8');

      expect(res.headers['content-type']).toBe('image/png');
    });

    test('falls back to the next type when the first is impossible', async () => {
      const fragment = await createFragment('image/png', sources['image/png']);
      const res = await getRaw(fragment.id, 'text/html;q=1.0, image/webp;q=0.5');

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe('image/webp');
    });
  });

  describe('unsupported targets', () => {
    test.each(['text/plain', 'text/html', 'application/json', 'application/yaml'])(
      'returns 406 when a PNG is requested as %s',
      async (accept) => {
        const fragment = await createFragment('image/png', sources['image/png']);
        const res = await get(fragment.id, accept);

        expect(res.statusCode).toBe(406);
        expect(res.body.error.code).toBe(406);
      }
    );
  });
});
