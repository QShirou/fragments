const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');
const { createErrorResponse } = require('../../response');

module.exports = async (req, res) => {
  try {
    const fragment = await Fragment.byId(req.user, req.params.id);
    const data = await fragment.getData();
    res.status(200).set('Content-Type', fragment.type).send(data);
  } catch (err) {
    logger.warn({ err, id: req.params.id }, 'Fragment not found');
    res.status(404).json(createErrorResponse(404, 'fragment not found'));
  }
};
