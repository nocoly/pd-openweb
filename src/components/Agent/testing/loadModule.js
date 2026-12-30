// Agent 测试用模块加载器：babel 转译 ESM/JSX → CommonJS，按真实 import 关系递归加载，
// 支持 `src/` 别名与按 specifier stub 掉浏览器依赖（如 src/api/agent）。
// 与 streamEvents.test.js 等既有脚本同一套思路，抽出来供多个测试复用。
const fs = require('fs');
const path = require('path');
const { transformFileSync } = require('@babel/core');

const SRC_ROOT = path.resolve(__dirname, '../../..');
const EXTENSIONS = ['.js', '.jsx', '/index.js', '/index.jsx'];

function resolveFile(base) {
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return base;
  for (const ext of EXTENSIONS) {
    if (fs.existsSync(base + ext)) return base + ext;
  }

  return null;
}

function resolveSpecifier(specifier, fromFile) {
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    return resolveFile(path.resolve(path.dirname(fromFile), specifier));
  }

  if (specifier.startsWith('src/')) return resolveFile(path.join(SRC_ROOT, specifier.slice(4)));

  return null;
}

// 测试运行所需的最小全局：国际化、safeParse、localStorage 等由运行时注入的能力
function installGlobals() {
  if (!global._l) {
    global._l = (text, ...args) => args.reduce((acc, arg, i) => acc.replace(`%${i}`, arg), text);
  }

  if (!global.safeParse) {
    global.safeParse = (str, type) => {
      try {
        return JSON.parse(str);
      } catch {
        return type === 'array' ? [] : {};
      }
    };
  }

  if (!global.localStorage) {
    const store = new Map();

    global.localStorage = {
      getItem: key => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: key => store.delete(key),
      clear: () => store.clear(),
    };
  }

  if (!global.safeLocalStorageSetItem) {
    global.safeLocalStorageSetItem = (key, value) => global.localStorage.setItem(key, value);
  }

  if (!global.window) global.window = global;
}

// stubs：{ [specifier]: moduleExports }。返回 load(相对 Agent 目录的文件) 函数，同一个 loader 内模块单例共享。
function createLoader(stubs = {}) {
  installGlobals();
  const cache = new Map();

  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;

    const module = { exports: {} };

    cache.set(file, module);

    const { code } = transformFileSync(file, {
      babelrc: false,
      configFile: false,
      presets: ['@babel/preset-react'],
      plugins: ['@babel/plugin-transform-modules-commonjs'],
    });

    const localRequire = specifier => {
      if (Object.prototype.hasOwnProperty.call(stubs, specifier)) return stubs[specifier];
      const resolved = resolveSpecifier(specifier, file);

      if (resolved) return load(resolved);
      return require(specifier);
    };

    new Function('require', 'module', 'exports', code)(localRequire, module, module.exports);
    return module.exports;
  }

  return relativeFile => load(path.resolve(__dirname, '..', relativeFile));
}

module.exports = { createLoader };
