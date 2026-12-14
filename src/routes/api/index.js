const express = require('express');
const contentType = require('content-type');
const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');

const router = express.Router();

const rawBody = () =>
  express.raw({
    inflate: true,
    limit: '5mb',
    type: (req) => {
      try {
        const { type } = contentType.parse(req.headers['content-type']); // allows us to parse the content-type header for any version
        const supported = Fragment.isSupportedType(type);
        logger.debug({ type, supported }, 'Checked fragment request Content-Type');
        return supported;
      } catch {
        return false;
      }
    },
  });

router.get('/fragments', require('./get'));
router.get('/fragments/:id', require('./get-id.js'));
router.get('/fragments/:id/metadata', require('./get-metadata.js'));
router.post('/fragments', rawBody(), require('./post'));
router.put('/fragments/:id', rawBody(), require('./put-id'));
router.delete('/fragments/:id', require('./delete'));
router.get('/fragments/:id/versions', require('./get-versions'));
router.get('/fragments/:id/versions/:version', require('./get-version'));
router.post('/fragments/:id/versions/:version/restore', require('./restore-version'));

module.exports = router;
