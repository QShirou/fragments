// tests/unit/get-id-data.test.js
// This file tests data conversions for YAML, JSON and CSV
const {
  get,
  getRaw,
  bodyText,
  useFragments,
  expectConversion,
} = require('./helpers/get-id-helpers');

// Each row: stored type -> requested type, with a check on the converted body.
const DATA_CASES = [
  {
    from: 'text/csv',
    to: 'text/csv',
    content: 'name\nAda\n',
    check: (body) => expect(body).toBe('name\nAda\n'),
  },
  {
    from: 'text/csv',
    to: 'text/plain',
    content: 'name\nAda\n',
    check: (body) => expect(body).toBe('name\nAda\n'),
  },
  {
    from: 'text/csv',
    to: 'application/json',
    content: 'name\nAda\n',
    // The header row becomes the keys, and each later row becomes an object.
    check: (body) => expect(JSON.parse(body)).toEqual([{ name: 'Ada' }]),
  },
  {
    from: 'application/json',
    to: 'application/json',
    content: '{"name":"Ada"}',
    check: (body) => expect(JSON.parse(body)).toEqual({ name: 'Ada' }),
  },
  {
    from: 'application/json',
    to: 'text/plain',
    content: '{"name":"Ada"}',
    check: (body) => expect(body).toBe('{"name":"Ada"}'),
  },
  {
    from: 'application/json',
    to: 'application/yaml',
    content: '{"name":"Ada"}',
    check: (body) => expect(body).toBe('name: Ada\n'),
  },
  {
    from: 'application/yaml',
    to: 'application/yaml',
    content: 'name: Ada\n',
    check: (body) => expect(body).toBe('name: Ada\n'),
  },
  {
    from: 'application/yaml',
    to: 'text/plain',
    content: 'name: Ada\n',
    check: (body) => expect(body).toBe('name: Ada\n'),
  },
];

describe('GET /v1/fragments/:id data conversions', () => {
  const createFragment = useFragments();

  test.each(DATA_CASES)('converts $from to $to', async ({ from, to, content, check }) => {
    const fragment = await createFragment(from, content);
    // A charset parameter must be ignored when matching the media type.
    const res = await getRaw(fragment.id, `${to}; charset=utf-8`);

    expectConversion({ res, from, to });
    check(bodyText(res));
  });

  test('converts a CSV with several rows and columns to JSON', async () => {
    const fragment = await createFragment('text/csv', 'name,age\nAda,36\nGrace,45\n');
    const res = await getRaw(fragment.id, 'application/json');

    expect(res.statusCode).toBe(200);
    // csv-parse returns every value as a string unless you configure type casting.
    expect(JSON.parse(bodyText(res))).toEqual([
      { name: 'Ada', age: '36' },
      { name: 'Grace', age: '45' },
    ]);
  });

  test('keeps quoted CSV fields containing commas as one value', async () => {
    const fragment = await createFragment('text/csv', 'name,note\nAda,"hello, world"\n');
    const res = await getRaw(fragment.id, 'application/json');

    expect(JSON.parse(bodyText(res))).toEqual([{ name: 'Ada', note: 'hello, world' }]);
  });

  test('converts nested JSON to equivalent YAML', async () => {
    const fragment = await createFragment(
      'application/json',
      '{"name":"Ada","skills":["math","code"]}'
    );
    const res = await getRaw(fragment.id, 'application/yaml');

    expect(res.statusCode).toBe(200);
    expect(bodyText(res)).toBe('name: Ada\nskills:\n  - math\n  - code\n');
  });

  test('returns an error instead of crashing when JSON data is invalid', async () => {
    const fragment = await createFragment('application/json', '{not valid json');
    const res = await getRaw(fragment.id, 'application/yaml');

    // The spec doesn't say what to return here; your route currently answers 500.
    expect(res.statusCode).toBe(500);
  });
});

describe('GET /v1/fragments/:id JSON-YAML conversions with empty data', () => {
  const createFragment = useFragments();

  test('empty JSON cannot be parsed, so converting it to YAML fails cleanly', async () => {
    const fragment = await createFragment('application/json', '');
    const res = await get(fragment.id, 'application/yaml');

    // An empty string is not valid JSON. The spec doesn't say what to return here;
    // your route currently answers 500, same as other invalid JSON.
    expect(res.statusCode).toBe(500);
    expect(res.body.status).toBe('error');
  });
});
