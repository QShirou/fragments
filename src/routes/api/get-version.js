const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');
const { createErrorResponse } = require('../../response');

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

  try {
    const data = await fragment.getVersionData(n);
    return res.status(200).set('Content-Type', fragment.type).send(data);
  } catch (err) {
    logger.error({ err, id: fragment.id, version: n }, 'Unable to read fragment version');
    return res.status(500).json(createErrorResponse(500, 'unable to read fragment version'));
  }
};
