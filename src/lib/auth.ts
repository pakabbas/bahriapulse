const AUTH_USERNAME = "admin";
const AUTH_PASSWORD = "BahriaTown@786";
const SESSION_SECRET = "bahriapulse-temp-session-lock";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const SESSION_COOKIE = "bp_session";

const encoder = new TextEncoder();

function toBase64Url(bytes: ArrayBuffer | Uint8Array) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = "";
  for (const b of arr) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function sha256(value: string) {
  return crypto.subtle.digest("SHA-256", encoder.encode(value));
}

async function hmacSign(message: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", key, encoder.encode(message));
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function credentialsMatch(username: string, password: string) {
  const [userA, userB, passA, passB] = await Promise.all([
    sha256(username),
    sha256(AUTH_USERNAME),
    sha256(password),
    sha256(AUTH_PASSWORD),
  ]);
  const userOk = timingSafeEqual(new Uint8Array(userA), new Uint8Array(userB));
  const passOk = timingSafeEqual(new Uint8Array(passA), new Uint8Array(passB));
  return userOk && passOk;
}

export async function createSessionToken() {
  const exp = String(Date.now() + SESSION_TTL_MS);
  const payload = `admin.${exp}`;
  const sig = toBase64Url(await hmacSign(payload));
  return `${payload}.${sig}`;
}

export async function verifySessionToken(token: string | undefined) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [user, exp, sig] = parts;
  if (user !== "admin") return false;
  const expiresAt = Number(exp);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  const expected = new Uint8Array(await hmacSign(`${user}.${exp}`));
  let actual: Uint8Array;
  try {
    actual = fromBase64Url(sig);
  } catch {
    return false;
  }
  return timingSafeEqual(expected, actual);
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}

export function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return "/";
  return value;
}
