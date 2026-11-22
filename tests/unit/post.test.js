const request = require('supertest');
const app = require('../../src/app');
const hash = require('../../src/hash');
const { Fragment } = require('../../src/model/fragment');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';
const originalApiUrl = process.env.API_URL;

describe('POST /v1/fragments', () => {
  afterEach(() => {
    if (originalApiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = originalApiUrl;
    }
  });

  test('unauthenticated requests are denied', () =>
    request(app).post('/v1/fragments').set('Content-Type', 'text/plain').send('hello').expect(401));

  test('unsupported content types are rejected', async () => {
    const response = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'application/msword')
      .send('hello');

    expect(response.statusCode).toBe(415);
    expect(response.body.status).toBe('error');
    expect(response.body.error.code).toBe(415);
  });

  test('invalid Content-Type headers are rejected', async () => {
    const response = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'not-a-valid-content-type')
      .send('hello');

    expect(response.statusCode).toBe(400);
    expect(response.body.status).toBe('error');
  });

  test('supported raw data is saved and returned with its location', async () => {
    delete process.env.API_URL;
    const data = Buffer.from('hello fragment');
    const response = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Host', 'localhost:8080')
      .set('Content-Type', 'text/plain; charset=utf-8')
      .send(data);

    expect(response.statusCode).toBe(201);
    expect(response.body.status).toBe('ok');
    expect(response.body.fragment).toMatchObject({
      ownerId: hash(username),
      type: 'text/plain; charset=utf-8',
      size: data.length,
    });
    expect(response.headers.location).toBe(
      `http://localhost:8080/v1/fragments/${response.body.fragment.id}`
    );

    const saved = await Fragment.byId(hash(username), response.body.fragment.id);
    expect(await saved.getData()).toEqual(data);
  });

  test('configured API_URL is used as the Location URL base', async () => {
    process.env.API_URL = 'https://fragments.example.com';
    const response = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/plain')
      .send('hello');

    expect(response.statusCode).toBe(201);
    expect(response.headers.location).toBe(
      `https://fragments.example.com/v1/fragments/${response.body.fragment.id}`
    );
  });

  test('text/plain fragments without a charset are saved as raw data', async () => {
    const data = Buffer.from('plain text fragment');
    const response = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/plain')
      .send(data);

    expect(response.statusCode).toBe(201);
    expect(response.body.fragment.type).toBe('text/plain');
    expect(response.body.fragment.size).toBe(data.length);

    const saved = await Fragment.byId(hash(username), response.body.fragment.id);
    expect(await saved.getData()).toEqual(data);
  });

  test.each(['text/markdown', 'text/html', 'text/csv', 'application/json'])(
    '%s fragments are saved as raw data',
    async (type) => {
      const data = '{"message":"fragment data"}';
      const response = await request(app)
        .post('/v1/fragments')
        .auth(username, password)
        .set('Content-Type', type)
        .send(data);

      expect(response.statusCode).toBe(201);
      expect(response.body.fragment.type).toBe(type);
      expect(response.body.fragment.size).toBe(Buffer.byteLength(data));

      const saved = await Fragment.byId(hash(username), response.body.fragment.id);
      expect(await saved.getData()).toEqual(Buffer.from(data));
    }
  );
});
