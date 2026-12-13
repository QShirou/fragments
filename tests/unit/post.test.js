const request = require('supertest');
const sharp = require('sharp');
const app = require('../../src/app');
const hash = require('../../src/hash');
const { Fragment } = require('../../src/model/fragment');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';
const ownerId = hash(username);
const originalApiUrl = process.env.API_URL;
const MAX_BODY = 5 * 1024 * 1024;

const post = (type, body) =>
  request(app).post('/v1/fragments').auth(username, password).set('Content-Type', type).send(body);

describe('POST /v1/fragments', () => {
  const createdIds = [];
  let images;

  beforeAll(async () => {
    const base = () =>
      sharp({ create: { width: 2, height: 2, channels: 3, background: '#ff0000' } });
    images = {
      'image/png': await base().png().toBuffer(),
      'image/jpeg': await base().jpeg().toBuffer(),
      'image/webp': await base().webp().toBuffer(),
      'image/avif': await base().avif().toBuffer(),
      'image/gif': await base().gif().toBuffer(),
    };
  }, 30000);

  afterEach(async () => {
    if (originalApiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = originalApiUrl;
    }
    await Promise.all(createdIds.splice(0).map((id) => Fragment.delete(ownerId, id)));
  });

  const track = (response) => {
    if (response.body?.fragment?.id) {
      createdIds.push(response.body.fragment.id);
    }
    return response;
  };

  test('unauthenticated requests are denied', () =>
    request(app).post('/v1/fragments').set('Content-Type', 'text/plain').send('hello').expect(401));

  describe('header validation', () => {
    test('unsupported content types are rejected', async () => {
      const response = await post('application/msword', 'hello');

      expect(response.statusCode).toBe(415);
      expect(response.body.status).toBe('error');
      expect(response.body.error.code).toBe(415);
    });

    test('invalid Content-Type headers are rejected', async () => {
      const response = await post('not-a-valid-content-type', 'hello');

      expect(response.statusCode).toBe(400);
      expect(response.body.status).toBe('error');
    });
  });

  describe('creating fragments', () => {
    test('supported raw data is saved and returned with its location', async () => {
      delete process.env.API_URL;
      const data = Buffer.from('hello fragment');
      const response = track(
        await request(app)
          .post('/v1/fragments')
          .auth(username, password)
          .set('Host', 'localhost:8080')
          .set('Content-Type', 'text/plain; charset=utf-8')
          .send(data)
      );

      expect(response.statusCode).toBe(201);
      expect(response.body.status).toBe('ok');
      expect(response.body.fragment).toMatchObject({
        ownerId,
        type: 'text/plain; charset=utf-8',
        size: data.length,
      });
      expect(response.headers.location).toBe(
        `http://localhost:8080/v1/fragments/${response.body.fragment.id}`
      );

      const saved = await Fragment.byId(ownerId, response.body.fragment.id);
      expect(await saved.getData()).toEqual(data);
    });

    test('configured API_URL is used as the Location URL base', async () => {
      process.env.API_URL = 'https://fragments.example.com';
      const response = track(await post('text/plain', 'hello'));

      expect(response.statusCode).toBe(201);
      expect(response.headers.location).toBe(
        `https://fragments.example.com/v1/fragments/${response.body.fragment.id}`
      );
    });

    test.each([
      ['text/plain', 'plain text'],
      ['text/markdown', '# heading'],
      ['text/html', '<p>hello</p>'],
      ['text/csv', 'a,b\n1,2'],
      ['application/json', '{"message":"fragment data"}'],
      ['application/yaml', 'message: fragment data'],
    ])('%s fragments are stored byte-for-byte', async (type, text) => {
      const data = Buffer.from(text);
      const response = track(await post(type, text));

      expect(response.statusCode).toBe(201);
      expect(response.body.fragment.type).toBe(type);
      expect(response.body.fragment.size).toBe(data.length);

      const saved = await Fragment.byId(ownerId, response.body.fragment.id);
      expect(await saved.getData()).toEqual(data);
    });

    test.each(['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif'])(
      '%s fragments keep their binary bytes',
      async (type) => {
        const data = images[type];
        const response = track(await post(type, data));

        expect(response.statusCode).toBe(201);
        expect(response.body.fragment.type).toBe(type);
        expect(response.body.fragment.size).toBe(data.length);

        const saved = await Fragment.byId(ownerId, response.body.fragment.id);
        expect(await saved.getData()).toEqual(data);
      }
    );
  });

  describe('empty bodies', () => {
    test.each(['text/plain', 'application/json', 'image/png'])(
      'an empty %s body is rejected with 400',
      async (type) => {
        const response = await post(type, '');

        expect(response.statusCode).toBe(400);
        expect(response.body).toEqual({
          status: 'error',
          error: { code: 400, message: 'fragment body cannot be empty' },
        });
      }
    );
  });

  describe('content validation', () => {
    test.each([
      ['application/json', '{"broken": ', 'fragment data is not valid JSON'],
      ['application/yaml', 'a: [unclosed', 'fragment data is not valid YAML'],
      ['image/png', 'this is not a png', 'fragment data is not a valid image/png image'],
      ['image/gif', 'GIF but not really', 'fragment data is not a valid image/gif image'],
    ])('%s data that does not match its type is rejected', async (type, body, message) => {
      const before = (await Fragment.byUser(ownerId)).length;
      const response = track(await post(type, body));

      expect(response.statusCode).toBe(400);
      expect(response.body.error.message).toBe(message);
      expect((await Fragment.byUser(ownerId)).length).toBe(before);
    });

    test('valid image data labelled with the wrong image type is rejected', async () => {
      const response = track(await post('image/jpeg', images['image/png']));

      expect(response.statusCode).toBe(400);
      expect(response.body.error.message).toBe('fragment data is not a valid image/jpeg image');
    });
  });

  describe('size limit', () => {
    test('a body of exactly 5 MB is accepted', async () => {
      const data = Buffer.alloc(MAX_BODY, 'a');
      const response = track(await post('text/plain', data));

      expect(response.statusCode).toBe(201);
      expect(response.body.fragment.size).toBe(MAX_BODY);
    }, 30000);

    test('a body over 5 MB is rejected with 413 and nothing is stored', async () => {
      const before = (await Fragment.byUser(ownerId)).length;
      const response = track(await post('text/plain', Buffer.alloc(MAX_BODY + 1, 'a')));

      expect(response.statusCode).toBe(413);
      expect(response.body.status).toBe('error');
      expect(response.body.error.code).toBe(413);
      expect((await Fragment.byUser(ownerId)).length).toBe(before);
    }, 30000);
  });
});
