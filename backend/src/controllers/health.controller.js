function createHealthController(dbHandle, webSearchAdapter) {
  return async (_req, res) => {
    const dbConnected = await dbHandle.checkHealth();

    if (!dbConnected) {
      res.status(503).json({
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'MySQL health query failed',
        },
      });
      return;
    }

    const searchMode = webSearchAdapter ? webSearchAdapter.getActiveMode() : 'local_ephemeral';

    res.status(200).json({
      status: 'ok',
      database: 'connected',
      engine: 'mysql',
      mode: searchMode === 'serpapi' ? 'live' : 'sample',
      searchProviderMode: searchMode,
      timestamp: new Date().toISOString(),
    });
  };
}

module.exports = {
  createHealthController,
};
