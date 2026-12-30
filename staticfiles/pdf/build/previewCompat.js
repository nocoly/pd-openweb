// The standalone viewer and its worker run outside the app's polyfills.
function addFallback(target, name, value) {
  if (typeof target[name] !== 'function') {
    Object.defineProperty(target, name, { configurable: true, writable: true, value });
  }
}

function at(index) {
  const offset = Math.trunc(Number(index) || 0);
  const position = offset < 0 ? this.length + offset : offset;
  return position >= 0 && position < this.length ? this[position] : undefined;
}

[Array.prototype, String.prototype, Object.getPrototypeOf(Uint8Array.prototype)].forEach(target => {
  addFallback(target, 'at', at);
});

addFallback(Array.prototype, 'findLast', function (callback, thisArg) {
  for (let index = this.length - 1; index >= 0; index--) {
    const value = this[index];
    if (callback.call(thisArg, value, index, this)) return value;
  }
});

addFallback(Object, 'hasOwn', (value, key) => Object.prototype.hasOwnProperty.call(value, key));

if (typeof Promise.withResolvers !== 'function') {
  Object.defineProperty(Promise, 'withResolvers', {
    configurable: true,
    writable: true,
    value() {
      let resolve, reject;
      const promise = new this((resolvePromise, rejectPromise) => {
        resolve = resolvePromise;
        reject = rejectPromise;
      });
      return { promise, resolve, reject };
    },
  });
}

if (typeof Promise.try !== 'function') {
  Object.defineProperty(Promise, 'try', {
    configurable: true,
    writable: true,
    value(callback, ...args) {
      return new this(resolve => resolve(callback(...args)));
    },
  });
}

if (typeof AbortSignal.any !== 'function') {
  Object.defineProperty(AbortSignal, 'any', {
    configurable: true,
    writable: true,
    value(signals) {
      const controller = new AbortController();
      const onAbort = ({ target }) => controller.abort(target.reason);

      controller.signal.addEventListener(
        'abort',
        () => {
          for (const signal of signals) signal.removeEventListener('abort', onAbort);
        },
        { once: true },
      );

      for (const signal of signals) {
        if (signal.aborted) {
          controller.abort(signal.reason);
          break;
        }

        signal.addEventListener('abort', onAbort, { once: true });
      }

      return controller.signal;
    },
  });
}
