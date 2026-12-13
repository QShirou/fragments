const contentType = require('content-type');
const { Fragment } = require('../../model/fragment');
const invalidContentType = require('../../validate-data');
const logger = require('../../logger');
const { createSuccessResponse, createErrorResponse } = require('../../response');

module.exports = async (req, res) => {
  let parsedContentType;
  try {
    parsedContentType = contentType.parse(req.headers['content-type']); // allows to parse the content-type header for any version
  } catch (err) {
    logger.warn({ err }, 'Invalid or missing Content-Type for fragment');
    return res.status(400).json(createErrorResponse(400, 'invalid or missing Content-Type header'));
  }

  if (!Fragment.isSupportedType(parsedContentType.type)) {
    logger.warn({ type: parsedContentType.type }, 'Unsupported fragment Content-Type');
    return res
      .status(415)
      .json(createErrorResponse(415, `unsupported Content-Type: ${parsedContentType.type}`));
  }

  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    logger.warn({ type: parsedContentType.type }, 'Fragment request body was missing or empty');
    return res.status(400).json(createErrorResponse(400, 'fragment body cannot be empty'));
  }

  const invalid = await invalidContentType(parsedContentType.type, req.body);
  if (invalid) {
    logger.warn({ type: parsedContentType.type }, invalid);
    return res.status(400).json(createErrorResponse(400, invalid));
  }

  logger.debug(
    { type: parsedContentType.type, size: req.body.length },
    'Processing fragment creation request'
  );

  const fragment = new Fragment({
    ownerId: req.user,
    type: req.get('Content-Type'),
  });
  await fragment.setData(req.body);

  const apiUrl = process.env.API_URL || `${req.protocol}://${req.headers.host}`;
  const location = new URL(`/v1/fragments/${fragment.id}`, apiUrl);

  logger.info(
    { fragmentId: fragment.id, type: fragment.mimeType, size: fragment.size, location },
    'Created fragment'
  );

  return res.status(201).location(location.toString()).json(createSuccessResponse({ fragment }));
};
