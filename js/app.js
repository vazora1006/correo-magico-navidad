/* Correo Mágico de Navidad — seguimiento público (prototipo local). */
const STORAGE_KEY = "cmn_demo_cards_v3";
const stages = [
  { key: "received", label: "Recibida", title: "¡Tu carta ha sido recibida!", message: "¡Qué emoción! Tu carta llegó al correo mágico. Pronto comenzará una nueva aventura.", icon: "✉" },
  { key: "read", label: "Leída", title: "¡Santa ya leyó tu carta!", message: "Tu mensaje llegó a las manos correctas. ¡Gracias por compartir tus deseos!", icon: "♥" },
  { key: "traveling", label: "En camino", title: "¡Tu carta está de viaje!", message: "La magia ya está en movimiento. Tu carta continúa su recorrido especial.", icon: "❄" },
  { key: "delivered", label: "Entregada", title: "¡Tu carta ha sido entregada!", message: "¡Misión cumplida! Tu carta llegó a su destino. ¡Feliz Navidad!", icon: "🎁" }
];
const el = {
  name: document.querySelector("#child-name"), experience: document.querySelector("#experience-name"), id: document.querySelector("#letter-id"),
  icon: document.querySelector("#status-icon"), title: document.querySelector("#status-title"), message: document.querySelector("#status-message"),
  updated: document.querySelector("#updated-date"), timeline: document.querySelector("#timeline"), alert: document.querySelector("#identifier-alert"),
  pill: document.querySelector("#mode-pill"), empty: document.querySelector("#not-found-panel"), card: document.querySelector(".tracking-card")
};
function readCards() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; } }
function currentStage(card) {
  const now = new Date();
  const dates = card.schedule || {};
  let result = 0;
  ["received", "read", "traveling", "delivered"].forEach((key, index) => {
    const date = new Date(`${dates[key]}T00:00:00`);
    if (dates[key] && now >= date) result = index;
  });
  return result;
}
function formatDate(value) {
  if (!value) return "Pendiente";
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone: "America/Mexico_City" }).format(new Date(`${value}T12:00:00`));
}
function renderTimeline(index, card) {
  el.timeline.replaceChildren();
  stages.forEach((stage, i) => {
    const li = document.createElement("li"); li.className = "timeline-item";
    if (i < index) li.classList.add("completed");
    if (i === index) li.classList.add("current");
    const node = document.createElement("span"); node.className = "timeline-node"; node.setAttribute("aria-hidden", "true"); node.textContent = i < index ? "✓" : stage.icon;
    const wrap = document.createElement("span"); wrap.className = "timeline-label";
    const label = document.createElement("span"); label.textContent = stage.label;
    const date = document.createElement("small"); date.className = "timeline-date"; date.textContent = formatDate(card.schedule[stage.key]);
    wrap.append(label, date); li.append(node, wrap); el.timeline.append(li);
  });
}
function showMissing(message) {
  el.card.hidden = true; el.empty.hidden = false;
  document.querySelector("#empty-message").textContent = message;
}
function init() {
  const token = new URLSearchParams(location.search).get("token");
  if (!token || !/^[a-zA-Z0-9-]{20,80}$/.test(token)) {
    showMissing("Este enlace no contiene un código QR válido. Escanea el código que viene con tu carta.");
    createSnowfall(); return;
  }
  const card = readCards().find(item => item.token === token && item.active !== false);
  if (!card) {
    showMissing("No encontramos esta carta en los datos de prueba de este navegador. Cuando conectemos Firebase, podrás consultarla desde cualquier dispositivo.");
    createSnowfall(); return;
  }
  const index = currentStage(card); const stage = stages[index];
  el.name.textContent = card.displayName || "amigo";
  el.experience.textContent = card.reference || "Una Navidad llena de magia";
  el.id.textContent = card.id;
  el.icon.textContent = stage.icon; el.title.textContent = stage.title; el.message.textContent = stage.message;
  el.updated.textContent = formatDate(card.schedule[stage.key]);
  el.alert.textContent = "Prototipo de prueba: esta carta se consulta desde el almacenamiento local de este navegador.";
  el.pill.lastChild.textContent = " PROTOTIPO LOCAL";
  renderTimeline(index, card); el.empty.hidden = true; el.card.hidden = false;
  createSnowfall();
}
function createSnowfall() {
  const layer = document.querySelector(".snow-layer");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !layer) return;
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 30; i++) { const f = document.createElement("span"); f.className = "snowflake"; f.textContent = Math.random() > .5 ? "•" : "✧"; f.style.left = `${Math.random()*100}%`; f.style.setProperty("--size", `${5+Math.random()*8}px`); f.style.setProperty("--opacity", `${.25+Math.random()*.6}`); f.style.setProperty("--duration", `${9+Math.random()*13}s`); f.style.setProperty("--delay", `${Math.random()*-20}s`); f.style.setProperty("--drift", `${-35+Math.random()*70}px`); fragment.append(f); }
  layer.append(fragment);
}
document.addEventListener("DOMContentLoaded", init);
