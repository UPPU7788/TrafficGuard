const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.join(__dirname, '..');

console.log('Starting TrafficGuard Unified Node.js + Express.js Server...');

const backend = spawn('node', ['server.js'], {
  cwd: path.join(rootDir, 'backend'),
  stdio: 'inherit',
});

backend.on('error', (err) => {
  console.error('[TrafficGuard Server Startup Error]:', err.message);
  process.exit(1);
});

backend.on('exit', (code) => {
  if (code !== 0) {
    console.error(`[TrafficGuard Server exited with code ${code}]`);
  }
  process.exit(code || 0);
});

const shutdown = () => {
  backend.kill();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
