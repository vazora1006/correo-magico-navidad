/*
 * Correo Mágico de Navidad — lógica del MVP.
 * Todo el contenido de demoLetter y demoStatuses es ficticio.
 * No se consulta ni actualiza una base de datos.
 */

const DEMO_LETTER = {
  id: "CMN-2026-001",
  childName: "Sofía",
  experience: "Una Navidad llena de magia",
  currentStatus: 0
};

// La fecha es configurable de forma independiente para cada estado.
const demoStatuses = [
  {
    title: "¡Tu carta ha sido recibida!",
    message: "¡Qué emoción! Tu carta llegó sana y salva. En el Polo Norte ya sabemos que tienes un mensaje especial para nosotros.",
    icon: "✉",
    label: "Carta recibida",
    updatedAt: "8 de diciembre de 2026"
  },
  {
    title: "¡Estamos preparando tu magia!",
    message: "Los ayudantes de Santa están organizando cada detalle con mucho cariño. ¡Tu carta está en buenas manos!",
    icon: "✧",
    label: "En preparación",
    updatedAt: "9 de diciembre de 2026"
  },
  {
    title: "¡Tu carta está de viaje!",
    message: "¡Buenas noticias! Tu carta ha comenzado su viaje desde el Polo Norte. ¡La magia de la Navidad está en camino!",
    icon: "❄",
    label: "Viajando",
    updatedAt: "10 de diciembre de 2026"
  },
  {
    title: "¡Tu carta ha sido entregada!",
    message: "¡Misión cumplida! Tu carta llegó a su destino. Esperamos que este momento llene tu día de alegría.",
    icon: "🎁",
    label: "Entregada",
    updatedAt: "11 de diciembre de 2026"
  },
  {
    title: "¡Tu carta ha sido leída!",
    message: "¡Qué momento tan especial! Tu mensaje ya fue leído y guardado con mucho cariño. Gracias por compartir tus deseos.",
    icon: "♥",
    label: "Carta leída",
    updatedAt: "12 de diciembre de 2026"
  }
];

// Formato aceptado: CMN-AÑO-3 a 6 dígitos.
// Ejemplo válido: CMN-2026-001
const LETTER_ID_PATTERN = /^CMN-\d{4}-\d{3,6}$/i;

const elements = {
  childName: document.querySelector("#child-name"),
  experienceName: document.querySelector("#experience-name"),
  letterId: document.querySelector("#letter-id"),
  statusIcon: document.querySelector("#status-icon"),
  statusTitle: document.querySelector("#status-title"),
  statusMessage: document.querySelector("#status-message"),
  updatedDate: document.querySelector("#updated-date"),
  timeline: document.querySelector("#timeline"),
  statusSelect: document.querySelector("#status-select"),
  identifierAlert: document.querySelector("#identifier-alert")
};

function getValidatedLetterId() {
  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get("carta");

  if (requestedId === null || requestedId.trim() === "") {
    return { value: DEMO_LETTER.id, valid: true, provided: false };
  }

  const normalizedId = requestedId.trim().toUpperCase();
  if (!LETTER_ID_PATTERN.test(normalizedId)) {
    return { value: "Identificador no válido", valid: false, provided: true };
  }

  return { value: normalizedId, valid: true, provided: true };
}

function renderLetterDetails() {
  const identifier = getValidatedLetterId();

  elements.childName.textContent = DEMO_LETTER.childName;
  elements.experienceName.textContent = DEMO_LETTER.experience;
  elements.letterId.textContent = identifier.value;

  if (!identifier.valid) {
    elements.identifierAlert.hidden = false;
    elements.identifierAlert.textContent =
      "El código incluido en la dirección no tiene un formato válido. Se muestran datos ficticios de demostración; todavía no se realiza una búsqueda de cartas.";
  } else if (identifier.provided) {
    elements.identifierAlert.hidden = false;
    elements.identifierAlert.textContent =
      "Código con formato válido. Esta versión solo demuestra la interfaz: el código no se ha consultado en una base de datos y los datos que ves son ficticios.";
  }
}

function renderTimeline(currentIndex) {
  elements.timeline.replaceChildren();

  demoStatuses.forEach((status, index) => {
    const item = document.createElement("li");
    item.className = "timeline-item";

    if (index < currentIndex) item.classList.add("completed");
    if (index === currentIndex) item.classList.add("current");

    const node = document.createElement("span");
    node.className = "timeline-node";
    node.setAttribute("aria-hidden", "true");
    node.textContent = index < currentIndex ? "✓" : status.icon;

    const label = document.createElement("span");
    label.className = "timeline-label";
    label.textContent = status.label;

    item.append(node, label);
    elements.timeline.append(item);
  });
}

function updateStatus(statusIndex) {
  if (!Number.isInteger(statusIndex) || statusIndex < 0 || statusIndex >= demoStatuses.length) {
    return;
  }

  const status = demoStatuses[statusIndex];

  elements.statusIcon.textContent = status.icon;
  elements.statusTitle.textContent = status.title;
  elements.statusMessage.textContent = status.message;
  elements.updatedDate.textContent = status.updatedAt;

  renderTimeline(statusIndex);
}

function createSnowfall() {
  const snowLayer = document.querySelector(".snow-layer");
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const fragment = document.createDocumentFragment();

  for (let index = 0; index < 36; index += 1) {
    const flake = document.createElement("span");
    flake.className = "snowflake";
    flake.textContent = Math.random() > 0.5 ? "•" : "✧";
    flake.style.left = `${Math.random() * 100}%`;
    flake.style.setProperty("--size", `${5 + Math.random() * 8}px`);
    flake.style.setProperty("--opacity", `${0.25 + Math.random() * 0.65}`);
    flake.style.setProperty("--duration", `${9 + Math.random() * 13}s`);
    flake.style.setProperty("--delay", `${Math.random() * -20}s`);
    flake.style.setProperty("--drift", `${-35 + Math.random() * 70}px`);
    fragment.append(flake);
  }

  snowLayer.append(fragment);
}

function initializeApp() {
  renderLetterDetails();
  createSnowfall();

  const initialStatus = DEMO_LETTER.currentStatus;
  elements.statusSelect.value = String(initialStatus);
  updateStatus(initialStatus);

  elements.statusSelect.addEventListener("change", (event) => {
    updateStatus(Number(event.target.value));
  });
}

document.addEventListener("DOMContentLoaded", initializeApp);
