# Alma y Gracia — Entrega revisada (30/11/2026)

## Para tu tienda que YA usa Supabase

1. **Respalda** la carpeta anterior y exporta tus datos desde Supabase antes de cualquier cambio.
2. Abre **Supabase → SQL Editor**. Ejecuta únicamente `supabase.sql` de esta entrega. Es una migración conservadora; no borra información ni reemplaza la función de movimientos que ya funcionó.
3. Publica **el contenido entero** de esta carpeta en tu hosting estático (GitHub Pages, Netlify u otro). Supabase aloja la base de datos, autenticación y fotos: **subir archivos web al SQL Editor/Storage no publica la web**.
4. `index.html`, `app.js`, `style.css`, `config.js` y `assets/` deben quedar juntos y con esas rutas. Se mantuvo la URL y clave **pública/publishable** que ya estaban en `config.js`; comprueba que siguen correspondiendo al mismo proyecto.
5. Actualiza el navegador con **Ctrl+Shift+R**. Abre F12 → Console y verifica el mensaje `Alma y Gracia • versión final revisada 2026-11-30`.
6. Accede con tu único administrador. Comprueba MAUREN blanco 37 stock 1, el historial y los proveedores. No es necesario generar movimientos de prueba adicionales.

## Cambios y precauciones

- Los productos se **ocultan o publican**, en lugar de borrarlos físicamente: así no se destruye historial asociado.
- Los proveedores se **desactivan o reactivan** en lugar de eliminarlos.
- Las variantes se **desactivan o reactivan**. Si tienen stock positivo, no se pueden desactivar hasta ajustar existencias (registro auditado).
- El reporte y CSV incluyen producto, color, talla, SKU, stock y estado.
- La función `register_inventory_movement` y los movimientos históricos se conservan tal como están en la base.
- El selector de proveedores de Productos usa `products.supplier_id`.
- Entradas, salidas y ajustes utilizan la función transaccional de Supabase que ya probaste.
- Los pedidos del catálogo se **consultan por WhatsApp**, no hay pasarela de pagos integrada ni cobro automático.

## Antes de compartir el sitio públicamente

Prueba con una cuenta visitante que no pueda acceder al administrador, comprueba los permisos RLS (lecturas públicas y modificaciones solo del usuario autorizado), la subida de una imagen, el uso en celular y la consulta WhatsApp. No afirmamos que la conexión real en tu cuenta esté probada desde esta entrega; esa verificación requiere acceso de ejecución a tu Supabase.

**No ejecutes** el viejo SQL de instalación completa sobre la base que ya tiene datos: puede intentar reemplazar la función de inventario con un tipo de retorno distinto.
