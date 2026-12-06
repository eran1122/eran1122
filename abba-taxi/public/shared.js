// Shared by the page and the service worker (classic script, no modules).
// End-to-end encryption: the family secret comes from the link fragment and
// never leaves the phone. From it we derive a room id (sent to the server, a
// one-way hash) and an AES-GCM key (never sent anywhere).
(function (g) {
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function b64u(bytes) {
    let s = "";
    for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unb64u(str) {
    const s = atob(str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  }
  function hex(buf) {
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function newSecret() {
    return b64u(crypto.getRandomValues(new Uint8Array(18)));
  }

  async function deriveKeys(secret) {
    const raw = unb64u(secret);
    const room = hex(await crypto.subtle.digest("SHA-256", enc.encode("abba-taxi/room/" + secret)));
    const base = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey(
      { name: "HKDF", hash: "SHA-256", salt: enc.encode("abba-taxi/v1"), info: enc.encode("enc") },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    return { room, key };
  }

  async function seal(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj)));
    return { iv: b64u(iv), ct: b64u(ct) };
  }

  async function open(key, sealed) {
    if (!sealed || !sealed.iv || !sealed.ct) return null;
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64u(sealed.iv) }, key, unb64u(sealed.ct));
    return JSON.parse(dec.decode(pt));
  }

  // Tiny IndexedDB key/value store (the service worker can't read localStorage).
  function db() {
    return new Promise((resolve, reject) => {
      const r = indexedDB.open("abba-taxi", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function kvGet(k) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const r = d.transaction("kv").objectStore("kv").get(k);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function kvSet(k, v) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction("kv", "readwrite");
      if (v === undefined) t.objectStore("kv").delete(k);
      else t.objectStore("kv").put(v, k);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
  }

  g.Shared = { b64u, unb64u, newSecret, deriveKeys, seal, open, kvGet, kvSet };
})(self);
