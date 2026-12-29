# Política de seguridad

## Reportar un fallo

No abras un *issue* público: así el fallo quedaría a la vista antes de arreglarse. Usa el canal privado de GitHub:
[Reportar en privado](https://github.com/AleReyes77/websystemsagency/security/advisories/new).

Cuenta qué versión probaste, los pasos para repetirlo y qué podría lograr un atacante. Recibirás una primera respuesta en
un plazo de 7 días. Prueba solo en tu propia copia, nunca contra el sitio publicado ni con datos de otras personas.

## Cómo se protege el sistema

- CSP estricta: guiones propios y, de los CDN, solo las librerías y versiones que usa el sitio. Ninguna otra web puede mostrarlo en un marco.
- Consultas preparadas, validación en el servidor, límites por visitante y bloqueo tras 10 intentos fallidos de entrar.
- Los correos y WhatsApp de los clientes se guardan cifrados (AES-256-GCM) con una clave que no está en la base ni en los respaldos.
- La clave del panel se guarda con scrypt, pide un código de un solo uso y la sesión va en una cookie que JavaScript no puede leer.
- Contenedor de solo lectura, sin administrador ni permisos extra, detrás de Caddy con HTTPS automático.
- El detalle está en la sección «Seguridad» del README.

## Cómo se protege el repositorio

- A `main` solo se llega con un *pull request* y commits firmados, después de pasar las pruebas. No se puede reescribir ni borrar.
- CodeQL analiza el código, Dependabot vigila las bibliotecas y GitHub rechaza los envíos que contengan claves.
- Cada versión de `main` queda firmada por GitHub junto con la lista de sus bibliotecas (SBOM). Para comprobar que una copia
  es la original, descarga `codigo-….tar` de la ejecución de «Cadena de suministro» y usa:
  `gh attestation verify codigo-….tar --repo AleReyes77/websystemsagency`
