// API for the family ride app.
// The server never sees readable content: every document and every push
// payload is encrypted in the browser with a key that lives only in the
// family link (the part after "#", which browsers never send to servers).
// The server only stores opaque blobs and forwards opaque push payloads.
import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import webpush from "web-push";

const ROLES = ["dad", "kid"] as const;
type Role = (typeof ROLES)[number];
const MAX_DOC_BYTES = 200_000;
const MAX_PUSH_BYTES = 3_000;

const store = () => getStore({ name: "rides", consistency: "strong" });

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const isRoom = (s: string | undefined): s is string => !!s && /^[a-f0-9]{64}$/.test(s);
const isRole = (s: string | undefined): s is Role => ROLES.includes(s as Role);
const other = (r: Role): Role => (r === "dad" ? "kid" : "dad");
const isSealed = (v: any) =>
  v && typeof v.iv === "string" && typeof v.ct === "string" && v.iv.length < 40;

function vapid() {
  const publicKey = Netlify.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Netlify.env.get("VAPID_PRIVATE_KEY");
  const subject = Netlify.env.get("VAPID_SUBJECT");
  if (!publicKey || !privateKey || !subject) return null;
  return { publicKey, privateKey, subject };
}

export default async (req: Request, context: Context) => {
  const { room, role, action } = context.params as Record<string, string | undefined>;

  if (room === "vapid" && req.method === "GET") {
    const v = vapid();
    return v ? json({ publicKey: v.publicKey }) : json({ error: "push not configured" }, 503);
  }

  if (!isRoom(room)) return json({ error: "bad room" }, 400);
  const blobs = store();

  // Read both people's documents in one go.
  if (req.method === "GET" && !role) {
    const [dad, kid] = await Promise.all([
      blobs.get(`${room}/doc/dad`, { type: "json" }),
      blobs.get(`${room}/doc/kid`, { type: "json" }),
    ]);
    return json({ dad, kid });
  }

  if (!isRole(role) || req.method !== "POST") return json({ error: "not found" }, 404);

  const text = await req.text();
  if (text.length > MAX_DOC_BYTES) return json({ error: "too large" }, 413);
  let body: any;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "bad json" }, 400);
  }

  // Each person writes only their own document, so the two never overwrite each other.
  if (!action) {
    if (!isSealed(body)) return json({ error: "bad doc" }, 400);
    await blobs.setJSON(`${room}/doc/${role}`, { iv: body.iv, ct: body.ct, at: Date.now() });
    return json({ ok: true });
  }

  if (action === "subscribe") {
    const sub = body?.subscription;
    if (!sub || typeof sub.endpoint !== "string" || !sub.keys?.p256dh || !sub.keys?.auth) {
      return json({ error: "bad subscription" }, 400);
    }
    const key = `${room}/push/${role}`;
    const list: any[] = ((await blobs.get(key, { type: "json" })) as any[]) ?? [];
    const next = [sub, ...list.filter((s) => s.endpoint !== sub.endpoint)].slice(0, 5);
    await blobs.setJSON(key, next);
    return json({ ok: true });
  }

  if (action === "notify") {
    const v = vapid();
    if (!v) return json({ error: "push not configured" }, 503);
    const payload = body?.payload;
    if (!isSealed(payload)) return json({ error: "bad payload" }, 400);
    const msg = JSON.stringify({ iv: payload.iv, ct: payload.ct });
    if (msg.length > MAX_PUSH_BYTES) return json({ error: "too large" }, 413);

    const target: Role = body?.to === "self" ? role : other(role);
    const key = `${room}/push/${target}`;
    const list: any[] = ((await blobs.get(key, { type: "json" })) as any[]) ?? [];
    const alive: any[] = [];
    let sent = 0;
    await Promise.all(
      list.map(async (sub) => {
        try {
          await webpush.sendNotification(sub, msg, {
            vapidDetails: v,
            TTL: 60 * 60,
            urgency: "high",
          });
          alive.push(sub);
          sent++;
        } catch (err: any) {
          // 404/410: the phone dropped this subscription, forget it.
          if (err?.statusCode !== 404 && err?.statusCode !== 410) alive.push(sub);
          console.log("push failed", err?.statusCode, err?.body);
        }
      }),
    );
    if (alive.length !== list.length) await blobs.setJSON(key, alive);
    return json({ ok: true, sent });
  }

  return json({ error: "not found" }, 404);
};

export const config: Config = {
  path: ["/api/:room", "/api/:room/:role", "/api/:room/:role/:action"],
};
