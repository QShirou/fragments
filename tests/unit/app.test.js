// tests/unit/app.test.js

const request = require('supertest');
const app = require('../../src/app');

describe('404 handler', () => {
  test('missing or unknown routes returns a 404 response', () =>
    request(app).get('/unknown/route').expect(404));
});
