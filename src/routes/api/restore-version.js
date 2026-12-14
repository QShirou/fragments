const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');
const { createSuccessResponse, createErrorResponse } = require('../../response');

module.exports = async (req, res) => {
  let fragment;
  try {
    fragment = await Fragment.byId(req.user, req.params.id);
  } catch (err) {
    logger.warn({ err, id: req.params.id }, 'Fragment not found');
    return res.status(404).json(createErrorResponse(404, 'fragment not found'));
  }

  const n = /^\d+$/.test(req.params.version) ? Number(req.params.version) : NaN;
  if (!fragment.hasVersion(n)) {
    return res.status(404).json(createErrorResponse(404, 'version not found'));
  }
  if (n === fragment.version) {
    return res.status(400).json(createErrorResponse(400, 'version is already the current one'));
  }

  try {
    const old = await fragment.getVersionData(n);
    await fragment.archiveCurrent();
    await fragment.setData(old);
    logger.info({ id: fragment.id, restored: n, version: fragment.version }, 'Restored version');
    return res.status(200).json(createSuccessResponse({ fragment }));
  } catch (err) {
    logger.error({ err, id: fragment.id, version: n }, 'Unable to restore version');
    return res.status(500).json(createErrorResponse(500, 'unable to restore version'));
  }
};
