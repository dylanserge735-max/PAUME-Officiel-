(() => {
  const labels = { actualite: "Actualité", projet: "Projet", media: "PAUME en image" };

  function imageUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    try {
      if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
      const url = new URL(raw, window.location.origin);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function renderCard(item, category) {
    const article = document.createElement("article");
    article.className = "card";
    const src = imageUrl(item.image_url);
    if (src) {
      const image = document.createElement("img");
      image.src = src;
      image.alt = item.title || labels[category];
      image.loading = "lazy";
      article.append(image);
    }
    const body = document.createElement("div");
    body.className = "card-body";
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = labels[category];
    const title = document.createElement("h3");
    title.textContent = item.title || "";
    body.append(badge, title);
    if (item.summary) {
      const summary = document.createElement("p");
      summary.textContent = item.summary;
      body.append(summary);
    }
    if (item.body) {
      const details = document.createElement("p");
      details.className = "public-content-body";
      details.textContent = item.body;
      body.append(details);
    }
    article.append(body);
    return article;
  }

  function renderMedia(item) {
    const figure = document.createElement("figure");
    figure.className = "gallery-item";
    const src = imageUrl(item.image_url);
    if (src) {
      const image = document.createElement("img");
      image.src = src;
      image.alt = item.title || "Image PAUME";
      image.loading = "lazy";
      figure.append(image);
    }
    const caption = document.createElement("figcaption");
    caption.textContent = item.title || item.summary || "PAUME en image";
    figure.append(caption);
    return figure;
  }

  async function load(container) {
    const category = container.dataset.publicContent;
    try {
      const response = await fetch("/api/public-content?category=" + encodeURIComponent(category));
      if (!response.ok) throw new Error("Échec");
      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      if (container.dataset.appendPublished !== "true") container.replaceChildren();
      items.forEach((item) => container.append(category === "media" ? renderMedia(item) : renderCard(item, category)));
      if (!items.length && container.dataset.appendPublished !== "true") {
        const empty = document.createElement("p");
        empty.className = "public-content-empty";
        empty.textContent = "Les prochaines publications de PAUME seront bientôt disponibles.";
        container.append(empty);
      }
    } catch {
      if (container.dataset.appendPublished !== "true") {
        const message = document.createElement("p");
        message.className = "public-content-empty";
        message.textContent = "Les publications sont momentanément indisponibles.";
        container.replaceChildren(message);
      }
    }
  }

  document.querySelectorAll("[data-public-content]").forEach(load);
})();
