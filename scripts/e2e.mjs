// Runs Playwright with browsers kept inside node_modules, so nothing is installed elsewhere on the machine.
import { spawnSync } from 'node:child_process';

const env = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: '0' };
const run = (...args) => spawnSync('npx', ['--no-install', 'playwright', ...args], { stdio: 'inherit', env }).status ?? 1;

const installed = run('install', 'chromium', 'webkit');
if (installed !== 0) console.warn(`[e2e] BROWSER_INSTALL E_EXIT_${installed}: trying the browsers that are already here`);
process.exit(run('test', ...process.argv.slice(2)));
