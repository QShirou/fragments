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

  try {
    await Fragment.delete(req.user, fragment.id);
    logger.info({ id: fragment.id }, 'Deleted fragment');
    return res.status(204).end();
  } catch (err) {
    logger.error({ err, id: fragment.id }, 'Unable to delete fragment');
    return res.status(500).json(createErrorResponse(500, 'unable to delete fragment'));
  }
};
