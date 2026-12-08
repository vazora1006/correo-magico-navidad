
(() => {
  "use strict";

  const ADMIN_UID = "4gL25ZcoOTQXfjILwlgXWeJjCk12";
  const DATABASE_PATH = "cartas";

  let auth;
  let db;
  let cards = {};
  let currentQR = null;
  let databaseListener = null;
  let editingToken = null;
  let eventsBound = false;

  const $ = selector => document.querySelector(selector);

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function localDateTime(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  function addDaysAt(days, time) {
    const date = new Date();
    date.setDate(date.getDate() + days);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}T${time}`;
  }

  function normalizeDateTime(value) {
    if (!value) return "";

    // Las cartas antiguas solo tienen fecha.
    // Se conserva su comportamiento original desde las 00:00.
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return `${value}T00:00`;
    }

    return value;
  }

  function formatDateTime(value) {
    if (!value) return "Sin fecha";

    const normalized = normalizeDateTime(value);
    const match = normalized.match(
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
    );

    if (!match) return "Fecha no disponible";

    const [, year, month, day, hours, minutes] = match;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    const formattedDate = date.toLocaleDateString("es-MX", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });

    return `${formattedDate} · ${hours}:${minutes}`;
  }

  function generateToken() {
    if (crypto.randomUUID) {
      return crypto.randomUUID();
    }

    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);

    return Array.from(bytes)
      .map(byte => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  function currentStage(card) {
    const now = localDateTime();
    const schedule = card.schedule || {};

    if (
      schedule.delivered &&
      now >= normalizeDateTime(schedule.delivered)
    ) {
      return "delivered";
    }

    if (
      schedule.travel &&
      now >= normalizeDateTime(schedule.travel)
    ) {
      return "traveling";
    }

    if (
      schedule.read &&
      now >= normalizeDateTime(schedule.read)
    ) {
      return "read";
    }

    return "received";
  }

  const stages = {
    received: "Recibida",
    read: "Leída",
    traveling: "En camino",
    delivered: "Entregada"
  };

  function setFeedback(message, error = false) {
    const feedback = $("#form-feedback");

    if (!feedback) return;

    feedback.textContent = message;
    feedback.classList.toggle("error", error);
  }

  // --------------------------------------------------
  // FECHAS Y HORAS
  // --------------------------------------------------

  function initializeDates() {
    $("#read-date").value = addDaysAt(2, "10:00");
    $("#travel-date").value = addDaysAt(4, "14:00");
    $("#delivered-date").value = addDaysAt(7, "18:00");

    const minimum = localDateTime();

    $("#read-date").min = minimum;
    $("#travel-date").min = minimum;
    $("#delivered-date").min = minimum;
  }

  function validateDates(readDate, travelDate, deliveredDate) {
    if (!readDate || !travelDate || !deliveredDate) {
      setFeedback("Completa todas las fechas y horas.", true);
      return false;
    }

    if (
      !(readDate <= travelDate && travelDate <= deliveredDate)
    ) {
      setFeedback(
        "El orden debe ser: lectura, viaje y entrega. Revisa también las horas.",
        true
      );

      return false;
    }

    return true;
  }

  function getFormData() {
    return {
      reference: $("#reference").value.trim(),
      displayName: $("#display-name").value.trim(),
      readDate: $("#read-date").value,
      travelDate: $("#travel-date").value,
      deliveredDate: $("#delivered-date").value
    };
  }

  // --------------------------------------------------
  // ACCESO ADMINISTRATIVO
  // --------------------------------------------------

  function createLoginPanel() {
    const shell = $(".admin-shell");

    const panel = document.createElement("section");
    panel.id = "firebase-login";
    panel.className = "admin-panel";

    panel.innerHTML = `
      <div class="panel-heading">
        <div>
          <span class="mini-label">ACCESO PRIVADO</span>
          <h2>Iniciar sesión</h2>
          <p>Ingresa con la cuenta autorizada para administrar las cartas.</p>
        </div>
      </div>

      <form id="login-form" class="card-form">
        <label class="full-field">
          Correo electrónico
          <input
            id="login-email"
            type="email"
            autocomplete="username"
            placeholder="Correo de administrador"
            required
          >
        </label>

        <label class="full-field">
          Contraseña
          <input
            id="login-password"
            type="password"
            autocomplete="current-password"
            placeholder="Tu contraseña"
            required
          >
        </label>

        <div class="form-actions full-field">
          <button class="primary-button" type="submit">
            Iniciar sesión
          </button>
        </div>
      </form>

      <p id="login-feedback" class="form-feedback" role="status"></p>
    `;

    shell.prepend(panel);

    Array.from(shell.children)
      .filter(element => element !== panel)
      .forEach(element => {
        element.hidden = true;
      });

    $("#login-form").addEventListener("submit", login);
  }

  function showProtectedPanel(show) {
    const panel = $("#firebase-login");

    panel.hidden = show;

    Array.from($(".admin-shell").children)
      .filter(element => element !== panel)
      .forEach(element => {
        element.hidden = !show;
      });

    const warning = $(".prototype-warning");

    if (warning) {
      warning.hidden = true;
    }
  }

  function createLogoutButton() {
    if ($("#logout-button")) return;

    const button = document.createElement("button");

    button.id = "logout-button";
    button.type = "button";
    button.className = "secondary-button";
    button.textContent = "Cerrar sesión";
    button.style.marginLeft = "12px";

    button.addEventListener("click", async () => {
      try {
        await auth.signOut();
      } catch (error) {
        alert("No se pudo cerrar la sesión.");
        console.error(error);
      }
    });

    $(".admin-header").appendChild(button);
  }

  async function login(event) {
    event.preventDefault();

    const email = $("#login-email").value.trim();
    const password = $("#login-password").value;
    const feedback = $("#login-feedback");
    const button = $("#login-form button[type='submit']");

    feedback.textContent = "Verificando acceso...";
    button.disabled = true;

    try {
      const result = await auth.signInWithEmailAndPassword(
        email,
        password
      );

      if (result.user.uid !== ADMIN_UID) {
        await auth.signOut();
        feedback.textContent = "Esta cuenta no tiene autorización.";
      }
    } catch (error) {
      console.error(error);
      feedback.textContent = "No se pudo iniciar sesión. Revisa tus datos.";
    } finally {
      button.disabled = false;
    }
  }

  // --------------------------------------------------
  // REGISTRO DE CARTAS
  // --------------------------------------------------

  function getNextCardId() {
    const year = new Date().getFullYear();
    let highest = 0;

    Object.values(cards).forEach(card => {
      const match = String(card.id || "").match(
        new RegExp(`^CMN-${year}-(\\d+)$`)
      );

      if (match) {
        highest = Math.max(highest, Number(match[1]));
      }
    });

    return `CMN-${year}-${String(highest + 1).padStart(3, "0")}`;
  }

  async function registerCard(event) {
    event.preventDefault();

    if (editingToken) return;

    const data = getFormData();

    if (!validateDates(
      data.readDate,
      data.travelDate,
      data.deliveredDate
    )) {
      return;
    }

    const button = $("#register-button");
    button.disabled = true;

    setFeedback("Registrando carta...");

    try {
      const token = generateToken();
      const id = getNextCardId();

      const card = {
        id,
        token,
        reference: data.reference,
        displayName: data.displayName,
        createdAt: Date.now(),

        schedule: {
          received: localDateTime(),
          read: data.readDate,
          travel: data.travelDate,
          delivered: data.deliveredDate
        },

        active: true
      };

      await db.ref(`${DATABASE_PATH}/${token}`).set(card);

      $("#card-form").reset();
      initializeDates();

      setFeedback(`Carta ${id} registrada correctamente.`);

      showQR(card);

    } catch (error) {
      console.error(error);

      setFeedback(
        "No se pudo registrar la carta. Intenta nuevamente.",
        true
      );
    } finally {
      button.disabled = false;
    }
  }

  // --------------------------------------------------
  // EDICIÓN DE CARTAS
  // --------------------------------------------------

  function setEditMode(enabled) {
    $("#register-button").hidden = enabled;
    $("#save-changes-button").hidden = !enabled;
    $("#cancel-edit-button").hidden = !enabled;
    $("#reset-form").hidden = enabled;

    $("#form-mode-label").textContent = enabled
      ? "EDITANDO CARTA"
      : "NUEVO REGISTRO";

    $("#form-title").textContent = enabled
      ? "Modificar una carta"
      : "Registrar una carta";

    $("#form-description").textContent = enabled
      ? "Modifica los datos o adelanta las fechas y horas del recorrido."
      : "La recepción comienza automáticamente al registrar la carta. Programa las siguientes etapas.";

    if (enabled) {
      $("#read-date").removeAttribute("min");
      $("#travel-date").removeAttribute("min");
      $("#delivered-date").removeAttribute("min");
    } else {
      initializeDates();
    }
  }

  function startEditing(token) {
    const card = cards[token];

    if (!card) {
      setFeedback("No se encontró la carta que quieres editar.", true);
      return;
    }

    const schedule = card.schedule || {};

    editingToken = token;

    $("#reference").value = card.reference || "";
    $("#display-name").value = card.displayName || "";

    $("#read-date").value = normalizeDateTime(schedule.read);
    $("#travel-date").value = normalizeDateTime(schedule.travel);
    $("#delivered-date").value = normalizeDateTime(schedule.delivered);

    setEditMode(true);

    setFeedback(`Editando la carta ${card.id}.`);

    $("#card-form").scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  function cancelEditing() {
    if (!editingToken) return;

    editingToken = null;

    $("#card-form").reset();

    setEditMode(false);

    setFeedback("Edición cancelada.");
  }

  async function saveChanges() {
    if (!editingToken) return;

    const token = editingToken;
    const card = cards[token];

    if (!card) {
      setFeedback("No se encontró la carta que quieres guardar.", true);
      return;
    }

    const data = getFormData();

    if (!validateDates(
      data.readDate,
      data.travelDate,
      data.deliveredDate
    )) {
      return;
    }

    const button = $("#save-changes-button");
    button.disabled = true;

    setFeedback("Guardando cambios...");

    try {
      await db.ref(`${DATABASE_PATH}/${token}`).update({
        reference: data.reference,
        displayName: data.displayName,

        schedule: {
          ...(card.schedule || {}),
          read: data.readDate,
          travel: data.travelDate,
          delivered: data.deliveredDate
        }
      });

      const updatedId = card.id;

      editingToken = null;

      $("#card-form").reset();
      setEditMode(false);

      setFeedback(
        `¡Cambios guardados correctamente! Carta ${updatedId}.`
      );

    } catch (error) {
      console.error(error);

      setFeedback(
        "No se pudieron guardar los cambios. Intenta nuevamente.",
        true
      );
    } finally {
      button.disabled = false;
    }
  }

  // --------------------------------------------------
  // RESUMEN Y LISTADO
  // --------------------------------------------------

  function renderStats() {
    const activeCards = Object.values(cards)
      .filter(card => card.active !== false);

    const counts = {
      total: activeCards.length,
      received: 0,
      traveling: 0,
      delivered: 0
    };

    activeCards.forEach(card => {
      const stage = currentStage(card);

      if (stage === "received") counts.received++;
      if (stage === "traveling") counts.traveling++;
      if (stage === "delivered") counts.delivered++;
    });

    $("#total-count").textContent = counts.total;
    $("#received-count").textContent = counts.received;
    $("#traveling-count").textContent = counts.traveling;
    $("#delivered-count").textContent = counts.delivered;
  }

  function renderCards() {
    const container = $("#cards-list");
    const search = $("#search-cards").value.trim().toLowerCase();

    const entries = Object.entries(cards)
      .map(([token, card]) => ({ ...card, token }))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter(card => {
        const searchable = [
          card.id,
          card.reference,
          card.displayName
        ].join(" ").toLowerCase();

        return searchable.includes(search);
      });

    if (!entries.length) {
      container.innerHTML = `
        <p class="empty-list">
          ${search ? "No se encontraron cartas." : "Todavía no hay cartas registradas."}
        </p>
      `;

      return;
    }

    container.innerHTML = entries.map(card => {
      const inactive = card.active === false;
      const stage = currentStage(card);

      return `
        <article class="card-item">
          <div class="card-item-info">
            <strong>${escapeHTML(card.id)}</strong>

            <span>
              ${escapeHTML(card.reference || "Sin referencia")}
            </span>

            ${card.displayName
              ? `<small>Para: ${escapeHTML(card.displayName)}</small>`
              : ""}

            <small>
              ${inactive ? "Desactivada" : stages[stage]}
            </small>
          </div>

          <div class="card-item-actions">

            <button
              class="secondary-button"
              type="button"
              data-action="edit"
              data-token="${escapeHTML(card.token)}"
            >
              Editar
            </button>

            <button
              class="secondary-button"
              type="button"
              data-action="qr"
              data-token="${escapeHTML(card.token)}"
              ${inactive ? "disabled" : ""}
            >
              Ver QR
            </button>

            <button
              class="secondary-button"
              type="button"
              data-action="deactivate"
              data-token="${escapeHTML(card.token)}"
              ${inactive ? "disabled" : ""}
            >
              ${inactive ? "Desactivada" : "Desactivar"}
            </button>

          </div>
        </article>
      `;
    }).join("");
  }

  function render() {
    renderStats();
    renderCards();
  }

  // --------------------------------------------------
  // CÓDIGOS QR
  // --------------------------------------------------

  function showQR(card) {
    const panel = $("#qr-panel");
    const qrContainer = $("#qr-code");

    qrContainer.innerHTML = "";

    const trackingURL = new URL("index.html", window.location.href);
    trackingURL.searchParams.set("token", card.token);

    $("#qr-description").textContent =
      `${card.id}${card.displayName ? " · Para " + card.displayName : ""}`;

    const link = $("#qr-link");

    link.href = trackingURL.href;
    link.textContent = trackingURL.href;

    currentQR = null;

    new QRCode(qrContainer, {
      text: trackingURL.href,
      width: 220,
      height: 220,
      colorDark: "#103d32",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.H
    });

    panel.hidden = false;

    currentQR = {
      id: card.id,
      container: qrContainer
    };

    panel.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  async function deactivateCard(token) {
    const card = cards[token];

    if (!card || card.active === false) return;

    const confirmed = confirm(
      `¿Deseas desactivar la carta ${card.id}? El QR dejará de mostrar su seguimiento.`
    );

    if (!confirmed) return;

    try {
      await db.ref(`${DATABASE_PATH}/${token}`).update({
        active: false
      });

      if (editingToken === token) {
        cancelEditing();
      }

    } catch (error) {
      console.error(error);
      alert("No se pudo desactivar la carta.");
    }
  }

  function downloadQR() {
    if (!currentQR) return;

    const canvas = currentQR.container.querySelector("canvas");

    if (!canvas) {
      alert("El código QR todavía se está generando. Intenta nuevamente.");
      return;
    }

    const link = document.createElement("a");

    link.download = `${currentQR.id}-QR.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function printQR() {
    if (!currentQR) return;

    const canvas = currentQR.container.querySelector("canvas");

    if (!canvas) {
      alert("El código QR todavía se está generando. Intenta nuevamente.");
      return;
    }

    const image = canvas.toDataURL("image/png");
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      alert("Permite las ventanas emergentes para imprimir el QR.");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <title>${escapeHTML(currentQR.id)}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            text-align: center;
            padding: 40px;
          }

          img {
            width: 260px;
            height: 260px;
          }
        </style>
      </head>
      <body>
        <h2>Correo Mágico de Navidad</h2>
        <p>${escapeHTML(currentQR.id)}</p>
        <img src="${image}" alt="Código QR">
        <p>Escanea para consultar el seguimiento de tu carta.</p>
      </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();

    printWindow.onload = () => {
      printWindow.print();
    };
  }

  // --------------------------------------------------
  // FIREBASE Y EVENTOS
  // --------------------------------------------------

  function listenToDatabase() {
    const reference = db.ref(DATABASE_PATH);

    if (databaseListener) {
      reference.off("value", databaseListener);
    }

    databaseListener = snapshot => {
      cards = snapshot.val() || {};
      render();
    };

    reference.on("value", databaseListener, error => {
      console.error(error);
      setFeedback("No se pudo cargar la base de datos.", true);
    });
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    $("#card-form").addEventListener("submit", registerCard);

    $("#card-form").addEventListener("reset", () => {
      setTimeout(() => {
        if (!editingToken) {
          initializeDates();
        }
      }, 0);
    });

    $("#search-cards").addEventListener("input", renderCards);

    $("#save-changes-button").addEventListener("click", saveChanges);

    $("#cancel-edit-button").addEventListener("click", cancelEditing);

    $("#cards-list").addEventListener("click", event => {
      const button = event.target.closest("button[data-action]");

      if (!button) return;

      const token = button.dataset.token;
      const action = button.dataset.action;

      if (action === "edit") {
        startEditing(token);
      }

      if (action === "qr") {
        const card = cards[token];

        if (card && card.active !== false) {
          showQR({ ...card, token });
        }
      }

      if (action === "deactivate") {
        deactivateCard(token);
      }
    });

    $("#close-qr").addEventListener("click", () => {
      $("#qr-panel").hidden = true;
    });

    $("#download-qr").addEventListener("click", downloadQR);
    $("#print-qr").addEventListener("click", printQR);
  }

  function initialize() {
    if (!window.cmFirebase || !window.cmFirebase.auth || !window.cmFirebase.db) {
      alert("No se pudo cargar Firebase. Revisa la conexión.");
      return;
    }

    auth = window.cmFirebase.auth;
    db = window.cmFirebase.db;

    createLoginPanel();
    createLogoutButton();

    auth.onAuthStateChanged(user => {
      if (user && user.uid === ADMIN_UID) {
        showProtectedPanel(true);
        initializeDates();
        bindEvents();
        listenToDatabase();

      } else {
        if (user) {
          auth.signOut();
        }

        if (databaseListener) {
          db.ref(DATABASE_PATH).off("value", databaseListener);
          databaseListener = null;
        }

        editingToken = null;
        cards = {};

        showProtectedPanel(false);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", initialize);

})();
