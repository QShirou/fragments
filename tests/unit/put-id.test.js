const request = require('supertest');
const app = require('../../src/app');
const hash = require('../../src/hash');
const { Fragment } = require('../../src/model/fragment');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';
const otherUsername = 'user1@email.com';
const otherPassword = 'password1';
const ownerId = hash(username);

describe('PUT /v1/fragments/:id', () => {
  let fragment;

  beforeEach(async () => {
    fragment = new Fragment({ ownerId, type: 'text/plain; charset=utf-8' });
    await fragment.setData(Buffer.from('original data'));
  });

  afterEach(() => Fragment.delete(ownerId, fragment.id));

  test('unauthenticated requests are denied', () =>
    request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .set('Content-Type', 'text/plain')
      .send('updated data')
      .expect(401));

  test('replaces data and returns the updated fragment metadata', async () => {
    const data = Buffer.from('updated fragment data');
    const response = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(username, password)
      .set('Content-Type', 'text/plain')
      .send(data);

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

  test('returns 404 for an unknown fragment', async () => {
    const response = await request(app)
      .put('/v1/fragments/does-not-exist')
      .auth(username, password)
      .set('Content-Type', 'text/plain')
      .send('updated data');

    expect(response.statusCode).toBe(404);
  });

  test("cannot update another user's fragment", async () => {
    const response = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(otherUsername, otherPassword)
      .set('Content-Type', 'text/plain')
      .send('updated data');

    expect(response.statusCode).toBe(404);
    expect(await fragment.getData()).toEqual(Buffer.from('original data'));
  });

  test('rejects a Content-Type that differs from the fragment type', async () => {
    const response = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(username, password)
      .set('Content-Type', 'text/markdown')
      .send('# updated');

    expect(response.statusCode).toBe(400);
    expect(await fragment.getData()).toEqual(Buffer.from('original data'));
  });

  test('rejects unsupported Content-Type values', async () => {
    const response = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .auth(username, password)
      .set('Content-Type', 'application/msword')
      .send('updated data');

    expect(response.statusCode).toBe(415);
  });
});
