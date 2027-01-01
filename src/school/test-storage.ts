/** Сховище в памʼяті для тестів: як localStorage, разом з переліком ключів. */
export function memoryStorage(mem = new Map<string, string>()) {
  return {
    get length() { return mem.size; },
    key: (i: number) => [...mem.keys()][i] ?? null,
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
  };
}
