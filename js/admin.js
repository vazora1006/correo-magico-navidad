
(() => {
  "use strict";

  const ADMIN_UID = "4gL25ZcoOTQXfjILwlgXWeJjCk12";
  const DATABASE_PATH = "cartas";
  const QR_TEMPLATE_PATH = "correo_magico_assets/qr/plantilla-qr-correo-magico.png";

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

  // --------------------------------------------------
  // FECHAS Y HORAS
  // --------------------------------------------------

  function localDateTime(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  function addDaysAt(days, time = "10:00") {
    const date = new Date();
    date.setDate(date.getDate() + days);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}T${time}`;
  }

  function normalizeDateTime(value) {
    if (!value) return "";

    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return `${value}T00:00`;
    }

    return value;
  }

  function formatDateTime(value) {
    if (!value) return "Sin fecha";

    const normalized = normalizeDateTime(value);
    const [datePart, timePart] = normalized.split("T");
    const [year, month, day] = datePart.split("-").map(Number);

    const date = new Date(year, month - 1, day);

    const formattedDate = date.toLocaleDateString("es-MX", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });

    if (!String(value).includes("T")) {
      return formattedDate;
    }

    return `${formattedDate} · ${timePart}`;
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

    if (schedule.delivered && now >= normalizeDateTime(schedule.delivered)) {
      return "delivered";
    }

    if (schedule.travel && now >= normalizeDateTime(schedule.travel)) {
      return "traveling";
    }

    if (schedule.read && now >= normalizeDateTime(schedule.read)) {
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

  function initializeDates() {
    $("#read-date").value = addDaysAt(2, "10:00");
    $("#travel-date").value = addDaysAt(4, "10:00");
    $("#delivered-date").value = addDaysAt(7, "10:00");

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

    const read = normalizeDateTime(readDate);
    const travel = normalizeDateTime(travelDate);
    const delivered = normalizeDateTime(deliveredDate);

    if (!(read <= travel && travel <= delivered)) {
      setFeedback(
        "Las fechas y horas deben seguir este orden: lectura, viaje y entrega.",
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
      const result = await auth.signInWithEmailAndPassword(email, password);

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

    if (!validateDates(data.readDate, data.travelDate, data.deliveredDate)) {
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
      ? "Modifica los datos o adelanta las fechas del recorrido."
      : "La recepción comienza automáticamente hoy. Programa las siguientes etapas.";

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

    if (!validateDates(data.readDate, data.travelDate, data.deliveredDate)) {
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
  // CÓDIGOS QR CON PLANTILLA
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

    // Generar el QR real de esta carta.
    const qrSource = document.createElement("div");

    qrSource.style.position = "fixed";
    qrSource.style.left = "-10000px";
    qrSource.style.top = "0";

    document.body.appendChild(qrSource);

    new QRCode(qrSource, {
      text: trackingURL.href,
      width: 280,
      height: 280,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.H
    });

    const qrCanvas = qrSource.querySelector("canvas");

    if (!qrCanvas) {
      qrSource.remove();
      alert("No se pudo generar el código QR.");
      return;
    }

    // Cargar la plantilla de COCO.
    const template = new Image();

    template.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 648;
      canvas.height = 996;

      const context = canvas.getContext("2d");

      // Fondo de la tarjeta.
      context.drawImage(template, 0, 0, 648, 996);

      // Colocar el QR real dentro del marco.
      context.fillStyle = "#ffffff";
      context.fillRect(210, 380, 284, 284);

      context.drawImage(qrCanvas, 212, 382, 280, 280);

      // Sustituir el código de ejemplo por el identificador real.
      context.fillStyle = "#f4e5c6";
      context.fillRect(332, 748, 256, 43);

      context.fillStyle = "#392315";
      context.font = "bold 29px Georgia";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(card.id, 460, 770, 250);

      // Mostrar la tarjeta terminada.
      qrContainer.innerHTML = "";
      qrContainer.appendChild(canvas);

      currentQR = {
        id: card.id,
        canvas: canvas
      };

      qrSource.remove();

      panel.hidden = false;

      panel.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    };

    template.onerror = () => {
      qrSource.remove();
      alert("No se pudo cargar la plantilla de COCO. Revisa la ruta del archivo.");
    };

    template.src = QR_TEMPLATE_PATH;

    panel.hidden = false;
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

  // --------------------------------------------------
  // DESCARGAR QR
  // --------------------------------------------------

  function downloadQR() {
    if (!currentQR || !currentQR.canvas) {
      alert("El código QR todavía se está generando. Intenta nuevamente.");
      return;
    }

    const link = document.createElement("a");

    link.download = `${currentQR.id}-Correo-Magico.png`;
    link.href = currentQR.canvas.toDataURL("image/png");
    link.click();
  }

  // --------------------------------------------------
  // IMPRIMIR QR
  // --------------------------------------------------

  function printQR() {
    if (!currentQR || !currentQR.canvas) {
      alert("El código QR todavía se está generando. Intenta nuevamente.");
      return;
    }

    const image = currentQR.canvas.toDataURL("image/png");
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
            margin: 0;
            padding: 20px;
            display: flex;
            justify-content: center;
            align-items: center;
            min-height: 100vh;
            box-sizing: border-box;
          }

          img {
            display: block;
            width: min(100%, 420px);
            height: auto;
          }

          @media print {
            body {
              padding: 0;
              min-height: auto;
            }

            img {
              width: 100%;
              max-width: 420px;
            }
          }
        </style>
      </head>
      <body>
        <img src="${image}" alt="Código QR de Correo Mágico">
        <script>
          window.onload = () => {
            window.print();
          };
        <\/script>
      </body>
      </html>
    `);

    printWindow.document.close();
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
