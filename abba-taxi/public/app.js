(() => {
  "use strict";

  // ---------- settings ----------
  const CFG = { app: "אבא-טקסי", dad: "אבא", kid: "נעה" };
  const ACTIVE_MS = 12 * 60 * 60 * 1000; // a request older than this is no longer "open"
  const LOC_FRESH_MS = 3 * 60 * 1000;

  // ---------- helpers ----------
  const $ = (s) => document.querySelector(s);
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const uid = () => Shared.b64u(crypto.getRandomValues(new Uint8Array(8)));
  const now = () => Date.now();
  const hhmm = (t) => new Date(t).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
  const dayLabel = (t) => {
    const d = new Date(t), today = new Date();
    if (d.toDateString() === today.toDateString()) return "היום";
    const y = new Date(today); y.setDate(today.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return "אתמול";
    return d.toLocaleDateString("he-IL", { day: "numeric", month: "numeric" });
  };
  const ago = (t) => {
    const m = Math.round((now() - t) / 60000);
    if (m < 1) return "עכשיו";
    if (m < 60) return `לפני ${m} דק'`;
    return `ב-${hhmm(t)}`;
  };
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2600);
  }

  const ICON = {
    heart: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    gear: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    back: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
    gps: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
    pin: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/></svg>',
    search: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
    edit: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    trash: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    map: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
    car: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14v-5l-2-5H7l-2 5z"/><circle cx="8" cy="17" r="1.6"/><circle cx="16" cy="17" r="1.6"/></svg>',
    check: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3"><path d="m5 12 5 5 9-10"/></svg>',
    bell: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/></svg>',
    send: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4 3 11l7 2 2 7z"/></svg>',
  };

  // ---------- state ----------
  const S = {
    secret: null, role: null, room: null, key: null,
    mine: null, theirs: null,
    view: "home",
    placesTarget: "to",
    form: { from: null, to: null, when: "now", time: "", note: "", q: "", msg: "", declineText: "", placeName: "", saveIt: true, paste: "" },
    results: null, searching: false, candidate: null, editingPlace: null,
    sharing: false, watchId: null, lastLocSent: 0,
    installEvt: null, pushState: "off", synced: false, online: true,
  };
  const other = () => (S.role === "dad" ? "kid" : "dad");
  const kidDoc = () => (S.role === "kid" ? S.mine : S.theirs) || { rides: [], places: [], msgs: [] };
  const dadDoc = () => (S.role === "dad" ? S.mine : S.theirs) || { replies: {}, msgs: [] };
  const emptyDoc = (role) =>
    role === "kid" ? { v: 1, updatedAt: 0, places: [], rides: [], msgs: [] } : { v: 1, updatedAt: 0, replies: {}, msgs: [], loc: null };

  function activeRide() {
    const ride = (kidDoc().rides || [])[0];
    if (!ride || ride.closedAt || now() - ride.at > ACTIVE_MS) return null;
    const reply = (dadDoc().replies || {})[ride.id] || null;
    if (reply && reply.status === "done") return null;
    return { ride, reply };
  }

  // ---------- identity ----------
  function parseCode(text) {
    text = (text || "").trim();
    if (!text) return null;
    const hashPart = text.includes("#") ? text.slice(text.indexOf("#") + 1) : null;
    if (hashPart) {
      const h = new URLSearchParams(hashPart);
      if (h.get("k") && h.get("r")) return { secret: h.get("k"), role: h.get("r") };
    }
    const m = text.match(/^(dad|kid)\.([A-Za-z0-9_-]{20,})$/);
    if (m) return { role: m[1], secret: m[2] };
    return null;
  }
  async function setIdentity(secret, role) {
    if (!/^[A-Za-z0-9_-]{20,}$/.test(secret) || !["dad", "kid"].includes(role)) throw new Error("bad code");
    const { room, key } = await Shared.deriveKeys(secret);
    Object.assign(S, { secret, role, room, key });
    localStorage.setItem("secret", secret);
    localStorage.setItem("role", role);
    await Shared.kvSet("secret", secret);
    const cached = localStorage.getItem("doc_" + role);
    S.mine = cached ? JSON.parse(cached) : emptyDoc(role);
    S.theirs = JSON.parse(localStorage.getItem("doc_" + (role === "dad" ? "kid" : "dad")) || "null");
  }
  const linkFor = (role) => `${location.origin}/#k=${S.secret}&r=${role}`;
  const codeFor = (role) => `${role}.${S.secret}`;

  // ---------- server ----------
  async function api(path, body) {
    const res = await fetch(`/api/${S.room}${path}`, body === undefined ? {} : {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("api " + res.status);
    return res.json();
  }

  let saving = Promise.resolve();
  function save() {
    S.mine.updatedAt = now();
    localStorage.setItem("doc_" + S.role, JSON.stringify(S.mine));
    const snapshot = JSON.parse(JSON.stringify(S.mine));
    saving = saving
      .then(async () => api(`/${S.role}`, await Shared.seal(S.key, snapshot)))
      .then(() => { S.online = true; })
      .catch(() => { S.online = false; toast("אין חיבור כרגע, ננסה שוב"); setTimeout(() => save(), 5000); });
    return saving;
  }

  async function notify(title, body, tag, to) {
    try {
      const payload = await Shared.seal(S.key, { title, body, tag });
      await api(`/${S.role}/notify`, { payload, to });
    } catch (e) { /* the other side still sees it on next open */ }
  }

  let lastSeen = "";
  async function sync() {
    if (!S.room) return;
    try {
      const data = await api("");
      const mineSealed = data[S.role], theirsSealed = data[other()];
      const [m, t] = await Promise.all([
        mineSealed ? Shared.open(S.key, mineSealed).catch(() => null) : null,
        theirsSealed ? Shared.open(S.key, theirsSealed).catch(() => null) : null,
      ]);
      if (m && m.updatedAt > (S.mine.updatedAt || 0)) {
        S.mine = m;
        localStorage.setItem("doc_" + S.role, JSON.stringify(m));
      }
      if (t) {
        S.theirs = t;
        localStorage.setItem("doc_" + other(), JSON.stringify(t));
      }
      S.online = true;
      S.synced = true;
      const sig = JSON.stringify([S.mine, S.theirs]);
      if (sig !== lastSeen) {
        lastSeen = sig;
        render();
      }
    } catch (e) {
      S.online = false;
    }
  }
  let pollTimer;
  function schedulePoll() {
    clearTimeout(pollTimer);
    if (document.hidden) return;
    const ms = activeRide() ? 4000 : 15000;
    pollTimer = setTimeout(async () => { await sync(); schedulePoll(); }, ms);
  }

  // ---------- push notifications ----------
  async function pushStatus() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      return isIOS && !standalone() ? "needs-install" : "unsupported";
    }
    if (Notification.permission === "denied") return "denied";
    if (Notification.permission !== "granted") return "off";
    const reg = await navigator.serviceWorker.ready;
    return (await reg.pushManager.getSubscription()) ? "on" : "off";
  }
  function urlB64ToBytes(b64) { return Shared.unb64u(b64); }
  async function enablePush(silent) {
    try {
      const st = await pushStatus();
      if (st === "needs-install") { S.view = "install"; return render(); }
      if (st === "unsupported") return silent || toast("הדפדפן הזה לא תומך בהתראות");
      if (st === "denied") return silent || toast("ההתראות חסומות. אפשר להפעיל בהגדרות הטלפון");
      if (Notification.permission !== "granted") {
        if (silent) return;
        const p = await Notification.requestPermission();
        if (p !== "granted") return toast("לא אושרו התראות");
      }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        const { publicKey } = await fetch("/api/vapid").then((r) => r.json());
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(publicKey) });
      }
      await api(`/${S.role}/subscribe`, { subscription: sub.toJSON() });
      S.pushState = "on";
      if (!silent) toast("התראות הופעלו");
      render();
    } catch (e) {
      if (!silent) toast("לא הצלחתי להפעיל התראות");
    }
  }

  // ---------- location & places ----------
  function getPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("no geo"));
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, acc: Math.round(p.coords.accuracy) }),
        reject,
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 },
      );
    });
  }
  function shortAddress(a, fallback) {
    if (!a) return fallback;
    const street = [a.road, a.house_number].filter(Boolean).join(" ");
    const town = a.city || a.town || a.village || a.suburb || "";
    return [street, town].filter(Boolean).join(", ") || fallback;
  }
  async function reverse(lat, lon) {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&accept-language=he`);
      const d = await r.json();
      const label = d.name && d.address && !d.address.house_number ? `${d.name}, ${shortAddress(d.address, "")}` : shortAddress(d.address, "");
      return label.replace(/, $/, "") || "המיקום שסומן";
    } catch (e) {
      return "המיקום שסומן";
    }
  }
  async function search(q) {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=il&accept-language=he&q=${encodeURIComponent(q)}`,
    );
    const list = await r.json();
    return list.map((d) => {
      const parts = (d.display_name || "").split(",").map((s) => s.trim());
      const title = d.name || parts[0];
      return { label: title, sub: shortAddress(d.address, parts.slice(1, 3).join(", ")), lat: +d.lat, lon: +d.lon };
    });
  }
  const placeLabel = (p) => (p ? p.label : "");

  // Dad's live location: only while his app is open on screen (a web app can't track in the background).
  function startSharing() {
    if (!navigator.geolocation) return toast("אין גישה למיקום");
    S.sharing = true;
    S.watchId = navigator.geolocation.watchPosition(
      (p) => {
        const loc = { lat: p.coords.latitude, lon: p.coords.longitude, acc: Math.round(p.coords.accuracy), at: now() };
        if (now() - S.lastLocSent > 12000) {
          S.lastLocSent = now();
          S.mine.loc = loc;
          save();
          updateMap();
        }
      },
      () => { toast("לא הצלחתי לקבל מיקום"); stopSharing(); render(); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 },
    );
    render();
  }
  function stopSharing() {
    if (S.watchId != null) navigator.geolocation.clearWatch(S.watchId);
    S.watchId = null;
    S.sharing = false;
    if (S.mine && S.mine.loc) { S.mine.loc = null; save(); }
  }

  // ---------- map ----------
  let map, layer, lastFitKey = "", mapClick = null;
  const pinIcon = (color, svg) =>
    L.divIcon({ className: "", html: `<div class="pin" style="background:${color};color:#fff">${svg}</div>`, iconSize: [40, 40], iconAnchor: [20, 20] });
  function ensureMap() {
    if (map) return;
    map = L.map("map", { zoomControl: false }).setView([32.08, 34.78], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    layer = L.layerGroup().addTo(map);
    map.on("click", (e) => mapClick && mapClick(e.latlng));
  }
  function showMap(points, { label = "", tall = false, onClick = null } = {}) {
    const wrap = $("#map-wrap");
    wrap.hidden = false;
    wrap.classList.toggle("tall", tall);
    $("#map-label").textContent = label;
    ensureMap();
    mapClick = onClick;
    map.invalidateSize();
    layer.clearLayers();
    const coords = [];
    for (const p of points) {
      if (p.lat == null) continue;
      coords.push([p.lat, p.lon]);
      L.marker([p.lat, p.lon], { icon: pinIcon(p.color, p.svg) }).addTo(layer);
    }
    const key = coords.map((c) => c.map((x) => x.toFixed(3)).join(",")).join("|");
    if (key && key !== lastFitKey) {
      lastFitKey = key;
      if (coords.length === 1) map.setView(coords[0], 16);
      else map.fitBounds(coords, { padding: [50, 50], maxZoom: 16 });
    }
  }
  function hideMap() {
    $("#map-wrap").hidden = true;
    mapClick = null;
  }
  function updateMap() {
    const a = activeRide();
    if (S.view === "pick") {
      const c = S.candidate;
      return showMap(c && c.lat != null ? [{ lat: c.lat, lon: c.lon, color: "var(--accent)", svg: ICON.pin }] : [], {
        label: "הקישי על המפה כדי לסמן",
        tall: true,
        onClick: async (ll) => {
          S.candidate = { label: "מחפש כתובת…", lat: ll.lat, lon: ll.lng };
          render();
          S.candidate.label = await reverse(ll.lat, ll.lng);
          render();
        },
      });
    }
    if (S.view === "home" && a) {
      const pts = [];
      const from = a.ride.from;
      if (from && from.lat != null) pts.push({ lat: from.lat, lon: from.lon, color: "#4A2338", svg: ICON.pin });
      const loc = dadDoc().loc;
      const fresh = loc && now() - loc.at < LOC_FRESH_MS;
      if (fresh) pts.push({ lat: loc.lat, lon: loc.lon, color: "var(--accent)", svg: ICON.car });
      if (!pts.length) return hideMap();
      const label = fresh ? (S.role === "kid" ? "אבא על המפה, עודכן " + ago(loc.at) : "המיקום שלך משותף") : "נקודת האיסוף";
      return showMap(pts, { label });
    }
    hideMap();
  }

  // ---------- actions ----------
  function setPlace(target, place) {
    S.form[target] = place ? { label: place.label, lat: place.lat ?? null, lon: place.lon ?? null } : null;
  }
  const whenText = (ride) => (ride.when ? `ב-${ride.when}` : "עכשיו");

  const A = {
    async create() {
      await setIdentity(Shared.newSecret(), "dad");
      S.view = "pair";
      render();
      sync();
    },
    async join() {
      const id = parseCode(S.form.paste);
      if (!id) return toast("הקוד לא תקין. נסו להדביק את כל הקישור");
      await setIdentity(id.secret, id.role);
      S.form.paste = "";
      S.view = "home";
      render();
      await sync();
      if (!S.mine.updatedAt) save();
      schedulePoll();
      enablePush(true);
    },
    async pasteClip() {
      try {
        S.form.paste = await navigator.clipboard.readText();
        render();
      } catch (e) {
        toast("לא הצלחתי להדביק. הדביקו ידנית בשדה");
      }
    },
    async copy(el) {
      const text = el.dataset.text;
      try {
        await navigator.clipboard.writeText(text);
        toast("הועתק");
      } catch (e) {
        prompt("העתיקו את הטקסט:", text);
      }
    },
    async share(el) {
      const text = el.dataset.text;
      if (navigator.share) {
        try { await navigator.share({ title: CFG.app, text }); } catch (e) { /* cancelled */ }
      } else A.copy(el);
    },
    go(el) {
      S.view = el.dataset.view;
      if (el.dataset.target) S.placesTarget = el.dataset.target;
      if (S.view === "places") { S.results = null; S.candidate = null; S.form.q = ""; S.editingPlace = null; }
      window.scrollTo(0, 0);
      render();
    },
    push() { enablePush(false); },
    testPush() { notify(CFG.app, "ככה תיראה התראה", "test", "self"); toast("נשלחה התראת בדיקה"); },
    install() {
      if (S.installEvt) { S.installEvt.prompt(); S.installEvt = null; }
      else { S.view = "install"; render(); }
    },
    reset() {
      if (!confirm("לנתק את הטלפון הזה מהחיבור המשפחתי?")) return;
      stopSharing();
      localStorage.clear();
      Shared.kvSet("secret", undefined);
      location.replace("/");
    },

    // kid: places
    async myLocation(el) {
      const target = el.dataset.target || "from";
      el.disabled = true;
      toast("מאתרת מיקום…");
      try {
        const p = await getPosition();
        const label = await reverse(p.lat, p.lon);
        setPlace(target, { label, lat: p.lat, lon: p.lon });
        if (S.view === "places") { S.view = "home"; }
        toast(p.acc > 100 ? `המיקום נמצא (דיוק של כ-${p.acc} מ')` : "המיקום נמצא");
      } catch (e) {
        toast("לא הצלחתי לאתר מיקום. בדקי שהמיקום מופעל");
      }
      render();
    },
    pickSaved(el) {
      const p = kidDoc().places.find((x) => x.id === el.dataset.id);
      if (!p) return;
      setPlace(el.dataset.target || S.placesTarget, p);
      if (S.view === "places") S.view = "home";
      render();
    },
    async search() {
      const q = S.form.q.trim();
      if (q.length < 2) return toast("כתבי לפחות שתי אותיות");
      S.searching = true;
      render();
      try {
        S.results = await search(q);
      } catch (e) {
        S.results = [];
        toast("החיפוש לא הצליח");
      }
      S.searching = false;
      render();
    },
    chooseResult(el) {
      const r = S.results[+el.dataset.i];
      S.candidate = { label: r.label + (r.sub ? `, ${r.sub}` : ""), lat: r.lat, lon: r.lon };
      S.form.placeName = "";
      render();
    },
    useText() {
      const q = S.form.q.trim();
      if (!q) return;
      S.candidate = { label: q, lat: null, lon: null };
      S.form.placeName = "";
      render();
    },
    pickOnMap() { S.view = "pick"; S.candidate = null; render(); },
    backToPlaces() { S.view = "places"; render(); },
    clearCandidate() { S.candidate = null; S.view = "places"; render(); },
    confirmPlace() {
      const c = S.candidate;
      if (!c) return;
      if (S.form.saveIt) {
        const name = S.form.placeName.trim() || c.label.split(",")[0];
        S.mine.places.push({ id: uid(), label: name, address: c.label, lat: c.lat, lon: c.lon });
        save();
        setPlace(S.placesTarget, { label: name, lat: c.lat, lon: c.lon });
      } else setPlace(S.placesTarget, c);
      S.candidate = null;
      S.view = "home";
      render();
    },
    editPlace(el) {
      S.editingPlace = el.dataset.id;
      const p = S.mine.places.find((x) => x.id === el.dataset.id);
      S.form.placeName = p ? p.label : "";
      render();
    },
    renamePlace() {
      const p = S.mine.places.find((x) => x.id === S.editingPlace);
      if (p && S.form.placeName.trim()) { p.label = S.form.placeName.trim(); save(); }
      S.editingPlace = null;
      render();
    },
    deletePlace(el) {
      const p = S.mine.places.find((x) => x.id === el.dataset.id);
      if (!p || !confirm(`למחוק את "${p.label}" מהרשימה?`)) return;
      S.mine.places = S.mine.places.filter((x) => x.id !== p.id);
      save();
      render();
    },
    clearPlace(el) { setPlace(el.dataset.target, null); render(); },
    when(el) { S.form.when = el.dataset.v; render(); },

    // kid: request
    async request() {
      const f = S.form;
      if (!f.from) return toast("מאיפה לאסוף אותך?");
      if (!f.to) return toast("לאן נוסעים?");
      if (f.when === "time" && !f.time) return toast("באיזו שעה?");
      const ride = { id: uid(), from: f.from, to: f.to, when: f.when === "time" ? f.time : null, note: f.note.trim(), at: now() };
      S.mine.rides = [ride, ...(S.mine.rides || [])].slice(0, 30);
      if (ride.note) S.mine.msgs = [...S.mine.msgs, { id: uid(), rideId: ride.id, text: ride.note, at: now() }].slice(-100);
      Object.assign(S.form, { note: "", when: "now", time: "", from: null, to: null });
      render();
      await save();
      notify(`${CFG.kid} מבקשת הסעה`, `מ: ${ride.from.label}\nל: ${ride.to.label}\n${whenText(ride)}`, "ride");
      schedulePoll();
    },
    async cancelRide() {
      const a = activeRide();
      if (!a || !confirm("לבטל את הבקשה?")) return;
      a.ride.closedAt = now();
      a.ride.cancelled = true;
      render();
      await save();
      notify(`${CFG.kid} ביטלה את הבקשה`, `מ: ${a.ride.from.label}`, "ride");
    },
    async closeRide() {
      const a = activeRide();
      if (!a) return;
      a.ride.closedAt = now();
      render();
      await save();
    },

    // dad: replies
    async reply(el) {
      const a = activeRide();
      if (!a) return;
      const status = el.dataset.status;
      const mins = el.dataset.mins ? +el.dataset.mins : null;
      const prev = a.reply || {};
      const r = { status, at: now(), etaAt: prev.etaAt || null, text: prev.text || "" };
      if (mins != null) r.etaAt = now() + mins * 60000;
      if (status === "coming" && el.dataset.at === "asked" && a.ride.when) {
        const [h, m] = a.ride.when.split(":").map(Number);
        const d = new Date(); d.setHours(h, m, 0, 0);
        r.etaAt = d.getTime();
      }
      if (status === "declined") {
        r.text = S.form.declineText.trim();
        S.form.declineText = "";
      }
      S.mine.replies = { ...(S.mine.replies || {}), [a.ride.id]: r };
      if (status === "done" || status === "declined") stopSharing();
      render();
      await save();
      const eta = r.etaAt ? `יגיע ב-${hhmm(r.etaAt)}` : "";
      const n = {
        coming: [mins == null && !r.etaAt ? `${CFG.dad} יוצא עכשיו` : `${CFG.dad} בדרך`, eta || "בדרך אלייך"],
        declined: [`${CFG.dad} לא יכול הפעם`, r.text || "פתחי את האפליקציה לפרטים"],
        arrived: [`${CFG.dad} הגיע!`, "צאי החוצה"],
      }[status];
      if (n) notify(n[0], n[1], "reply");
      if (status === "coming" && !S.sharing && navigator.geolocation && !localStorage.getItem("noAutoShare")) startSharing();
    },
    toggleShare() {
      if (S.sharing) { localStorage.setItem("noAutoShare", "1"); stopSharing(); render(); }
      else { localStorage.removeItem("noAutoShare"); startSharing(); }
    },

    // both: messages
    async send(el) {
      const text = (el && el.dataset.text) || S.form.msg.trim();
      const a = activeRide();
      if (!text || !a) return;
      S.mine.msgs = [...(S.mine.msgs || []), { id: uid(), rideId: a.ride.id, text, at: now() }].slice(-100);
      if (!el || !el.dataset.text) S.form.msg = "";
      render();
      await save();
      notify(S.role === "kid" ? `הודעה מ${CFG.kid}` : `הודעה מ${CFG.dad}`, text, "msg");
    },
  };

  // ---------- views ----------
  const hero = (title, sub, extra = "") => `
    <header class="hero">
      <div class="top">
        <div class="brand">${CFG.app}</div>
        <div class="row">${extra}
          <button class="iconbtn" data-act="go" data-view="settings" aria-label="הגדרות">${ICON.gear}</button>
        </div>
      </div>
      <h1>${title}</h1>${sub ? `<p>${sub}</p>` : ""}
    </header>`;
  const topbar = (title, backView = "home") => `
    <div class="topbar">
      <button class="iconbtn" data-act="go" data-view="${backView}" aria-label="חזרה">${ICON.back}</button>
      <h1>${title}</h1>
    </div>`;

  function pushBanner() {
    if (S.pushState === "on") return "";
    if (S.pushState === "needs-install")
      return `<div class="banner">${ICON.bell}<div class="grow">כדי לקבל התראות צריך להוסיף את האפליקציה למסך הבית</div><button class="btn primary small" data-act="go" data-view="install">איך?</button></div>`;
    if (S.pushState === "unsupported" || S.pushState === "denied")
      return `<div class="banner">${ICON.bell}<div class="grow">ההתראות לא פעילות בטלפון הזה${S.pushState === "denied" ? " (נחסמו בהגדרות)" : ""}</div></div>`;
    return `<div class="banner">${ICON.bell}<div class="grow">להפעיל התראות כדי לדעת מיד כש${S.role === "kid" ? "אבא עונה" : `${CFG.kid} מבקשת`}</div><button class="btn primary small" data-act="push">הפעלה</button></div>`;
  }

  function vWelcome() {
    return `
      ${`<header class="hero"><div class="top"><div class="brand">${CFG.app}</div></div><h1>הסעות של ${CFG.dad} ו${CFG.kid}</h1><p>חיבור פרטי ומוצפן בין שני טלפונים</p></header>`}
      <div class="stack">
        <section class="card">
          <h2>${CFG.dad}? מתחילים כאן</h2>
          <p class="muted small" style="margin:0">ניצור חיבור משפחתי חדש, ואז תשלח ל${CFG.kid} את הקישור שלה.</p>
          <button class="btn primary big" data-act="create">יצירת חיבור משפחתי</button>
        </section>
        <section class="card">
          <h2>קיבלתי קישור או קוד</h2>
          <label class="label" for="paste">הדביקו כאן את הקישור או הקוד</label>
          <div class="field"><input id="paste" data-bind="paste" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.form.paste)}"></div>
          <div class="grid2">
            <button class="btn ghost" data-act="pasteClip">הדבקה</button>
            <button class="btn primary" data-act="join">חיבור</button>
          </div>
        </section>
      </div>`;
  }

  function vPair() {
    const link = linkFor("kid");
    const msg = `היי ${CFG.kid}, זה הקישור לאפליקציית ההסעות שלנו. פתחי אותו בספארי:\n${link}`;
    return `
      ${topbar(`הקישור של ${CFG.kid}`)}
      <div class="stack">
        <section class="card">
          <h2>שלח ל${CFG.kid} את הקישור שלה</h2>
          <p class="small" style="margin:0">הקישור הוא המפתח לחיבור שלכם. שלח אותו רק ל${CFG.kid}, בוואטסאפ או בהודעה.</p>
          <div class="code">${esc(link)}</div>
          <a class="btn primary" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">שליחה בוואטסאפ</a>
          <div class="grid2">
            <button class="btn ghost" data-act="share" data-text="${esc(msg)}">שיתוף אחר</button>
            <button class="btn ghost" data-act="copy" data-text="${esc(link)}">העתקה</button>
          </div>
        </section>
        <section class="card">
          <h2>אצלך בטלפון</h2>
          ${pushBanner()}
          ${S.installEvt ? `<button class="btn ghost" data-act="install">התקנה כאפליקציה במסך הבית</button>` : ""}
          <p class="small muted" style="margin:0">באנדרואיד: בתפריט של כרום (שלוש הנקודות) ← "הוספה למסך הבית" או "התקנת אפליקציה".</p>
        </section>
        <button class="btn primary big" data-act="go" data-view="home">סיימתי</button>
      </div>`;
  }

  function vInstall() {
    const code = codeFor(S.role || "kid");
    return `
      ${topbar("הוספה למסך הבית")}
      <div class="stack">
        <section class="card">
          <h2>${isIOS ? "באייפון, שלושה צעדים קצרים" : "התקנה במסך הבית"}</h2>
          ${isIOS ? `
          <ol class="steps">
            <li><b>העתיקי את הקוד</b> בכפתור כאן למטה.</li>
            <li>בספארי לחצי על <b>כפתור השיתוף</b> (ריבוע עם חץ למעלה) ← <b>"הוספה למסך הבית"</b> ← <b>"הוספה"</b>.</li>
            <li>פתחי את <b>${CFG.app}</b> מהמסך הבית. אם היא מבקשת קוד, לחצי <b>"הדבקה"</b> ואז <b>"חיבור"</b>. אחר כך לחצי <b>"הפעלה"</b> כדי לקבל התראות.</li>
          </ol>
          <button class="btn primary" data-act="copy" data-text="${esc(code)}">העתקת הקוד</button>
          <p class="small muted" style="margin:0">צריך iOS 16.4 ומעלה. בהגדרות ← פרטיות ← שירותי מיקום ← ספארי, כדאי שיהיה "מיקום מדויק" מופעל.</p>`
          : `<p style="margin:0">בתפריט של כרום (שלוש הנקודות) ← "הוספה למסך הבית" או "התקנת אפליקציה".</p>
          ${S.installEvt ? `<button class="btn primary" data-act="install">התקנה עכשיו</button>` : ""}`}
        </section>
      </div>`;
  }

  function placeRow(target) {
    const p = S.form[target];
    const title = target === "from" ? "מאיפה" : "לאן";
    const places = kidDoc().places || [];
    return `
      <section class="card">
        <div class="row between"><span class="label">${title}</span>
          ${target === "to" ? `<a href="#" class="small" data-act="go" data-view="places" data-target="to" style="font-weight:600">עריכת המקומות שלי</a>` : ""}
        </div>
        ${p ? `<div class="row"><div class="grow place-value">${esc(p.label)}</div>
                 <button class="iconbtn" style="background:var(--bg)" data-act="go" data-view="places" data-target="${target}" aria-label="שינוי ${title}">${ICON.edit}</button></div>` : ""}
        <div class="chips">
          ${target === "from" ? `<button class="chip" data-act="myLocation" data-target="from">${ICON.gps.replace("<svg", '<svg width="16" height="16"')}המיקום שלי</button>` : ""}
          ${places.map((pl) => `<button class="chip${p && p.label === pl.label ? " on" : ""}" data-act="pickSaved" data-id="${pl.id}" data-target="${target}">${esc(pl.label)}</button>`).join("")}
          <button class="chip add" data-act="go" data-view="places" data-target="${target}">+ מקום אחר</button>
        </div>
      </section>`;
  }

  function vKidHome() {
    const f = S.form;
    const install = isIOS && !standalone()
      ? `<div class="banner">${ICON.heart}<div class="grow">כדאי להוסיף את האפליקציה למסך הבית</div><button class="btn primary small" data-act="go" data-view="install">איך?</button></div>` : "";
    return `
      ${hero(`היי ${CFG.kid}, לאן נוסעים?`, `${CFG.dad} יקבל הודעה מיד`)}
      <div class="stack">
        ${install}
        ${pushBanner()}
        ${placeRow("from")}
        ${placeRow("to")}
        <section class="card">
          <span class="label">מתי</span>
          <div class="seg">
            <button class="${f.when === "now" ? "on" : ""}" data-act="when" data-v="now">עכשיו</button>
            <button class="${f.when === "time" ? "on" : ""}" data-act="when" data-v="time">בשעה…</button>
          </div>
          ${f.when === "time" ? `<label class="sr" for="time">שעה</label><div class="field"><input id="time" type="time" data-bind="time" value="${esc(f.time)}"></div>` : ""}
        </section>
        <section class="card">
          <label class="label" for="note">הודעה ל${CFG.dad} (לא חובה)</label>
          <div class="field"><input id="note" data-bind="note" placeholder="למשל: אני ליד השער הראשי" value="${esc(f.note)}"></div>
        </section>
        <button class="btn primary big" data-act="request">תאסוף אותי</button>
        ${historyList()}
      </div>`;
  }

  function statusOf(ride) {
    const r = (dadDoc().replies || {})[ride.id];
    if (ride.cancelled) return "בוטלה";
    if (!r) return ride.closedAt || now() - ride.at > ACTIVE_MS ? "לא נענתה" : "ממתינה";
    return { coming: "בדרך", declined: "לא התאפשר", arrived: "אבא הגיע", done: "הסתיימה" }[r.status] || "";
  }
  function historyList() {
    const rides = (kidDoc().rides || []).filter((r) => !activeRide() || r.id !== activeRide().ride.id).slice(0, 5);
    if (!rides.length) return "";
    return `
      <h2 class="label" style="margin:10px 4px 0">נסיעות אחרונות</h2>
      <div class="list">${rides.map((r) => `
        <div class="item"><div class="grow"><div class="t">${esc(r.from.label)} ← ${esc(r.to.label)}</div>
        <div class="s">${dayLabel(r.at)} ${hhmm(r.at)} · ${statusOf(r)}</div></div></div>`).join("")}
      </div>`;
  }

  function vPlaces() {
    const target = S.placesTarget;
    const c = S.candidate;
    const places = kidDoc().places || [];
    if (c) {
      return `
        ${topbar(target === "from" ? "מאיפה בדיוק?" : "לאן בדיוק?", "places")}
        <div class="stack">
          <section class="card">
            <span class="label">המקום שנבחר</span>
            <div class="place-value">${esc(c.label)}</div>
            ${c.lat == null ? `<p class="small muted" style="margin:0">בלי מיקום על המפה. ${CFG.dad} יראה רק את הטקסט.</p>` : ""}
          </section>
          <section class="card">
            <label class="toggle"><input type="checkbox" data-bind="saveIt" ${S.form.saveIt ? "checked" : ""}> <span style="font-weight:600">לשמור ברשימת המקומות שלי</span></label>
            ${S.form.saveIt ? `<label class="label" for="pname">איך לקרוא למקום?</label>
            <div class="field"><input id="pname" data-bind="placeName" placeholder="למשל: אצל סבתא" value="${esc(S.form.placeName)}"></div>` : ""}
          </section>
          <button class="btn primary big" data-act="confirmPlace">בחירת המקום</button>
          <button class="btn ghost" data-act="clearCandidate">חזרה לחיפוש</button>
        </div>`;
    }
    return `
      ${topbar(target === "from" ? "מאיפה לאסוף?" : "לאן בדיוק?")}
      <div class="stack">
        <form class="field" data-submit="search" style="border:2px solid var(--accent)">
          ${ICON.search.replace("<svg", '<svg width="18" height="18"')}
          <label class="sr" for="q">חיפוש מקום או כתובת</label>
          <input id="q" data-bind="q" enterkeyhint="search" placeholder="כתובת, מקום או שם של עסק" value="${esc(S.form.q)}">
          <button class="btn primary small" style="min-height:38px" type="submit">חיפוש</button>
        </form>
        ${S.searching ? `<p class="muted">מחפשת…</p>` : ""}
        <div class="list">
          ${(S.results || []).map((r, i) => `
            <button class="item" data-act="chooseResult" data-i="${i}">${ICON.pin.replace("<svg", '<svg width="18" height="18" style="color:var(--accent);flex-shrink:0"')}
              <span class="grow"><span class="t" style="display:block">${esc(r.label)}</span><span class="s">${esc(r.sub)}</span></span></button>`).join("")}
          ${S.results && !S.results.length ? `<div class="item muted">לא נמצאו תוצאות</div>` : ""}
          ${S.form.q.trim() ? `<button class="item" data-act="useText">${ICON.edit.replace("<svg", '<svg width="18" height="18" style="flex-shrink:0"')}<span class="grow">להשתמש בטקסט "${esc(S.form.q.trim())}" כמו שהוא</span></button>` : ""}
          ${target === "from" ? `<button class="item" data-act="myLocation" data-target="from">${ICON.gps.replace("<svg", '<svg width="18" height="18" style="flex-shrink:0"')}<span class="grow t">המיקום שלי עכשיו</span></button>` : ""}
          <button class="item" data-act="pickOnMap">${ICON.map.replace("<svg", '<svg width="18" height="18" style="flex-shrink:0"')}<span class="grow t">לסמן בעצמי על המפה</span></button>
        </div>
        <h2 class="label" style="margin:6px 4px 0">המקומות שלי</h2>
        <div class="list">
          ${places.length ? "" : `<div class="item muted small">עוד אין מקומות שמורים. חפשי מקום ושמרי אותו.</div>`}
          ${places.map((p) => S.editingPlace === p.id ? `
            <form class="item" data-submit="renamePlace">
              <label class="sr" for="rn">שם חדש</label>
              <div class="field grow"><input id="rn" data-bind="placeName" value="${esc(S.form.placeName)}"></div>
              <button class="btn primary small" type="submit">שמירה</button>
            </form>` : `
            <div class="row" style="padding:4px 8px 4px 0">
              <button class="item grow" data-act="pickSaved" data-id="${p.id}" style="padding-left:0"><span class="grow"><span class="t" style="display:block">${esc(p.label)}</span>${p.address && p.address !== p.label ? `<span class="s">${esc(p.address)}</span>` : ""}</span></button>
              <button class="iconbtn" style="background:transparent" data-act="editPlace" data-id="${p.id}" aria-label="שינוי שם ל${esc(p.label)}">${ICON.edit}</button>
              <button class="iconbtn" style="background:transparent" data-act="deletePlace" data-id="${p.id}" aria-label="מחיקת ${esc(p.label)}">${ICON.trash}</button>
            </div>`).join("")}
        </div>
      </div>`;
  }

  function vPick() {
    const c = S.candidate;
    return `
      <div class="sheet">
        <div class="stack" style="margin-top:0">
          <div class="row"><button class="iconbtn" style="background:var(--bg)" data-act="clearCandidate" aria-label="חזרה">${ICON.back}</button>
          <div class="grow"><div class="label">המקום שסימנת</div><div class="place-value">${c ? esc(c.label) : "הקישי על המפה"}</div></div></div>
          <button class="btn primary big" data-act="backToPlaces" ${c && c.lat != null && c.label !== "מחפש כתובת…" ? "" : "disabled"}>המשך</button>
        </div>
      </div>`;
  }

  function chat(a) {
    const mine = (S.mine.msgs || []).filter((m) => m.rideId === a.ride.id).map((m) => ({ ...m, me: true }));
    const theirs = ((S.theirs && S.theirs.msgs) || []).filter((m) => m.rideId === a.ride.id).map((m) => ({ ...m, me: false }));
    const all = [...mine, ...theirs].sort((x, y) => x.at - y.at);
    const quick = S.role === "kid" ? ["אני מוכנה", "אני יוצאת עכשיו", "תודה!"] : ["אני למטה", "עוד 5 דקות", "יש פקק, מאחר קצת"];
    return `
      <section class="card">
        <span class="label">הודעות</span>
        ${all.length ? `<div class="chat" id="chat">${all.map((m) => `<div class="bubble ${m.me ? "me" : "them"}">${esc(m.text)}<time>${hhmm(m.at)}</time></div>`).join("")}</div>` : ""}
        <div class="chips">${quick.map((q) => `<button class="chip" data-act="send" data-text="${esc(q)}">${esc(q)}</button>`).join("")}</div>
        <form class="field" data-submit="send">
          <label class="sr" for="msg">הודעה</label>
          <input id="msg" data-bind="msg" placeholder="כתבו הודעה…" value="${esc(S.form.msg)}">
          <button class="iconbtn" style="background:transparent" type="submit" aria-label="שליחה">${ICON.send}</button>
        </form>
      </section>`;
  }

  function timeline(a) {
    const st = a.reply ? a.reply.status : null;
    const steps = [
      ["הבקשה נשלחה", true],
      [st === "declined" ? `${CFG.dad} לא יכול הפעם` : `${CFG.dad} אישר`, !!st],
      ["בדרך", st === "arrived"],
      [`${CFG.dad} הגיע`, st === "arrived"],
    ];
    const cur = steps.findIndex((s) => !s[1]);
    return `<ol class="timeline">${steps
      .map(([t, done], i) => `<li><div class="dot ${done ? "done" : i === cur ? "now" : ""}">${done ? ICON.check : ""}</div><div style="${i === cur ? "font-weight:700" : done ? "" : "color:var(--muted)"}">${t}</div></li>`)
      .join("")}</ol>`;
  }

  function etaText(reply) {
    if (!reply || !reply.etaAt) return null;
    const m = Math.ceil((reply.etaAt - now()) / 60000);
    return m > 0 ? `עוד ${m} דקות` : null;
  }

  function vKidRide(a) {
    const r = a.reply;
    let big, sub = "", pill = "";
    if (!r) { big = `מחכים ש${CFG.dad} יענה…`; sub = `נשלח ${ago(a.ride.at)}`; }
    else if (r.status === "coming") {
      big = etaText(r) || (r.etaAt ? `${CFG.dad} אמור להגיע עכשיו` : `${CFG.dad} יצא לדרך`);
      sub = `${CFG.dad} בדרך אלייך`;
      if (r.etaAt) pill = `יגיע ב-${hhmm(r.etaAt)}`;
    } else if (r.status === "arrived") { big = `${CFG.dad} הגיע!`; sub = "צאי החוצה"; }
    else if (r.status === "declined") { big = `${CFG.dad} לא יכול הפעם`; sub = r.text ? `"${esc(r.text)}"` : ""; }
    const hasMap = !$("#map-wrap").hidden || (a.ride.from && a.ride.from.lat != null);
    return `
      <div class="${hasMap ? "sheet" : ""}" style="${hasMap ? "" : "margin-top:20px"}">
        <div class="stack" style="margin-top:0">
          <div class="row between" style="align-items:flex-end">
            <div><div class="muted small">${sub}</div><h1 class="big-status">${big}</h1></div>
            ${pill ? `<div class="pill">${pill}</div>` : ""}
          </div>
          <div class="small muted">${esc(a.ride.from.label)} ← ${esc(a.ride.to.label)} · ${whenText(a.ride)}</div>
          ${timeline(a)}
          ${pushBanner()}
        </div>
      </div>
      <div class="stack">
        ${chat(a)}
        ${r && (r.status === "arrived" || r.status === "declined")
          ? `<button class="btn primary big" data-act="closeRide">${r.status === "arrived" ? "סגירת הנסיעה" : "בקשה חדשה"}</button>`
          : `<button class="btn ghost" data-act="cancelRide">ביטול הבקשה</button>`}
      </div>`;
  }

  function navLinks(p) {
    const has = p && p.lat != null;
    const waze = has ? `https://waze.com/ul?ll=${p.lat},${p.lon}&navigate=yes` : `https://waze.com/ul?q=${encodeURIComponent(p.label)}&navigate=yes`;
    const gm = has ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.label)}`;
    return `<div class="grid2"><a class="btn ghost" href="${waze}" target="_blank" rel="noopener">${ICON.map}Waze</a><a class="btn ghost" href="${gm}" target="_blank" rel="noopener">${ICON.map}Google Maps</a></div>`;
  }

  function vDadRide(a) {
    const r = a.reply;
    const st = r ? r.status : null;
    const hasMap = !$("#map-wrap").hidden;
    let buttons;
    if (!st || st === "declined") {
      buttons = `
        <div class="grid2">
          <button class="btn primary big span2" data-act="reply" data-status="coming">יוצא עכשיו</button>
          ${a.ride.when ? `<button class="btn span2" data-act="reply" data-status="coming" data-at="asked">אגיע ב-${esc(a.ride.when)} כמו שביקשה</button>` : ""}
          <button class="btn" data-act="reply" data-status="coming" data-mins="10">עוד 10 דק'</button>
          <button class="btn" data-act="reply" data-status="coming" data-mins="20">עוד 20 דק'</button>
        </div>
        <form class="card" style="padding:0;gap:8px" data-submit="decline">
          <label class="label" for="dec">לא יכול? אפשר לכתוב למה (לא חובה)</label>
          <div class="field"><input id="dec" data-bind="declineText" placeholder="למשל: אני בעבודה עד 6" value="${esc(S.form.declineText)}"></div>
          <button class="btn ghost" type="submit">לא יכול הפעם</button>
        </form>`;
    } else if (st === "coming") {
      buttons = `
        <button class="btn primary big" data-act="reply" data-status="arrived">הגעתי</button>
        <div class="row small muted">עדכון זמן הגעה:</div>
        <div class="chips">
          <button class="chip" data-act="reply" data-status="coming" data-mins="5">עוד 5</button>
          <button class="chip" data-act="reply" data-status="coming" data-mins="10">עוד 10</button>
          <button class="chip" data-act="reply" data-status="coming" data-mins="20">עוד 20</button>
          <button class="chip" data-act="reply" data-status="coming" data-mins="30">עוד 30</button>
        </div>
        <label class="toggle"><input type="checkbox" data-act="toggleShare" ${S.sharing ? "checked" : ""}> <span><b>לשתף את המיקום שלי עם ${CFG.kid}</b><br><span class="small muted">עובד כל עוד האפליקציה פתוחה על המסך</span></span></label>`;
    } else if (st === "arrived") {
      buttons = `<button class="btn primary big" data-act="reply" data-status="done">סיום הנסיעה</button>`;
    }
    const statusLine = !st ? "בקשה חדשה" : st === "coming" ? (etaText(r) ? `בדרך · ${etaText(r)}` : "בדרך") : st === "arrived" ? "הודעת שהגעת" : "ענית שלא תוכל";
    return `
      <div class="${hasMap ? "sheet" : ""}" style="${hasMap ? "" : "margin-top:20px"}">
        <div class="stack" style="margin-top:0">
          <div class="row between"><h1 class="big-status" style="font-size:26px">${statusLine}</h1><div class="pill">${ago(a.ride.at)}</div></div>
          <div class="card" style="padding:0">
            <div><div class="label">מאיפה</div><div class="place-value">${esc(a.ride.from.label)}</div></div>
            <div><div class="label">לאן</div><div class="place-value">${esc(a.ride.to.label)}</div></div>
            <div>מתי: <b>${whenText(a.ride)}</b></div>
          </div>
          ${navLinks(a.ride.from)}
          ${buttons}
        </div>
      </div>
      <div class="stack">${chat(a)}${pushBanner()}</div>`;
  }

  function vDadHome() {
    return `
      ${hero(`שלום ${CFG.dad}`, `אין בקשות פתוחות כרגע. כש${CFG.kid} תבקש הסעה, היא תופיע כאן.`)}
      <div class="stack">
        ${pushBanner()}
        ${S.theirs ? "" : `<div class="banner">${ICON.heart}<div class="grow">${CFG.kid} עוד לא התחברה</div><button class="btn primary small" data-act="go" data-view="pair">לשלוח קישור</button></div>`}
        ${historyList()}
      </div>`;
  }

  function vSettings() {
    return `
      ${topbar("הגדרות")}
      <div class="stack">
        <section class="card">
          <h2>התראות</h2>
          ${S.pushState === "on" ? `<p style="margin:0">ההתראות פעילות בטלפון הזה.</p><button class="btn ghost" data-act="testPush">שליחת התראת בדיקה</button>` : pushBanner()}
        </section>
        ${S.role === "dad" ? `
        <section class="card">
          <h2>הקישור של ${CFG.kid}</h2>
          <button class="btn ghost" data-act="go" data-view="pair">שליחה מחדש ל${CFG.kid}</button>
        </section>` : ""}
        <section class="card">
          <h2>הוספה למסך הבית</h2>
          <button class="btn ghost" data-act="go" data-view="install">הוראות</button>
        </section>
        <section class="card">
          <h2>פרטיות</h2>
          <p class="small" style="margin:0">כל ההודעות, המיקומים והבקשות מוצפנים בטלפון לפני שהם נשלחים, ורק הטלפונים שלכם יכולים לקרוא אותם. השרת שומר רק מידע מוצפן.</p>
          <p class="small muted" style="margin:0">חיפוש כתובות והמפה עוברים דרך OpenStreetMap (בלי לדעת מי אתם).</p>
          <span class="label">הקוד של הטלפון הזה (לגיבוי)</span>
          <button class="btn ghost" data-act="copy" data-text="${esc(codeFor(S.role))}">העתקת הקוד</button>
        </section>
        <button class="btn ghost" data-act="reset" style="color:#A3263F">ניתוק הטלפון הזה</button>
      </div>`;
  }

  // ---------- render ----------
  function render() {
    const app = $("#app");
    const focus = document.activeElement && document.activeElement.id;
    const sel = focus && document.activeElement.selectionStart;
    let html;
    if (!S.room) { hideMap(); html = vWelcome(); }
    else {
      const a = activeRide();
      if (S.view === "pick") { updateMap(); html = vPick(); }
      else {
        if (S.view !== "home") hideMap(); else updateMap();
        if (S.view === "pair") html = vPair();
        else if (S.view === "install") html = vInstall();
        else if (S.view === "settings") html = vSettings();
        else if (S.view === "places") html = vPlaces();
        else if (a) html = S.role === "kid" ? vKidRide(a) : vDadRide(a);
        else html = S.role === "kid" ? vKidHome() : vDadHome();
      }
    }
    app.innerHTML = html;
    if (focus) {
      const el = document.getElementById(focus);
      if (el) { el.focus(); try { if (sel != null) el.setSelectionRange(sel, sel); } catch (e) { /* not text */ } }
    }
    const c = $("#chat");
    if (c) c.scrollTop = c.scrollHeight;
    schedulePoll();
  }

  // ---------- events ----------
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el || !A[el.dataset.act]) return;
    if (el.tagName === "A" && el.getAttribute("href") === "#") e.preventDefault();
    if (el.type === "checkbox") { A[el.dataset.act](el); return; }
    e.preventDefault();
    A[el.dataset.act](el);
  });
  document.addEventListener("input", (e) => {
    const k = e.target.dataset && e.target.dataset.bind;
    if (!k) return;
    S.form[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    if (e.target.type === "checkbox") render();
  });
  document.addEventListener("submit", (e) => {
    const k = e.target.dataset.submit;
    if (!k) return;
    e.preventDefault();
    if (k === "decline") return A.reply({ dataset: { status: "declined" } });
    A[k]();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { sync(); schedulePoll(); }
  });
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); S.installEvt = e; });
  setInterval(() => { if (!document.hidden && activeRide()) render(); }, 30000);

  // ---------- start ----------
  async function start() {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    try {
      const fromLink = parseCode(location.hash ? location.href : "");
      if (fromLink) {
        await setIdentity(fromLink.secret, fromLink.role);
        history.replaceState(null, "", location.pathname);
        if (fromLink.role === "kid" && isIOS && !standalone()) S.view = "install";
      } else {
        const secret = localStorage.getItem("secret") || (await Shared.kvGet("secret"));
        const role = localStorage.getItem("role");
        if (secret && role) await setIdentity(secret, role);
      }
    } catch (e) {
      toast("הקישור לא תקין");
    }
    if (S.room) S.pushState = await pushStatus();
    render();
    if (S.room) {
      await sync();
      if (!S.mine.updatedAt) save(); // let the other phone see that this one is connected
      if (S.pushState === "on") enablePush(true); // refresh the subscription on the server
    }
  }
  start();
})();
