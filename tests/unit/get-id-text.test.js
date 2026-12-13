// tests/unit/get-id-text.test.js
// This file tests text conversions for Markdown and HTML
const { getRaw, bodyText, useFragments, expectConversion } = require('./helpers/get-id-helpers');

// Each row: stored type -> requested type, with a check on the converted body.
const TEXT_CASES = [
  {
    from: 'text/plain',
    to: 'text/plain',
    content: 'Hello',
    check: (body) => expect(body).toBe('Hello'),
  },
  {
    from: 'text/markdown',
    to: 'text/markdown',
    content: '# Hello',
    check: (body) => expect(body).toBe('# Hello'),
  },
  {
    from: 'text/markdown',
    to: 'text/html',
    content: '# Hello',
    check: (body) => expect(body).toContain('<h1>Hello</h1>'),
  },
  {
    from: 'text/markdown',
    to: 'text/plain',
    content: '# Hello',
    check: (body) => {
      // html-to-text upper-cases headings, so match case-insensitively.
      expect(body).toMatch(/hello/i);
      expect(body).not.toMatch(/[<#]/);
    },
  },
  {
    from: 'text/html',
    to: 'text/html',
    content: '<h1>Hello</h1>',
    check: (body) => expect(body).toBe('<h1>Hello</h1>'),
  },
  {
    from: 'text/html',
    to: 'text/plain',
    content: '<h1>Hello</h1>',
    check: (body) => {
      expect(body).toMatch(/hello/i);
      expect(body).not.toContain('<');
    },
  },
];

describe('GET /v1/fragments/:id text conversions', () => {
  const createFragment = useFragments();

  test.each(TEXT_CASES)('converts $from to $to', async ({ from, to, content, check }) => {
    const fragment = await createFragment(from, content);
    // A charset parameter must be ignored when matching the media type.
    const res = await getRaw(fragment.id, `${to}; charset=utf-8`);

    expectConversion({ res, from, to });
    check(bodyText(res));
  });

  test('Content-Length describes the converted representation', async () => {
    const fragment = await createFragment('text/markdown', '# Hello');
    const res = await getRaw(fragment.id, 'text/html');

    expect(Number(res.headers['content-length'])).toBe(res.body.length);
    expect(res.body.length).not.toBe(Buffer.byteLength('# Hello'));
  });

  test('preserves non-ASCII characters through a conversion', async () => {
    const fragment = await createFragment('text/markdown', '# Café ☕');
    const res = await getRaw(fragment.id, 'text/html');

    expect(res.statusCode).toBe(200);
    expect(bodyText(res)).toContain('Café ☕');
  });
});
