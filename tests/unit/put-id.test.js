const request = require('supertest');
const sharp = require('sharp');
const app = require('../../src/app');
const hash = require('../../src/hash');
const { Fragment } = require('../../src/model/fragment');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';
const otherUsername = 'user1@email.com';
const otherPassword = 'password1';
const ownerId = hash(username);
const MAX_BODY = 5 * 1024 * 1024;

const put = (id, type, body, user = username, pass = password) =>
  request(app).put(`/v1/fragments/${id}`).auth(user, pass).set('Content-Type', type).send(body);

describe('PUT /v1/fragments/:id', () => {
  const createdIds = [];
  let fragment;
  let images;
  let otherImages;

  const makeFragment = async (type, data) => {
    const f = new Fragment({ ownerId, type });
    await f.setData(data);
    createdIds.push(f.id);
    return f;
  };

  beforeAll(async () => {
    const base = (color) =>
      sharp({ create: { width: 2, height: 2, channels: 3, background: color } });
    images = {
      'image/png': await base('#ff0000').png().toBuffer(),
      'image/jpeg': await base('#ff0000').jpeg().toBuffer(),
      'image/webp': await base('#ff0000').webp().toBuffer(),
      'image/avif': await base('#ff0000').avif().toBuffer(),
      'image/gif': await base('#ff0000').gif().toBuffer(),
    };
    otherImages = {
      'image/png': await sharp({
        create: { width: 8, height: 8, channels: 3, background: '#0000ff' },
      })
        .png()
        .toBuffer(),
      'image/jpeg': await sharp({
        create: { width: 8, height: 8, channels: 3, background: '#0000ff' },
      })
        .jpeg()
        .toBuffer(),
      'image/webp': await sharp({
        create: { width: 8, height: 8, channels: 3, background: '#0000ff' },
      })
        .webp()
        .toBuffer(),
      'image/avif': await sharp({
        create: { width: 8, height: 8, channels: 3, background: '#0000ff' },
      })
        .avif()
        .toBuffer(),
      'image/gif': await sharp({
        create: { width: 8, height: 8, channels: 3, background: '#0000ff' },
      })
        .gif()
        .toBuffer(),
    };
  }, 30000);

  beforeEach(async () => {
    fragment = await makeFragment('text/plain; charset=utf-8', Buffer.from('original data'));
  });

  afterEach(async () => {
    await Promise.all(createdIds.splice(0).map((id) => Fragment.delete(ownerId, id)));
  });

  const expectUnchanged = async () => {
    expect(await fragment.getData()).toEqual(Buffer.from('original data'));
    const stored = await Fragment.byId(ownerId, fragment.id);
    expect(stored.size).toBe(Buffer.byteLength('original data'));
    expect(stored.updated).toBe(fragment.updated);
  };

  test('unauthenticated requests are denied', () =>
    request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .set('Content-Type', 'text/plain')
      .send('updated data')
      .expect(401));

  describe('updating data', () => {
    test('replaces data and returns the updated fragment metadata', async () => {
      const data = Buffer.from('updated fragment data');
      const response = await put(fragment.id, 'text/plain', data);

      expect(response.statusCode).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body.fragment).toMatchObject({
        id: fragment.id,
        ownerId,
        type: fragment.type,
        size: data.length,
      });
      expect(await fragment.getData()).toEqual(data);
    });

    test('keeps the stored type (including charset) after an update', async () => {
      const response = await put(fragment.id, 'text/plain', 'new');

      expect(response.statusCode).toBe(200);
      expect(response.body.fragment.type).toBe('text/plain; charset=utf-8');
    });

    test.each([
      ['text/markdown', '# old', '# new'],
      ['text/html', '<p>old</p>', '<p>new</p>'],
      ['text/csv', 'a,b\n1,2', 'x,y\n3,4'],
      ['application/json', '{"a":1}', '{"a":2}'],
      ['application/yaml', 'a: 1', 'a: 2'],
    ])('updates a %s fragment', async (type, original, updated) => {
      const f = await makeFragment(type, Buffer.from(original));
      const data = Buffer.from(updated);
      const response = await put(f.id, type, updated);

      expect(response.statusCode).toBe(200);
      expect(response.body.fragment.size).toBe(data.length);
      expect(await f.getData()).toEqual(data);
    });

    test.each(['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif'])(
      'updates a %s fragment with new binary data',
      async (type) => {
        const f = await makeFragment(type, images[type]);
        const data = otherImages[type];
        const response = await put(f.id, type, data);

        expect(response.statusCode).toBe(200);
        expect(response.body.fragment.size).toBe(data.length);
        expect(await f.getData()).toEqual(data);
      }
    );
  });

  describe('lookup and ownership', () => {
    test('returns 404 for an unknown fragment', async () => {
      const response = await put('does-not-exist', 'text/plain', 'updated data');

      expect(response.statusCode).toBe(404);
    });

    test("cannot update another user's fragment", async () => {
      const response = await put(
        fragment.id,
        'text/plain',
        'updated data',
        otherUsername,
        otherPassword
      );

      expect(response.statusCode).toBe(404);
      await expectUnchanged();
    });
  });

  describe('Content-Type rules', () => {
    test('rejects a Content-Type that differs from the fragment type', async () => {
      const response = await put(fragment.id, 'text/markdown', '# updated');

      expect(response.statusCode).toBe(400);
      await expectUnchanged();
    });

    test('rejects a different image type for an image fragment', async () => {
      const f = await makeFragment('image/png', images['image/png']);
      const response = await put(f.id, 'image/jpeg', images['image/jpeg']);

      expect(response.statusCode).toBe(400);
      expect(await f.getData()).toEqual(images['image/png']);
    });

    test('rejects unsupported Content-Type values', async () => {
      const response = await put(fragment.id, 'application/msword', 'updated data');

      expect(response.statusCode).toBe(415);
      await expectUnchanged();
    });
  });

  describe('empty bodies', () => {
    test('rejects an empty body and leaves the fragment unchanged', async () => {
      const response = await put(fragment.id, 'text/plain', '');

      expect(response.statusCode).toBe(400);
      expect(response.body).toEqual({
        status: 'error',
        error: { code: 400, message: 'fragment body cannot be empty' },
      });
      await expectUnchanged();
    });

    test('rejects an empty image body and leaves the image unchanged', async () => {
      const f = await makeFragment('image/png', images['image/png']);
      const response = await put(f.id, 'image/png', '');

      expect(response.statusCode).toBe(400);
      expect(await f.getData()).toEqual(images['image/png']);
    });
  });

  describe('content validation', () => {
    test.each([
      ['application/json', '{"a":1}', '{"broken": ', 'fragment data is not valid JSON'],
      ['application/yaml', 'a: 1', 'a: [unclosed', 'fragment data is not valid YAML'],
    ])('rejects invalid %s data and keeps the original', async (type, original, bad, message) => {
      const f = await makeFragment(type, Buffer.from(original));
      const response = await put(f.id, type, bad);

      expect(response.statusCode).toBe(400);
      expect(response.body.error.message).toBe(message);
      expect(await f.getData()).toEqual(Buffer.from(original));
    });

    test('rejects bytes that are not a valid image and keeps the original', async () => {
      const f = await makeFragment('image/png', images['image/png']);
      const response = await put(f.id, 'image/png', 'this is not a png');

      expect(response.statusCode).toBe(400);
      expect(response.body.error.message).toBe('fragment data is not a valid image/png image');
      expect(await f.getData()).toEqual(images['image/png']);
    });

    test('rejects a valid image of the wrong format and keeps the original', async () => {
      const f = await makeFragment('image/png', images['image/png']);
      const response = await put(f.id, 'image/png', images['image/jpeg']);

      expect(response.statusCode).toBe(400);
      expect(await f.getData()).toEqual(images['image/png']);
    });
  });

  describe('size limit', () => {
    test('a body over 5 MB is rejected with 413 and the fragment is unchanged', async () => {
      const response = await put(fragment.id, 'text/plain', Buffer.alloc(MAX_BODY + 1, 'a'));

      expect(response.statusCode).toBe(413);
      expect(response.body.status).toBe('error');
      expect(response.body.error.code).toBe(413);
      await expectUnchanged();
    }, 30000);
  });
});
