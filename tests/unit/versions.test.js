const request = require('supertest');
const app = require('../../src/app');
const hash = require('../../src/hash');
const { Fragment } = require('../../src/model/fragment');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';
const otherUsername = 'user1@email.com';
const otherPassword = 'password1';
const ownerId = hash(username);

const send = (method, url, body, user = username, pass = password) => {
  const req = request(app)[method](url).auth(user, pass);
  return body === undefined ? req : req.set('Content-Type', 'text/plain').send(body);
};

describe('fragment versions', () => {
  let id;
  const base = () => `/v1/fragments/${id}`;

  beforeEach(async () => {
    const res = await send('post', '/v1/fragments', 'v1 data');
    id = res.body.fragment.id;
  });

  afterEach(async () => {
    try {
      const f = await Fragment.byId(ownerId, id);
      await f.deleteWithVersions();
    } catch {
      // already deleted
    }
  });

  test('a new fragment has only its current version', async () => {
    const res = await send('get', `${base()}/versions`);

    expect(res.statusCode).toBe(200);
    expect(res.body.versions).toHaveLength(1);
    expect(res.body.versions[0]).toMatchObject({ version: 1, current: true });
  });

  test('each PUT with new data archives the previous one', async () => {
    await send('put', base(), 'v2 data');
    const put = await send('put', base(), 'v3 data');

    expect(put.body.fragment.version).toBe(3);

    const list = await send('get', `${base()}/versions`);
    expect(list.body.versions.map((v) => [v.version, v.current])).toEqual([
      [1, false],
      [2, false],
      [3, true],
    ]);

    expect((await send('get', `${base()}/versions/1`)).text).toBe('v1 data');
    expect((await send('get', `${base()}/versions/2`)).text).toBe('v2 data');
    expect((await send('get', `${base()}/versions/3`)).text).toBe('v3 data');
  });

  test('a PUT with identical data does not create a version', async () => {
    const res = await send('put', base(), 'v1 data');

    expect(res.body.fragment.version).toBe(1);
  });

  test('restoring an old version makes a new current version with the old data', async () => {
    await send('put', base(), 'v2 data');
    const res = await send('post', `${base()}/versions/1/restore`);

    expect(res.statusCode).toBe(200);
    expect(res.body.fragment.version).toBe(3);
    expect((await send('get', base())).text).toBe('v1 data');
    expect((await send('get', `${base()}/versions/2`)).text).toBe('v2 data');
  });

  test('restoring the current version returns 400', async () => {
    const res = await send('post', `${base()}/versions/1/restore`);

    expect(res.statusCode).toBe(400);
  });

  test.each(['9', '0', 'abc', '1.5'])('unknown version "%s" returns 404', async (n) => {
    expect((await send('get', `${base()}/versions/${n}`)).statusCode).toBe(404);
    expect((await send('post', `${base()}/versions/${n}/restore`)).statusCode).toBe(404);
  });

  test("another user cannot see or restore someone's versions", async () => {
    await send('put', base(), 'v2 data');

    const list = await send('get', `${base()}/versions`, undefined, otherUsername, otherPassword);
    const get = await send('get', `${base()}/versions/1`, undefined, otherUsername, otherPassword);
    const restore = await send(
      'post',
      `${base()}/versions/1/restore`,
      undefined,
      otherUsername,
      otherPassword
    );

    expect([list.statusCode, get.statusCode, restore.statusCode]).toEqual([404, 404, 404]);
  });

  test('only the newest archived versions are kept once the cap is passed', async () => {
    const f = await Fragment.byId(ownerId, id);
    for (let i = 2; i <= 14; i += 1) {
      await send('put', base(), `v${i} data`);
    }
    const list = await send('get', `${base()}/versions`);

    expect(list.body.versions.length).toBeLessThanOrEqual(11); // 10 archived + current
    expect(list.body.versions.at(-1).version).toBe(14);
    expect((await send('get', `${base()}/versions/1`)).statusCode).toBe(404);
    expect(f.id).toBe(id);
  });

  test('deleting a fragment removes its versions too', async () => {
    await send('put', base(), 'v2 data');
    expect((await send('delete', base())).statusCode).toBe(204);
    expect((await send('get', `${base()}/versions`)).statusCode).toBe(404);
  });
});
