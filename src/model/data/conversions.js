// src/model/conversions.js

// Third-party converters used to handle text formats and raster images.
const MarkdownIt = require('markdown-it');
const { convert: htmlToText } = require('html-to-text');
const { parse: parseCsv } = require('csv-parse/sync');
const YAML = require('js-yaml');
const sharp = require('sharp');

// Markdown rendering is shared across all Markdown fragments.
const md = new MarkdownIt();

// Image conversions are limited to formats supported by Sharp.
const IMAGES = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

// Normalize bytes and HTML so conversion functions have consistent inputs.
const text = (buf) => buf.toString('utf-8');
const htmlToPlain = (html) => htmlToText(html, { wordwrap: false });

// Lookup table of supported text conversions, keyed by source and target MIME type.
const TEXT_CONVERSIONS = {
  'text/markdown': {
    'text/html': (b) => md.render(text(b)),
    'text/plain': (b) => htmlToPlain(md.render(text(b))),
  },
  'text/html': { 'text/plain': (b) => htmlToPlain(text(b)) },
  'text/csv': {
    'text/plain': (b) => text(b),
    'application/json': (b) =>
      JSON.stringify(parseCsv(text(b), { columns: true, skip_empty_lines: true })),
  },
  'application/json': {
    'text/plain': (b) => text(b),
    'application/yaml': (b) => YAML.stringify(JSON.parse(text(b))),
  },
  'application/yaml': { 'text/plain': (b) => text(b) },
};

/**
 * Lists the MIME types available as conversion targets.
 * Images can be converted to any format in the supported image set.
 */
function formatsFor(mimeType) {
  if (IMAGES[mimeType]) return Object.keys(IMAGES);
  return Object.keys(TEXT_CONVERSIONS[mimeType] || {});
}

// Dispatches image conversions through Sharp and text conversions through the lookup table.
async function convert(data, from, to) {
  if (from === to) return data;
  if (IMAGES[from] && IMAGES[to]) return sharp(data).toFormat(IMAGES[to]).toBuffer();
  const fn = TEXT_CONVERSIONS[from] && TEXT_CONVERSIONS[from][to];
  if (!fn) throw new Error(`cannot convert ${from} to ${to}`);
  return Buffer.from(fn(data), 'utf-8');
}

module.exports = { formatsFor, convert };
