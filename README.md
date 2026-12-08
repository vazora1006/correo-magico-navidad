# Correo Mágico de Navidad — MVP v2

Segunda revisión de la demostración visual para consultar el recorrido de cartas navideñas.

## Incluye

- Página adaptable a celulares y escritorio.
- Nieve decorativa con respeto a `prefers-reduced-motion`.
- Espacio de marca con logo reemplazable.
- Cinco estados con mensaje y fecha de actualización independientes.
- Validación del formato del identificador recibido por URL.
- Avisos visibles que identifican los datos como demostración.
- HTML, CSS y JavaScript separados.

## Estructura

```text
correo-magico-navidad/
├── index.html
├── css/
│   └── styles.css
├── js/
│   └── app.js
├── assets/
│   ├── images/
│   ├── icons/
│   └── logo/
│       └── logo.svg
├── README.md
└── .gitignore
```

## Ejecutar localmente

Abre la carpeta en Visual Studio Code y ejecuta `index.html` con Live Server, o abre el archivo directamente en un navegador.

## Logo del negocio

El encabezado carga el archivo:

```text
assets/logo/logo.svg
```

Reemplaza ese archivo por el logo del negocio conservando el nombre `logo.svg`. Si el logo está en PNG o WebP, cambia el valor de `src` en el elemento `.brand-logo` de `index.html` por la ruta correspondiente, por ejemplo `assets/logo/logo.png`.

El atributo `alt` debe describir el logo. El texto “Correo Mágico” permanece como nombre visible de respaldo de marca.

## Identificador de ejemplo y validación

URL de ejemplo:

```text
http://127.0.0.1:5500/?carta=CMN-2026-001
```

El formato aceptado es `CMN-AAAA-NNN` a `CMN-AAAA-NNNNNN`, por ejemplo `CMN-2026-001`.

Si el formato no coincide, la página muestra un aviso y no interpreta el valor como un identificador válido. Si coincide, únicamente lo muestra: **no busca una carta real**. La consulta real se implementará posteriormente con Firebase.

## Configurar datos ficticios

Edita `DEMO_LETTER` y `demoStatuses` en `js/app.js`.

Cada estado incluye su propia propiedad `updatedAt`, por lo que puedes configurar una fecha distinta para cada etapa:

```js
{
  title: "¡Tu carta está de viaje!",
  message: "Tu carta comenzó su viaje.",
  icon: "❄",
  label: "Viajando",
  updatedAt: "10 de diciembre de 2026"
}
```

El selector cambia el estado visible y su fecha correspondiente. Los cambios no se guardan.

## Subir a GitHub

Crea un repositorio vacío en GitHub y ejecuta desde la carpeta del proyecto:

```bash
git init
git add .
git commit -m "MVP v2 de Correo Mágico de Navidad"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/correo-magico-navidad.git
git push -u origin main
```

Sustituye `TU-USUARIO` por tu usuario de GitHub. Para publicar como sitio estático, activa GitHub Pages en **Settings → Pages**, usando la rama `main` y la carpeta `/ (root)`.

## Accesibilidad

- Estructura semántica con encabezados y secciones.
- Texto alternativo para el logo.
- Mensajes de estado con `aria-live`.
- Aviso de identificador inválido con `role="alert"`.
- Controles con etiquetas asociadas y foco visible.
- Nieve desactivada cuando el sistema solicita movimiento reducido.

## Aviso: datos de demostración

Todos los nombres, fechas, mensajes y estados de esta versión son ficticios. La validación del identificador solo comprueba el formato. No hay Firebase, panel administrativo, consulta de datos reales ni persistencia.
