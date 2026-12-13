// tests/unit/get-id.test.js
// This file tests the GET /v1/fragments/:id endpoint, including content negotiation and conversions.

const request = require('supertest');
const sharp = require('sharp');
const app = require('../../src/app');
const { Fragment } = require('../../src/model/fragment');
const {
  username,
  password,
  ownerId,
  otherOwnerId,
  get,
  getRaw,
  getMetadata,
  bodyText,
  useFragments,
} = require('./helpers/get-id-helpers');

// Requests the spec says cannot be satisfied (4.5.1 and 4.5.6).
const NOT_ACCEPTABLE_CASES = [
  { from: 'text/plain', content: 'Hello', accept: 'image/png' },
  { from: 'text/markdown', content: '# Hello', accept: 'text/csv' },
  { from: 'text/html', content: '<h1>Hello</h1>', accept: 'text/markdown' },
  { from: 'text/csv', content: 'name\nAda\n', accept: 'application/yaml' },
  { from: 'application/json', content: '{"name":"Ada"}', accept: 'text/csv' },
  { from: 'application/yaml', content: 'name: Ada\n', accept: 'application/json' },
  { from: 'text/markdown', content: '# Hello', accept: 'text/html;q=0' },
];

// Accept header priority rules (4.5.1), using a stored Markdown fragment.
const NEGOTIATION_CASES = [
  { rule: 'highest q wins', accept: 'text/plain;q=0.5, text/html;q=0.9', expected: 'text/html' },
  {
    rule: 'client order breaks ties (plain first)',
    accept: 'text/plain, text/html',
    expected: 'text/plain',
  },
  {
    rule: 'client order breaks ties (html first)',
    accept: 'text/html, text/plain',
    expected: 'text/html',
  },
  {
    rule: 'q=0 entries are discarded',
    accept: 'text/html;q=0, text/plain;q=0.1',
    expected: 'text/plain',
  },
  {
    rule: 'more specific range wins at equal q',
    accept: 'text/*;q=0.8, text/html;q=0.8',
    expected: 'text/html',
  },
  {
    rule: 'original is preferred for a wildcard',
    accept: 'text/*',
    expected: 'text/markdown',
  },
  {
    rule: 'falls back when the top choice is impossible',
    accept: 'image/avif;q=1.0, text/html;q=0.9',
    expected: 'text/html',
  },
];

describe('GET /v1/fragments/:id', () => {
  const createFragment = useFragments();
  let pngData;

  beforeAll(async () => {
    pngData = await sharp({
      create: { width: 2, height: 2, channels: 3, background: '#ff0000' },
    })
      .png()
      .toBuffer();
  });

  describe('basics', () => {
    test('unauthenticated requests are denied', async () => {
      const fragment = await createFragment('text/plain', 'Hello');
      await request(app).get(`/v1/fragments/${fragment.id}`).expect(401);
    });

    test('without an Accept header, returns the original data and type', async () => {
      const fragment = await createFragment('text/plain; charset=utf-8', 'fragment response data');
      const res = await getRaw(fragment.id);

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe(fragment.type);
      expect(bodyText(res)).toBe('fragment response data');
      expect(res.headers.vary).toMatch(/accept/i);
    });

    test.each(['*/*', ' */* '])('Accept "%s" returns the original fragment', async (accept) => {
      const fragment = await createFragment('image/png', pngData);
      const res = await getRaw(fragment.id, accept);

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe('image/png');
      expect(res.body.equals(pngData)).toBe(true);
    });

    test('serves a fragment created through POST, converted on request', async () => {
      const post = await request(app)
        .post('/v1/fragments')
        .auth(username, password)
        .set('Content-Type', 'text/markdown')
        .send('# Hello');
      expect(post.statusCode).toBe(201);
      const { id } = post.body.fragment;

      try {
        const res = await getRaw(id, 'text/html');
        expect(res.statusCode).toBe(200);
        expect(res.headers['content-type']).toMatch(/^text\/html/);
        expect(bodyText(res)).toContain('<h1>Hello</h1>');
      } finally {
        await Fragment.delete(ownerId, id);
      }
    });

    test('returns 404 when the fragment does not exist', async () => {
      const res = await get('missing-fragment-id');

      expect(res.statusCode).toBe(404);
      expect(res.body).toEqual({
        status: 'error',
        error: { code: 404, message: 'fragment not found' },
      });
    });

    test("returns 404 (not 403) for another user's fragment", async () => {
      const fragment = await createFragment('text/plain', 'private', otherOwnerId);
      const res = await get(fragment.id);

      expect(res.statusCode).toBe(404);
      expect(res.body.status).toBe('error');
    });
  });

  describe('406 Not Acceptable', () => {
    test.each(NOT_ACCEPTABLE_CASES)(
      'returns 406 for $from with Accept: $accept',
      async ({ from, content, accept }) => {
        const fragment = await createFragment(from, content);
        const res = await get(fragment.id, accept);

        expect(res.statusCode).toBe(406);
        expect(res.headers.vary).toMatch(/accept/i);
        expect(res.body).toEqual({
          status: 'error',
          error: { code: 406, message: `fragment cannot be returned as ${accept}` },
        });
      }
    );

    test.each(['text/plain', 'application/json'])(
      'returns 406 for a PNG with Accept: %s',
      async (accept) => {
        const fragment = await createFragment('image/png', pngData);
        const res = await get(fragment.id, accept);

        expect(res.statusCode).toBe(406);
        expect(res.body.error.code).toBe(406);
      }
    );

    test('never uses 415 for an unsatisfied Accept header', async () => {
      const fragment = await createFragment('text/plain', 'Hello');
      const res = await get(fragment.id, 'image/png');

      expect(res.statusCode).not.toBe(415);
    });
  });

  describe('Accept header negotiation', () => {
    test.each(NEGOTIATION_CASES)('$rule', async ({ accept, expected }) => {
      const fragment = await createFragment('text/markdown', '# Hello');
      const res = await getRaw(fragment.id, accept);

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type'].startsWith(expected)).toBe(true);
    });
  });

  describe('stored fragment is not modified', () => {
    test('converting does not change metadata or stored data', async () => {
      const fragment = await createFragment('text/markdown', '# Hello');
      const before = (await getMetadata(fragment.id)).body.fragment;

      const converted = await getRaw(fragment.id, 'text/html');
      expect(converted.statusCode).toBe(200);

      const after = (await getMetadata(fragment.id)).body.fragment;
      expect(after).toEqual(before);
      expect(after.type).toBe('text/markdown');
      expect(after.size).toBe(Buffer.byteLength('# Hello'));

      const original = await getRaw(fragment.id, 'text/markdown');
      expect(bodyText(original)).toBe('# Hello');
    });
  });
});
