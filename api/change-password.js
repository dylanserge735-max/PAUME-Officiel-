const crypto = require("crypto");
const { neon } = require("@neondatabase/serverless");
const { verifyToken, cookieValue } = require("./session");

const sql = neon(process.env.DATABASE_URL);
function hash(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, error: "Méthode non autorisée" });
  }
  const user = verifyToken(cookieValue(req));
  if (!user) return res.status(401).json({ success: false, error: "Session expirée ou absente" });
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    return res.status(400).json({ success: false, error: "Renseigne les deux mots de passe." });
  }
  if (newPassword.length < 12) {
    return res.status(400).json({ success: false, error: "Le nouveau mot de passe doit contenir au moins 12 caractères." });
  }

  try {
    const rows = await sql`SELECT password_hash FROM admin_users WHERE id = ${user.id} LIMIT 1`;
    if (!rows.length) return res.status(401).json({ success: false, error: "Compte introuvable." });
    const parts = String(rows[0].password_hash || "").split(":");
    if (parts.length !== 2 || !/^[a-f0-9]{128}$/i.test(parts[1])) {
      return res.status(500).json({ success: false, error: "Format du mot de passe enregistré invalide." });
    }
    const actual = Buffer.from(hash(currentPassword, parts[0]), "hex");
    const expected = Buffer.from(parts[1], "hex");
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
      return res.status(401).json({ success: false, error: "Mot de passe actuel incorrect." });
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = salt + ":" + hash(newPassword, salt);
    await sql`UPDATE admin_users SET password_hash = ${passwordHash} WHERE id = ${user.id}`;
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Erreur de changement du mot de passe admin :", error);
    return res.status(500).json({ success: false, error: "Impossible de changer le mot de passe." });
  }
};
