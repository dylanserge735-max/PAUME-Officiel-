const { neon } = require("@neondatabase/serverless");
const sql = neon(process.env.DATABASE_URL);
const CATEGORIES = new Set(["actualite", "projet", "media"]);

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ success: false, error: "Méthode non autorisée" });
  }
  const category = String(req.query?.category || "");
  if (!CATEGORIES.has(category)) return res.status(400).json({ success: false, error: "Catégorie invalide." });
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  try {
    const items = await sql`SELECT id, category, title, summary, body, image_url, created_at FROM admin_content WHERE category = ${category} AND status = 'publie' ORDER BY updated_at DESC LIMIT 100`;
    return res.status(200).json({ success: true, items });
  } catch (error) {
    console.error("Erreur de lecture du contenu public :", error);
    return res.status(500).json({ success: false, error: "Contenu temporairement indisponible." });
  }
};
