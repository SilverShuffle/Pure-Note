/** Loads a third-party script once per page; every caller gets the same promise. */
const cache = new Map<string, Promise<void>>();

export function loadScript(src: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const cached = cache.get(src);
  if (cached) return cached;

  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      cache.delete(src); // allow a retry later
      reject(new Error(`Failed to load ${src}`));
    };
    document.body.appendChild(script);
  });
  cache.set(src, promise);
  return promise;
}
