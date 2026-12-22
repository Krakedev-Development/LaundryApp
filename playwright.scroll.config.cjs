const base = require('./playwright.config.cjs');
module.exports = {
  ...base,
  testMatch: '**/scroll-responder.spec.cjs',
  use: { ...base.use, baseURL: 'http://127.0.0.1:8098', hasTouch: true },
  webServer: {
    command: 'pnpm exec expo start --web --localhost --port 8098',
    env: { CI: '1', BROWSER: 'none' },
    url: 'http://127.0.0.1:8098', reuseExistingServer: false, timeout: 120000,
  },
};
