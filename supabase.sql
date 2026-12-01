-- ALMA Y GRACIA | MIGRACION SEGURA PARA LA BASE EXISTENTE
-- 2026-11-30. Ejecutar SOLO una vez (es reejecutable) en Supabase SQL Editor.
-- NO borra tablas, registros, usuarios, politicas existentes ni historiales.
-- Mantiene sin cambios la firma y el tipo de retorno de register_inventory_movement.
-- Haz respaldo de los datos antes de aplicar cambios de esquema en produccion.

BEGIN;

ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS city text DEFAULT '';
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS styles text DEFAULT '';
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS lines text DEFAULT '';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS supplier_id uuid;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS reference text DEFAULT '';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS style text DEFAULT '';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS purchase_price numeric DEFAULT 0;

-- No se recrean claves foraneas ni relaciones existentes en produccion.
-- La asociacion products.supplier_id ya funciona en la estructura compartida.

-- Estos GRANT son privilegios SQL; las politicas RLS existentes siguen
-- determinando que usuario puede consultar y modificar cada registro.
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.products TO anon;
GRANT SELECT, INSERT, UPDATE ON public.products TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.suppliers TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.product_variants TO authenticated;
GRANT SELECT, INSERT ON public.inventory_movements TO authenticated;
GRANT SELECT ON public.admin_users TO authenticated;

-- La funcion existente fue probada previamente y devuelve JSONB.
-- No se redefine: cambiarle el RETURNS provocaria el error 42P13.
DO $migration$
BEGIN
 IF to_regprocedure('public.register_inventory_movement(uuid,text,integer,text)') IS NOT NULL THEN
   EXECUTE 'GRANT EXECUTE ON FUNCTION public.register_inventory_movement(uuid,text,integer,text) TO authenticated';
 ELSE
   RAISE NOTICE 'No se encontro register_inventory_movement(uuid,text,integer,text). Debes instalar la funcion antes de registrar movimientos.';
 END IF;
END;
$migration$;

COMMIT;
NOTIFY pgrst, 'reload schema';

-- Verificacion opcional (ejecutar por separado):
-- SELECT column_name FROM information_schema.columns
-- WHERE table_schema='public' AND table_name='suppliers';
