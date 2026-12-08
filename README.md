# Correo Mágico de Navidad — MVP v3

Prototipo visual y funcional local con dos áreas: seguimiento público mediante QR y panel de administración para registrar cartas y programar sus etapas.

## Qué incluye esta versión

- Conserva la identidad visual, el logo y la página de seguimiento del MVP anterior.
- Panel administrativo en `admin.html`.
- Registro de cartas con fechas individuales para lectura, viaje y entrega.
- La recepción se asigna automáticamente al día del registro.
- Generación, descarga e impresión de un QR individual.
- Seguimiento que calcula el estado según la fecha actual.
- Búsqueda y desactivación de registros de prueba.
- Diseño adaptable a celulares y escritorio.

## Importante: todavía es un prototipo local

Los registros se guardan en `localStorage`, es decir, únicamente en el navegador y dispositivo donde se crean. Por eso, un QR escaneado desde otro celular todavía no podrá consultar esa carta. Tampoco existe autenticación real: `admin.html` no debe publicarse como panel privado ni utilizarse con datos de clientes.

La siguiente etapa será integrar Firebase Authentication y Cloud Firestore, configurar reglas de seguridad y mover los datos a una base de datos compartida. Entonces los QR funcionarán desde cualquier dispositivo y el panel quedará protegido para el administrador.

## Estructura

```text
correo-magico-navidad/
├── index.html          # Seguimiento público por token QR
├── admin.html          # Panel de administración de prueba
├── css/
│   ├── styles.css      # Estilos originales conservados
│   └── admin.css       # Estilos del administrador
├── js/
│   ├── app.js          # Consulta local del seguimiento
│   └── admin.js        # Registro, calendario y QR
├── assets/
│   ├── images/
│   ├── icons/
│   └── logo/logo.svg
└── README.md
```

## Probar en la computadora

1. Abre la carpeta en Visual Studio Code.
2. Ejecuta `index.html` y `admin.html` con Live Server.
3. Entra a `admin.html`.
4. Registra una carta. Las fechas sugeridas son +2, +4 y +7 días, pero puedes cambiarlas.
5. Pulsa **Registrar y generar QR**.
6. Abre el enlace del QR en el mismo navegador para consultar el seguimiento.

El generador QR requiere conexión a internet para cargar QRCode.js desde CDN. Google Fonts también tiene fuentes alternativas locales.

## Fechas y estados

Cada carta tiene estas etapas en orden: recibida, leída, en camino y entregada. La recepción corresponde al día del registro. El estado visible es la última etapa cuya fecha ya llegó, usando la fecha local de México (`America/Mexico_City`). Las fechas deben ser cronológicas.

## Subir cambios a GitHub

Desde la carpeta del proyecto:

```bash
git add .
git commit -m "MVP v3: panel y seguimiento QR"
git push
```

No publiques el panel como herramienta privada hasta completar la autenticación y las reglas de Firebase.

## Seguridad y producción

Antes de usarlo con clientes reales:

- Integrar Firebase Authentication para permitir solo la cuenta de tu primo.
- Mover cartas a Cloud Firestore.
- Usar tokens públicos aleatorios y reglas de lectura limitadas a cada carta.
- Permitir escrituras únicamente al administrador autenticado.
- Evitar guardar datos personales de niños que no sean necesarios.
- Configurar Firebase Hosting o un hosting compatible con HTTPS.
