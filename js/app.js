
(() => {
  "use strict";

  const $ = selector => document.querySelector(selector);

  const stages = [
    {
      id: "received",
      dateKey: "received",
      title: "Carta recibida",
      message: "Tu carta ha llegado y está esperando su momento especial.",
      icon: "📩",
      mascot: "correo_magico_assets/mascota/recibida.png",
      mascotAlt: "COCO sostiene una carta que acaba de recibir."
    },
    {
      id: "read",
      dateKey: "read",
      title: "Carta leída",
      message: "Tu carta ya fue leída. ¡Su mensaje ha llegado a su destino!",
      icon: "💌",
      mascot: "correo_magico_assets/mascota/leida.png",
      mascotAlt: "COCO está leyendo tu carta."
    },
    {
      id: "traveling",
      dateKey: "travel",
      title: "En camino",
      message: "Tu carta está recorriendo su camino hacia ti.",
      icon: "🎄",
      mascot: "correo_magico_assets/mascota/en-camino.png",
      mascotAlt: "COCO lleva tu carta rumbo a su destino."
    },
    {
      id: "delivered",
      dateKey: "delivered",
      title: "Carta entregada",
      message: "¡Tu carta ha llegado! Esperamos que disfrutes esta sorpresa.",
      icon: "🎁",
      mascot: "correo_magico_assets/mascota/entregada.png",
      mascotAlt: "COCO celebra que tu carta ha sido entregada."
    }
  ];

  function localDateTime() {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  function normalizeDateTime(value) {
    if (!value) return "";

    // Los registros antiguos solo tienen fecha.
    // Se consideran efectivos desde las 00:00 de ese día.
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return `${value}T00:00`;
    }

    return value;
  }

  function formatDateTime(value) {
    if (!value) return "Pendiente";

    const normalized = normalizeDateTime(value);
    const [datePart, timePart] = normalized.split("T");
    const [year, month, day] = datePart.split("-").map(Number);

    const date = new Date(year, month - 1, day);

    const formattedDate = date.toLocaleDateString("es-MX", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });

    // No inventar una hora para cartas registradas con el formato anterior.
    if (!String(value).includes("T")) {
      return formattedDate;
    }

    return `${formattedDate} · ${timePart}`;
  }

  function getCurrentStage(card) {
    const now = localDateTime();
    const schedule = card.schedule || {};

    if (
      schedule.delivered &&
      now >= normalizeDateTime(schedule.delivered)
    ) {
      return 3;
    }

    if (
      schedule.travel &&
      now >= normalizeDateTime(schedule.travel)
    ) {
      return 2;
    }

    if (
      schedule.read &&
      now >= normalizeDateTime(schedule.read)
    ) {
      return 1;
    }

    return 0;
  }

  function showMissing(message) {
    const card = $(".tracking-card");
    const panel = $("#not-found-panel");
    const empty = $("#empty-message");

    if (card) card.hidden = true;
    if (panel) panel.hidden = false;

    if (empty && message) {
      empty.textContent = message;
    }
  }

  function renderTimeline(card, currentIndex) {
    const timeline = $("#timeline");

    if (!timeline) return;

    timeline.innerHTML = stages.map((stage, index) => {
      const complete = index <= currentIndex;
      const current = index === currentIndex;

      const date = card.schedule?.[stage.dateKey];

      return `
        <li class="timeline-item ${complete ? "completed" : ""} ${current ? "current" : ""}">
          <div class="timeline-node">
            ${complete ? "✓" : ""}
          </div>

          <div class="timeline-label">
            <strong>${stage.title}</strong>
            <span>${formatDateTime(date)}</span>
            ${current ? "<small>Etapa actual</small>" : ""}
          </div>
        </li>
      `;
    }).join("");
  }

  function renderMascot(stage) {
    const image = $("#mascot-image");
    const container = $("#mascot-stage");

    if (!image || !container) return;

    image.onerror = () => {
      console.error("No se pudo cargar la imagen de COCO:", stage.mascot);
      container.hidden = true;
    };

    image.onload = () => {
      container.hidden = false;
    };

    image.alt = stage.mascotAlt;
    image.src = stage.mascot;
  }

  function renderCard(card) {
    const currentIndex = getCurrentStage(card);
    const stage = stages[currentIndex];

    const trackingCard = $(".tracking-card");
    const missingPanel = $("#not-found-panel");

    if (trackingCard) trackingCard.hidden = false;
    if (missingPanel) missingPanel.hidden = true;

    const childName = $("#child-name");
    const experienceName = $("#experience-name");
    const letterId = $("#letter-id");

    const statusIcon = $("#status-icon");
    const statusTitle = $("#status-title");
    const statusMessage = $("#status-message");
    const updatedDate = $("#updated-date");

    if (childName) {
      childName.textContent = card.displayName || "Amigo";
    }

    if (experienceName) {
      experienceName.textContent = card.reference || "Correo Mágico de Navidad";
    }

    if (letterId) {
      letterId.textContent = card.id || "";
    }

    if (statusIcon) {
      statusIcon.textContent = stage.icon;
    }

    if (statusTitle) {
      statusTitle.textContent = stage.title;
    }

    if (statusMessage) {
      statusMessage.textContent = stage.message;
    }

    if (updatedDate) {
      updatedDate.textContent = formatDateTime(
        card.schedule?.[stage.dateKey]
      );
    }

    renderMascot(stage);
    renderTimeline(card, currentIndex);

    const alert = $("#identifier-alert");

    if (alert) {
      alert.hidden = true;
    }
  }

  async function loadCard() {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    console.log("Correo Mágico: iniciando consulta de seguimiento.");

    if (!token || !/^[a-zA-Z0-9-]{20,80}$/.test(token)) {
      console.error("No se encontró un token válido en la URL.");
      showMissing("No encontramos el identificador de esta carta.");
      return;
    }

    if (!window.cmFirebase) {
      console.error("No existe window.cmFirebase. Revisa js/firebase.js.");
      showMissing("El sistema de seguimiento no está conectado correctamente.");
      return;
    }

    if (!window.cmFirebase.db) {
      console.error("Firebase Database no está disponible.");
      showMissing("No pudimos conectar con la base de datos. Intenta más tarde.");
      return;
    }

    try {
      console.log("Consultando la carta en Firebase...");

      const snapshot = await window.cmFirebase.db
        .ref("cartas/" + token)
        .once("value");

      console.log("Respuesta de Firebase recibida.");

      if (!snapshot.exists()) {
        console.error("Firebase respondió, pero la carta no existe en esa ruta.");
        showMissing("No encontramos una carta asociada a este código. Verifica que el QR corresponda a una carta registrada.");
        return;
      }

      const card = snapshot.val();

      console.log("Carta encontrada correctamente.");

      if (card.active === false) {
        showMissing("El seguimiento de esta carta ya no está disponible.");
        return;
      }

      renderCard(card);

      // Si la página permanece abierta, vuelve a comprobar la hora
      // para avanzar de etapa sin que el cliente tenga que recargar.
      const refreshInterval = window.setInterval(() => {
        renderCard(card);
      }, 15000);

      // Evita mantener el intervalo si el navegador descarga la página.
      window.addEventListener("pagehide", () => {
        window.clearInterval(refreshInterval);
      }, { once: true });

    } catch (error) {
      console.error("Error al consultar Firebase:", error);

      if (error.code === "PERMISSION_DENIED") {
        showMissing("Firebase recibió la consulta, pero no permitió acceder a esta carta. Hay que revisar las reglas de seguridad.");
        return;
      }

      showMissing("No pudimos consultar tu carta. Comprueba tu conexión e inténtalo nuevamente.");
    }
  }

  function createSnowfall() {
    const layer = $(".snow-layer");

    if (!layer) return;

    for (let i = 0; i < 24; i++) {
      const snowflake = document.createElement("span");

      snowflake.className = "snowflake";
      snowflake.textContent = "❄";
      snowflake.style.left = `${Math.random() * 100}%`;
      snowflake.style.animationDuration = `${7 + Math.random() * 10}s`;
      snowflake.style.animationDelay = `${Math.random() * 10}s`;
      snowflake.style.opacity = String(0.25 + Math.random() * 0.55);

      layer.appendChild(snowflake);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    createSnowfall();
    loadCard();
  });

})();
