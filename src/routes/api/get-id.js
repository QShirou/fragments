const MarkdownIt = require('markdown-it');
const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');
const { createErrorResponse } = require('../../response');

const md = new MarkdownIt();

module.exports = async (req, res) => {
  let fragment;
  try {
    fragment = await Fragment.byId(req.user, req.params.id);
  } catch (err) {
    logger.warn({ err, id: req.params.id }, 'Fragment not found');
    return res.status(404).json(createErrorResponse(404, 'fragment not found'));
  }

  // The fragment's own type is listed first, so a missing or */* Accept header returns it unchanged.
  const available = [...new Set([fragment.mimeType, ...fragment.formats])];
  const wanted = req.accepts(available);

  if (!wanted) {
    return res
      .status(406)
      .json(createErrorResponse(406, `cannot convert ${fragment.mimeType} to the requested type`));
  }

  let data = await fragment.getData();
  let type = fragment.type;

  if (fragment.mimeType === 'text/markdown' && wanted === 'text/html') {
    data = Buffer.from(md.render(data.toString('utf-8')), 'utf-8');
    type = 'text/html; charset=utf-8';
  }

  res.status(200).set('Content-Type', type).send(data);
};
