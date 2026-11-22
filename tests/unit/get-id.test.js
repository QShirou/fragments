const request = require('supertest');
const app = require('../../src/app');
const hash = require('../../src/hash');
const { Fragment } = require('../../src/model/fragment');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';
const ownerId = hash(username);
const data = Buffer.from('fragment response data');

describe('GET /v1/fragments/:id', () => {
  let fragment;

  beforeEach(async () => {
    fragment = new Fragment({ ownerId, type: 'text/plain; charset=utf-8' });
    await fragment.setData(data);
  });

  afterEach(() => Fragment.delete(ownerId, fragment.id));

  test('unauthenticated requests are denied', () =>
    request(app).get(`/v1/fragments/${fragment.id}`).expect(401));

  test('returns the fragment data and content type', async () => {
    const response = await request(app)
      .get(`/v1/fragments/${fragment.id}`)
      .auth(username, password);

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe(fragment.type);
    expect(response.text).toBe(data.toString());
  });

  test('converts markdown to HTML when Accept is text/html', async () => {
    const post = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/markdown')
      .send('# Hello');
    const res = await request(app)
      .get(`/v1/fragments/${post.body.fragment.id}`)
      .auth(username, password)
      .set('Accept', 'text/html');
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/html/);
    expect(res.text).toContain('<h1>Hello</h1>');
  });

  test('returns 404 when the fragment does not exist', async () => {
    const response = await request(app)
      .get('/v1/fragments/missing-fragment-id')
      .auth(username, password);

    expect(response.statusCode).toBe(404);
    expect(response.body).toEqual({
      status: 'error',
      error: { code: 404, message: 'fragment not found' },
    });
  });
});
