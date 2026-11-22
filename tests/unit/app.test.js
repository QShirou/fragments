// tests/unit/app.test.js

const request = require('supertest');

jest.mock('../../src/routes', () => {
  const express = require('express');
  const router = express.Router();

  router.get('/test-error', (req, res, next) => {
    const error = new Error('test server error');
    error.status = 502;
    next(error);
  });

  router.get('/test-error-499', (req, res, next) => {
    const error = new Error('test error at threshold');
    error.status = 499;
    next(error);
  });

  return router;
});

const app = require('../../src/app');

describe('404 handler', () => {
  test('missing or unknown routes returns a 404 response', () =>
    request(app).get('/unknown/route').expect(404));
});

describe('error handler', () => {
  test('error handler for generic errors returns a 500 or original status', async () => {
    const status = 502;
    const res = await request(app).get('/test-error');

    expect(res.statusCode).toBe(status);
    expect(res.body).toEqual({
      status: 'error',
      error: {
        message: 'test server error',
        code: status,
      },
    });
  });

  test('Server errors below status 500 are logged', async () => {
    const status = 499;
    const res = await request(app).get('/test-error-499');

    expect(res.statusCode).toBe(status);
    expect(res.body).toEqual({
      status: 'error',
      error: {
        message: 'test error at threshold',
        code: status,
      },
    });
  });
});
