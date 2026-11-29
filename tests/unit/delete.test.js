const request = require('supertest');
const app = require('../../src/app');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';
const otherUsername = 'user1@email.com';
const otherPassword = 'password1';

describe('DELETE /v1/fragments/:id', () => {
  test('unauthenticated requests are denied', () =>
    request(app).delete('/v1/fragments/abc').expect(401));

  test('deletes an existing fragment and returns 204', async () => {
    const post = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/plain')
      .send('bye');
    const id = post.body.fragment.id;

    const del = await request(app).delete(`/v1/fragments/${id}`).auth(username, password);
    expect(del.statusCode).toBe(204);
    expect(del.text).toBe('');

    await request(app).get(`/v1/fragments/${id}`).auth(username, password).expect(404);
    await request(app).get(`/v1/fragments/${id}/metadata`).auth(username, password).expect(404);
  });

  test('unknown id returns 404', () =>
    request(app).delete('/v1/fragments/does-not-exist').auth(username, password).expect(404));

  test("cannot delete another user's fragment", async () => {
    const post = await request(app)
      .post('/v1/fragments')
      .auth(username, password)
      .set('Content-Type', 'text/plain')
      .send('mine');
    const id = post.body.fragment.id;

    await request(app).delete(`/v1/fragments/${id}`).auth(otherUsername, otherPassword).expect(404);

    await request(app).get(`/v1/fragments/${id}`).auth(username, password).expect(200);
  });
});
