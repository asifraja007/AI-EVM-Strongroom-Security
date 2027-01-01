import { randomBytes } from 'node:crypto'
import { delimiter } from 'node:path'
import { defineConfig } from '@playwright/test'
import config from './playwright.config'
process.env.MAT_BROWSER_PASSWORD ||= randomBytes(24).toString('hex')
process.env.MAT_TEST_PORT = '18146'
export default defineConfig({
  ...config,
  testMatch: '**/*.stack.ts',
  webServer: [
    {
      cwd: '..',
      env: { PYTHONPATH: ['backend', 'ai-engine'].join(delimiter) },
      command:
        process.platform === 'win32'
          ? '.venv\\Scripts\\python.exe backend/tests/browser_server.py'
          : '.venv/bin/python backend/tests/browser_server.py',
      url: 'http://127.0.0.1:18146/health',
      timeout: 30000,
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
      url: 'http://127.0.0.1:4173',
      timeout: 30000,
    },
  ],
})
