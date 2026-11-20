const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');
const { createSuccessResponse } = require('../../response');

module.exports = async (req, res) => {
  logger.debug('Listing fragments for authenticated user');
  const fragments = await Fragment.byUser(req.user, req.query.expand === '1');
  logger.info({ count: fragments.length }, 'Listed fragments');
  res.status(200).json(createSuccessResponse({ fragments }));
};
