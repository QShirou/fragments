const accepts = require('accepts');
const { Fragment } = require('../../model/fragment');
const { convert } = require('../../model/data/conversions');
const logger = require('../../logger');
const { createErrorResponse } = require('../../response');

// Keep only the media range and its q value, so "text/plain; charset=utf-8" matches "text/plain"
const stripParams = (header) =>
  (header || '*/*')
    .split(',')
    .map((entry) => {
      const [range, ...params] = entry.split(';');
      const q = params.find((p) => /^\s*q\s*=/i.test(p));
      return q ? `${range.trim()};${q.trim()}` : range.trim();
    })
    .join(',');

const withCharset = (type) => (type.startsWith('image/') ? type : `${type}; charset=utf-8`);

module.exports = async (req, res) => {
  res.vary('Accept');

  let fragment;
  try {
    fragment = await Fragment.byId(req.user, req.params.id);
  } catch (err) {
    logger.warn({ err, id: req.params.id }, 'Fragment not found');
    return res.status(404).json(createErrorResponse(404, 'fragment not found'));
  }

  const available = [...new Set([fragment.mimeType, ...fragment.formats])];
  const wanted = accepts({ headers: { accept: stripParams(req.get('Accept')) } }).type(available);

  if (!wanted) {
    return res
      .status(406)
      .json(createErrorResponse(406, `fragment cannot be returned as ${req.get('Accept')}`));
  }

  try {
    const data = await fragment.getData();
    const body = await convert(data, fragment.mimeType, wanted);
    const type = wanted === fragment.mimeType ? fragment.type : withCharset(wanted);
    return res.status(200).set('Content-Type', type).send(body);
  } catch (err) {
    logger.error({ err, id: fragment.id, wanted }, 'Unable to read or convert fragment');
    return res.status(500).json(createErrorResponse(500, 'unable to convert fragment'));
  }
};
