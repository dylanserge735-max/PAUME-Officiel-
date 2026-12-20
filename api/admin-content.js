const { neon } = require("@neondatabase/serverless");
const { verifyToken, cookieValue } = require("./session");

const sql = neon(process.env.DATABASE_URL);
const CATEGORIES = new Set(["actualite", "projet", "media"]);
const STATUSES = new Set(["brouillon", "publie"]);
const MAX_TEXT = 20000;

module.exports = async function handler(req, res) {
  const user = verifyToken(cookieValue(req));
  if (!user) return res.status(401).json({ success: false, error: "Connecte-toi pour continuer." });

  try {
    if (req.method === "GET") {
      const rows = await sql`SELECT id, category, title, slug, summary, body, image_url, status, created_at, updated_at FROM admin_content ORDER BY updated_at DESC LIMIT 200`;
      return res.status(200).json({ success: true, items: rows });
    }

    if (req.method === "POST" || req.method === "PUT") {
      const { id, category, title, slug, summary = "", body = "", image_url = "", status = "brouillon" } = req.body || {};
      if (req.method === "PUT" && !id) return res.status(400).json({ success: false, error: "Identifiant manquant." });
      if (!CATEGORIES.has(category) || !STATUSES.has(status) || !String(title || "").trim()) return res.status(400).json({ success: false, error: "Renseigne un titre, une catégorie et un statut valides." });
      if ([title, slug, summary, body, image_url].some((value) => String(value || "").length > MAX_TEXT)) return res.status(413).json({ success: false, error: "Le contenu dépasse la taille autorisée." });
      const cleanSlug = String(slug || title).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 140);
      let rows;
      if (req.method === "POST") {
        rows = await sql`INSERT INTO admin_content (category, title, slug, summary, body, image_url, status, updated_at) VALUES (${category}, ${String(title).trim()}, ${cleanSlug}, ${String(summary)}, ${String(body)}, ${String(image_url)}, ${status}, NOW()) RETURNING id, category, title, slug, summary, body, image_url, status, created_at, updated_at`;
      } else {
        rows = await sql`UPDATE admin_content SET category=${category}, title=${String(title).trim()}, slug=${cleanSlug}, summary=${String(summary)}, body=${String(body)}, image_url=${String(image_url)}, status=${status}, updated_at=NOW() WHERE id=${id} RETURNING id, category, title, slug, summary, body, image_url, status, created_at, updated_at`;
      }
      if (!rows.length) return res.status(404).json({ success: false, error: "Élément introuvable." });
      return res.status(req.method === "POST" ? 201 : 200).json({ success: true, item: rows[0] });
    }

    if (req.method === "DELETE") {
      const id = req.query?.id;
      if (!id) return res.status(400).json({ success: false, error: "Identifiant manquant." });
      const rows = await sql`DELETE FROM admin_content WHERE id=${id} RETURNING id`;
      if (!rows.length) return res.status(404).json({ success: false, error: "Élément introuvable." });
      return res.status(200).json({ success: true });
    }

    res.setHeader("Allow", "GET, POST, PUT, DELETE");
    return res.status(405).json({ success: false, error: "Méthode non autorisée" });
  } catch (error) {
    console.error("Erreur de gestion du contenu :", error);
    if (error.code === "42P01") return res.status(503).json({ success: false, error: "La table admin_content doit être créée avec database/admin-content.sql." });
    return res.status(500).json({ success: false, error: "Impossible d'enregistrer le contenu." });
  }
};
