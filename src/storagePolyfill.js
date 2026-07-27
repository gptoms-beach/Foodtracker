// Backs the app's window.storage.get/set calls with localStorage so data
// persists in a plain browser (the code was written for a host environment
// that provides window.storage natively).
if (typeof window !== "undefined" && !window.storage) {
  window.storage = {
    async get(key) {
      const value = window.localStorage.getItem(key);
      return { value };
    },
    async set(key, value) {
      window.localStorage.setItem(key, value);
    },
  };
}
