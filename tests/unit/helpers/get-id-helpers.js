// tests/unit/helpers/get-id-helpers.js
// This file contains helpers for all of the GET /v1/fragments/:id tests, including content negotiation and conversions.
const request = require('supertest');
const app = require('../../../src/app');
const hash = require('../../../src/hash');
const { Fragment } = require('../../../src/model/fragment');

const username = 'test-user1@fragments-testing.com';
const password = 'test-password1';
const ownerId = hash(username);
const otherOwnerId = hash('someone-else@fragments-testing.com');

const binaryParser = (res, callback) => {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
};

const get = (id, accept) => {
  const req = request(app).get(`/v1/fragments/${id}`).auth(username, password);
  return accept === undefined ? req : req.set('Accept', accept);
};
const getRaw = (id, accept) => get(id, accept).buffer(true).parse(binaryParser);
const getMetadata = (id) =>
  request(app).get(`/v1/fragments/${id}/metadata`).auth(username, password);
const bodyText = (res) => res.body.toString('utf-8');

// Call inside a describe(): returns createFragment and registers cleanup for you.
function useFragments() {
  const created = [];

  afterEach(async () => {
    await Promise.all(created.splice(0).map((f) => Fragment.delete(f.ownerId, f.id)));
  });

  return async (type, content, owner = ownerId) => {
    const fragment = new Fragment({ ownerId: owner, type });
    await fragment.setData(Buffer.isBuffer(content) ? content : Buffer.from(content));
    created.push(fragment);
    return fragment;
  };
}

// Shared by the text and data files: every row converts one stored type to another.
function expectConversion({ res, from, to }) {
  expect(res.statusCode).toBe(200);
  const type = res.headers['content-type'];
  if (from === to) {
    expect(type.startsWith(to)).toBe(true);
  } else {
    expect(type).toBe(`${to}; charset=utf-8`);
  }
  expect(res.headers.vary).toMatch(/accept/i);
}

module.exports = {
  username,
  password,
  ownerId,
  otherOwnerId,
  get,
  getRaw,
  getMetadata,
  bodyText,
  useFragments,
  expectConversion,
};
