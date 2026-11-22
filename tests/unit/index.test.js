const authEnvVars = [
  'AWS_COGNITO_POOL_ID',
  'AWS_COGNITO_CLIENT_ID',
  'HTPASSWD_FILE',
  'NODE_ENV',
];

const originalEnv = Object.fromEntries(authEnvVars.map((key) => [key, process.env[key]]));

const clearAuthEnv = () => {
  authEnvVars.forEach((key) => {
    delete process.env[key];
  });
};

const loadAuth = () => {
  let auth;
  jest.isolateModules(() => {
    auth = require('../../src/auth');
  });
  return auth;
};

describe('authorization configuration', () => {
  beforeEach(() => {
    clearAuthEnv();
  });

  afterEach(() => {
    authEnvVars.forEach((key) => {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = originalEnv[key];
      }
    });
    jest.dontMock('../../src/auth/cognito');
  });

  test('rejects configuration for both Cognito and HTTP Basic Auth', () => {
    process.env.AWS_COGNITO_POOL_ID = 'pool-id';
    process.env.AWS_COGNITO_CLIENT_ID = 'client-id';
    process.env.HTPASSWD_FILE = 'users.htpasswd';

    expect(loadAuth).toThrow(
      'env contains configuration for both AWS Cognito and HTTP Basic Auth. Only one is allowed.'
    );
  });

  test('loads Cognito authorization when its configuration is present', () => {
    const cognito = { strategy: jest.fn(), authenticate: jest.fn() };
    process.env.AWS_COGNITO_POOL_ID = 'pool-id';
    process.env.AWS_COGNITO_CLIENT_ID = 'client-id';
    jest.doMock('../../src/auth/cognito', () => cognito);

    expect(loadAuth()).toBe(cognito);
  });

  test('rejects configuration when no authorization provider is configured', () => {
    expect(loadAuth).toThrow('missing env vars: no authorization configuration found');
  });
});