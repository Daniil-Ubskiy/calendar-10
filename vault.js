// Содержимое лежит зашифрованным, ключ есть только в ссылке после #.
const unhex = (h) => Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16));

export function readLink(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const k = p.get('k') ?? '';
  return { key: /^[0-9a-f]{64}$/i.test(k) ? k : null, opened: p.has('p') ? Number(p.get('p')) : null };
}

export class Vault {
  static async open(hexKey) {
    const v = new Vault();
    v.key = await crypto.subtle.importKey('raw', unhex(hexKey), 'AES-GCM', false, ['decrypt']);
    v.urls = new Map();
    return v;
  }
  async bytes(path, opts) {
    const r = await fetch(path, opts);
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    const b = new Uint8Array(await r.arrayBuffer());
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12));
  }
  async quest() {
    return JSON.parse(new TextDecoder().decode(await this.bytes('quest.bin', { cache: 'no-store' })));
  }
  // Один файл расшифровывается один раз. После сбоя можно повторить.
  url(asset) {
    if (!this.urls.has(asset.file)) {
      const p = this.bytes(asset.file).then((b) => URL.createObjectURL(new Blob([b], { type: asset.mime })));
      p.catch(() => this.urls.delete(asset.file));
      this.urls.set(asset.file, p);
    }
    return this.urls.get(asset.file);
  }
}
