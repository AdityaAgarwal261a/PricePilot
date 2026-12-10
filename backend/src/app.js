const cors = require('cors');
const express = require('express');
const path = require('path');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { requestLogger } = require('./middleware/requestLogger');
const { createApiRouter } = require('./routes');

function createApp(dbHandle, config = {}) {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(requestLogger);

  app.use('/images', express.static(path.resolve(process.cwd(), 'public/images')));

  const { router, priceMonitorJob } = createApiRouter(dbHandle, config);
  app.use('/api', router);
  app.locals.priceMonitorJob = priceMonitorJob;

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};
