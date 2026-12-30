// npm run test:agent 入口：逐个执行 src/components/Agent 下的 *.test.js（各自独立进程，互不污染全局）
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function collect(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : collect(full);
    return entry.name.endsWith('.test.js') ? [full] : [];
  });
}

const files = collect(ROOT).sort();
const failed = [];

files.forEach(file => {
  const name = path.relative(ROOT, file);
  const result = spawnSync(process.execPath, [file], { encoding: 'utf8' });

  if (result.status === 0) {
    console.log(`✓ ${name}`);
  } else {
    failed.push(name);
    console.log(`✗ ${name}\n${result.stdout}${result.stderr}`);
  }
});

console.log(`\n${files.length - failed.length}/${files.length} passed`);
process.exit(failed.length ? 1 : 0);
