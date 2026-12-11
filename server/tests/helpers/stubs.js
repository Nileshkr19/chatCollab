export const createStubRegistry = () => {
  const stubs = [];

  return {
    stub(target, key, value) {
      const original = Object.getOwnPropertyDescriptor(target, key);
      stubs.push({ target, key, original });
      Object.defineProperty(target, key, {
        value,
        configurable: true,
        writable: true,
        enumerable: true,
      });
      return value;
    },

    restoreAll() {
      while (stubs.length > 0) {
        const { target, key, original } = stubs.pop();
        if (original) {
          Object.defineProperty(target, key, original);
        } else {
          delete target[key];
        }
      }
    },
  };
};

export const createMemoryStorageStub = (provider, registry) => {
  const files = new Map();
  const failures = new Map();

  const maybeFail = (method) => {
    const err = failures.get(method);
    if (err) {
      failures.delete(method);
      throw err;
    }
  };

  registry.stub(provider, "upload", async (key, buffer, mimeType) => {
    maybeFail("upload");
    files.set(key, {
      key,
      buffer: Buffer.isBuffer(buffer) ? Buffer.from(buffer) : buffer,
      mimeType,
    });
    return { path: key };
  });

  registry.stub(
    provider,
    "getPublicUrl",
    (key) => `https://storage.test.local/${key}`,
  );

  registry.stub(provider, "delete", async (key) => {
    maybeFail("delete");
    files.delete(key);
  });

  registry.stub(provider, "deleteMany", async (keys = []) => {
    maybeFail("deleteMany");
    for (const key of keys) {
      files.delete(key);
    }
  });

  return {
    files,
    failNext(method, error = new Error(`Simulated ${method} failure`)) {
      failures.set(method, error);
    },
    clear() {
      files.clear();
      failures.clear();
    },
  };
};
