let pending = 0;

/** Raster and tile fetches started through `trackWork` that have not settled yet. */
export function pendingFetches(): number {
  return pending;
}

async function counted<T>(work: () => Promise<T>): Promise<T> {
  pending += 1;
  try {
    return await work();
  } finally {
    pending -= 1;
  }
}

/**
 * Wrap a pixel source so the harness knows when its data has arrived. Without
 * this a scene whose fetches are still in flight looks settled while blank.
 *
 * A Proxy, not a copy: loader instances carry prototype methods and getters.
 */
export function trackWork<S extends object>(source: S): S {
  const countedNames = new Set(['getRaster', 'getTile']);
  return new Proxy(source, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof property === 'string' && countedNames.has(property)) {
        const method = value as (...args: unknown[]) => Promise<unknown>;
        return (...args: unknown[]) =>
          counted(() => method.apply(target, args));
      }
      return typeof value === 'function' ? value.bind(target) : value;
    }
  });
}

/** Track every source in a pyramid, returning a fresh loader array. */
export function trackWorkAll<S extends object>(sources: S[]): S[] {
  return sources.map(source => trackWork(source));
}
