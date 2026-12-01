# ALMA Y GRACIA

Tienda de calzado editable con panel de productos, proveedores, variantes, inventario transaccional, historial y reportes. Colores vino y crema. Catálogo público con favoritos y consultas por WhatsApp.

**Para actualizar tu proyecto ya existente, lee primero `INSTRUCCIONES_FINALES.md`.**

- `index.html`: tienda y panel
- `style.css`: estilos
- `app.js`: lógica (versión revisada 2026-11-30)
- `config.js`: configuración pública de Supabase, WhatsApp e Instagram (no incluyas jamás `service_role`)
- `supabase.sql`: migración no destructiva para tu base ya existente
- `assets/zapato.svg`: imagen de sustitución

La web debe publicarse en un hosting estático; Supabase proporciona la base de datos, autenticación y almacenamiento, no el hosting de estos archivos HTML.

**Alcance:** compras mediante consulta de WhatsApp; no hay pasarela de pagos. Comprueba permisos y operaciones en producción antes de usar con clientes.
