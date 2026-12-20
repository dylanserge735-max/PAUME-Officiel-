const crypto = require("crypto");

const COOKIE_NAME = "paume_admin_session";
const MAX_AGE_SECONDS = 60 * 60 * 8;

function secret() {
  return process.env.ADMIN_SESSION_SECRET || "";
}

function verifyToken(token) {
  const key = secret();
  if (!key || !token) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = crypto.createHmac("sha256", key).update(payload).digest("base64url");
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
  try {
    const user = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!user.exp || user.exp < Math.floor(Date.now() / 1000)) return null;
    return user;
  } catch {
    return null;
  }
}

function cookieValue(req) {
  const cookie = req.headers.cookie || "";
  const part = cookie.split(";").map((value) => value.trim()).find((value) => value.startsWith(COOKIE_NAME + "="));
  return part ? decodeURIComponent(part.slice(COOKIE_NAME.length + 1)) : "";
}

module.exports = async function handler(req, res) {
  if (req.method === "POST") {
    const key = secret();
    if (!key) return res.status(503).json({ success: false, error: "Session admin non configurée" });
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ success: false, error: "Identifiant et mot de passe requis" });
    try {
      const { neon } = require("@neondatabase/serverless");
      const sql = neon(process.env.DATABASE_URL);
      const rows = await sql`SELECT id, username, password_hash, role, full_name, role_id FROM admin_users WHERE username = ${String(username).trim()} LIMIT 1`;
      const user = rows[0];
      if (!user || typeof user.password_hash !== "string") return res.status(401).json({ success: false, error: "Identifiants incorrects" });
      const [salt, stored] = user.password_hash.split(":");
      if (!salt || !/^[a-f0-9]{128}$/i.test(stored || "")) return res.status(401).json({ success: false, error: "Identifiants incorrects" });
      const actual = crypto.scryptSync(String(password), salt, 64);
      const expected = Buffer.from(stored, "hex");
      if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return res.status(401).json({ success: false, error: "Identifiants incorrects" });
      const session = { id: user.id, username: user.username, role: user.role, full_name: user.full_name, exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS };
      const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
      const signature = crypto.createHmac("sha256", key).update(payload).digest("base64url");
      const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
      res.setHeader("Set-Cookie", COOKIE_NAME + "=" + encodeURIComponent(payload + "." + signature) + "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" + MAX_AGE_SECONDS + secure);
      return res.status(200).json({ success: true, user: { id: session.id, username: session.username, role: session.role, full_name: session.full_name } });
    } catch (error) {
      console.error("Erreur de connexion admin :", error);
      return res.status(500).json({ success: false, error: "Erreur interne du serveur" });
    }
  }

  if (req.method === "GET") {
    const user = verifyToken(cookieValue(req));
    if (!user) return res.status(401).json({ success: false, error: "Session expirée ou absente" });
    return res.status(200).json({ success: true, user: { id: user.id, username: user.username, role: user.role, full_name: user.full_name } });
  }

  if (req.method === "DELETE") {
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    res.setHeader("Set-Cookie", COOKIE_NAME + "=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0" + secure);
    return res.status(200).json({ success: true });
  }

  res.setHeader("Allow", "GET, POST, DELETE");
  return res.status(405).json({ success: false, error: "Méthode non autorisée" });
};

module.exports.verifyToken = verifyToken;
module.exports.cookieValue = cookieValue;
