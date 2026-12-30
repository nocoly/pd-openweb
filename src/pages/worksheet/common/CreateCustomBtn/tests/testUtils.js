const React = require('react');
const { transformFileSync } = require('@babel/core');

function createNoopModule() {
  const noop = () => noop;
  return new Proxy(noop, {
    get(target, property) {
      if (property === '__esModule') return true;
      if (property === 'default') return noop;
      if (property === 'withOpeners') return Component => Component;
      return target[property] || noop;
    },
  });
}

function createStyledStub() {
  const createComponent = () => () => null;
  const tagFactory = () => createComponent();
  return new Proxy(tagFactory, {
    get: () => tagFactory,
    apply: () => tagFactory,
  });
}

function loadModule(filePath, stubs = {}) {
  const { code } = transformFileSync(filePath, {
    babelrc: false,
    presets: ['@babel/preset-react'],
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const module = { exports: {} };
  const noopModule = createNoopModule();

  function localRequire(request) {
    if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
    if (request === 'react') return React;
    if (['lodash', 'classnames', 'prop-types'].includes(request)) return require(request);
    if (request === 'styled-components') return { __esModule: true, default: createStyledStub() };
    if (request.endsWith('.less')) return {};
    return noopModule;
  }

  new Function('module', 'exports', 'require', code)(module, module.exports, localRequire);
  return module.exports;
}

function loadComponent(filePath, componentExpression, stubs = {}) {
  const { code } = transformFileSync(filePath, {
    babelrc: false,
    presets: ['@babel/preset-react'],
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const module = { exports: {} };
  const noopModule = createNoopModule();

  function localRequire(request) {
    if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
    if (request === 'react') return React;
    if (['lodash', 'classnames', 'prop-types'].includes(request)) return require(request);
    if (request === 'styled-components') return { __esModule: true, default: createStyledStub() };
    if (request.endsWith('.less')) return {};
    return noopModule;
  }

  new Function('module', 'exports', 'require', `${code}\nmodule.exports.__TestComponent = ${componentExpression};`)(
    module,
    module.exports,
    localRequire,
  );
  return module.exports.__TestComponent;
}

function installSynchronousState(component) {
  component.setState = (update, callback) => {
    const patch = typeof update === 'function' ? update(component.state, component.props) : update;
    component.state = { ...component.state, ...patch };
    callback?.();
  };
}

function collectText(node) {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(collectText).join('');
  if (!React.isValidElement(node)) return '';
  return collectText(node.props.children);
}

function findElement(node, type) {
  if (Array.isArray(node)) return node.map(child => findElement(child, type)).find(Boolean);
  if (!React.isValidElement(node)) return undefined;
  if (node.type === type) return node;
  return findElement(node.props.children, type);
}

function findElements(node, type) {
  if (Array.isArray(node)) return node.flatMap(child => findElements(child, type));
  if (!React.isValidElement(node)) return [];
  return [...(node.type === type ? [node] : []), ...findElements(node.props.children, type)];
}

function findElementByClassName(node, className) {
  if (Array.isArray(node)) return node.map(child => findElementByClassName(child, className)).find(Boolean);
  if (!React.isValidElement(node)) return undefined;
  if ((node.props.className || '').split(' ').includes(className)) return node;
  return findElementByClassName(node.props.children, className);
}

function renderComponent(Component, props) {
  return Component.prototype?.render ? new Component(props).render() : Component(props);
}

function installGlobals() {
  global._l = text => text;
  global.safeParse = (value, type) => {
    try {
      return JSON.parse(value);
    } catch {
      return type === 'array' ? [] : undefined;
    }
  };

  global.$ = () => ({ attr: () => {}, find: () => ({ click: () => {} }) });
  global.document = {};
  global.window = { md: { global: { Config: {} } } };
  global.md = global.window.md;
  global.alert = () => {};
}

// 供组件行为测试驱动真实 Hooks 逻辑；render 后执行 effect，unmount 时执行清理。
function createHookHarness() {
  const slots = [];
  let cursor;
  let effects;
  const react = {
    ...React,
    useId: () => `test-${cursor++}`,
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { value: typeof initial === 'function' ? initial() : initial };
      return [
        slots[index].value,
        value => {
          slots[index].value = typeof value === 'function' ? value(slots[index].value) : value;
        },
      ];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useMemo(get, deps) {
      const index = cursor++;

      if (!slots[index] || !deps.every((value, i) => Object.is(value, slots[index].deps[i]))) {
        slots[index] = { value: get(), deps };
      }

      return slots[index].value;
    },
    useCallback(fn, deps) {
      return react.useMemo(() => fn, deps);
    },
    useEffect(effect, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (
        previous?.deps &&
        deps &&
        deps.length === previous.deps.length &&
        deps.every((value, i) => Object.is(value, previous.deps[i]))
      )
        return;
      effects.push(() => {
        previous?.cleanup?.();
        slots[index] = { deps, cleanup: effect() };
      });
    },
  };
  return {
    react,
    render(Component, props) {
      cursor = 0;
      effects = [];
      const tree = Component(props);
      effects.forEach(effect => effect());
      return tree;
    },
    unmount: () => slots.forEach(slot => slot?.cleanup?.()),
  };
}

module.exports = {
  createHookHarness,
  collectText,
  findElement,
  findElements,
  findElementByClassName,
  installSynchronousState,
  installGlobals,
  loadComponent,
  loadModule,
  renderComponent,
};
