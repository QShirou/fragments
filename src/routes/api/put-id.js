const contentType = require('content-type');
const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');
const invalidContentType = require('../../validate-data');
const { createSuccessResponse, createErrorResponse } = require('../../response');

module.exports = async (req, res) => {
  let parsedContentType;
  try {
    parsedContentType = contentType.parse(req.headers['content-type']);
  } catch (err) {
    logger.warn({ err }, 'Invalid or missing Content-Type for fragment update');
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

  let fragment;
  try {
    fragment = await Fragment.byId(req.user, req.params.id);
  } catch (err) {
    logger.warn({ err, id: req.params.id }, 'Fragment not found');
    return res.status(404).json(createErrorResponse(404, 'fragment not found'));
  }

  if (fragment.mimeType.toLowerCase() !== parsedContentType.type.toLowerCase()) {
    logger.warn(
      { id: fragment.id, existingType: fragment.mimeType, requestedType: parsedContentType.type },
      'Fragment Content-Type cannot be changed'
    );
    return res
      .status(400)
      .json(createErrorResponse(400, 'Content-Type must match the existing fragment type'));
  }

  try {
    const current = await fragment.getData();
    if (!current.equals(req.body)) {
      await fragment.archiveCurrent(current);
    }

    await fragment.setData(req.body);
    logger.info(
      { id: fragment.id, type: fragment.mimeType, size: fragment.size },
      'Updated fragment'
    );
    return res.status(200).json(createSuccessResponse({ fragment }));
  } catch (err) {
    logger.error({ err, id: fragment.id }, 'Unable to update fragment');
    return res.status(500).json(createErrorResponse(500, 'unable to update fragment'));
  }
};
