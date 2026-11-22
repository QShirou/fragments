const request = require('supertest');
const app = require('../../src/app');
const hash = require('../../src/hash');
const { Fragment } = require('../../src/model/fragment');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';
const ownerId = hash(username);
const data = Buffer.from('metadata response data');

describe('GET /v1/fragments/:id/metadata', () => {
  let fragment;

  beforeEach(async () => {
    fragment = new Fragment({ ownerId, type: 'text/plain; charset=utf-8' });
    await fragment.setData(data);
  });

  afterEach(() => Fragment.delete(ownerId, fragment.id));

  test('unauthenticated requests are denied', () =>
    request(app).get(`/v1/fragments/${fragment.id}/metadata`).expect(401));

  test('returns the fragment metadata', async () => {
    const response = await request(app)
      .get(`/v1/fragments/${fragment.id}/metadata`)
      .auth(username, password);

    expect(response.statusCode).toBe(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      fragment: {
        id: fragment.id,
        ownerId,
        type: fragment.type,
        size: data.length,
      },
    });
  });

  test('returns 404 when the fragment does not exist', async () => {
    const response = await request(app)
      .get('/v1/fragments/missing-fragment-id/metadata')
      .auth(username, password);

    expect(response.statusCode).toBe(404);
    expect(response.body).toEqual({
      status: 'error',
      error: { code: 404, message: 'fragment not found' },
    });
  });
});
