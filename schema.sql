-- ============================================================================
-- GYM CRT // SUPABASE SCHEMA & FITNOTES MIGRATION
-- ============================================================================
-- Inspección de FitNotes_Export.csv (1,027 registros encontrados):
--   Columnas exactas (10):
--     Date, Exercise, Category, Weight, Weight Unit, Reps,
--     Distance, Distance Unit, Time, Comment
--   Formato de fecha : YYYY-MM-DD (ISO 8601, ej. 2026-08-21 .. 2026-12-23)
--   Unidades en CSV  : "kgs" (se normalizan a 'kg' o 'lb' al migrar)
--   Valores decimales: Weight con punto decimal (ej. 37.5, 100.0)
--   Comentarios      : Texto entre comillas ("" cuando está vacío)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLA: exercises
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exercises (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    name text NOT NULL,
    category text NOT NULL DEFAULT 'Other',
    default_unit text NOT NULL DEFAULT 'kg' CHECK (default_unit IN ('kg', 'lb')),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT exercises_user_name_unique UNIQUE (user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_exercises_user_category
    ON public.exercises (user_id, category, name);

-- ----------------------------------------------------------------------------
-- 2. TABLA: workout_sets
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workout_sets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    exercise_id uuid NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
    workout_date date NOT NULL,
    set_order integer NOT NULL DEFAULT 1,
    weight numeric(8, 2) NOT NULL DEFAULT 0,
    weight_unit text NOT NULL DEFAULT 'kg' CHECK (weight_unit IN ('kg', 'lb')),
    reps integer NOT NULL DEFAULT 0 CHECK (reps >= 0),
    distance numeric(10, 2),
    distance_unit text,
    duration_text text,
    comment text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workout_sets_user_date
    ON public.workout_sets (user_id, workout_date DESC, set_order ASC);

CREATE INDEX IF NOT EXISTS idx_workout_sets_user_exercise
    ON public.workout_sets (user_id, exercise_id, workout_date ASC, set_order ASC);

-- Trigger para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_workout_sets_updated_at ON public.workout_sets;
CREATE TRIGGER trg_workout_sets_updated_at
BEFORE UPDATE ON public.workout_sets
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2.5 TABLA: workout_groups (Rutinas / Grupos de ejercicios por día)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workout_groups (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    name text NOT NULL,
    exercises jsonb NOT NULL DEFAULT '[]'::jsonb,
    sort_order integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workout_groups_user_order
    ON public.workout_groups (user_id, sort_order ASC, created_at ASC);

DROP TRIGGER IF EXISTS trg_workout_groups_updated_at ON public.workout_groups;
CREATE TRIGGER trg_workout_groups_updated_at
BEFORE UPDATE ON public.workout_groups
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. PERMISOS DE ROL + ROW LEVEL SECURITY (RLS) ESTRICTO POR USUARIO
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.exercises TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.workout_sets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.workout_groups TO authenticated;

ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "exercises_owner_select" ON public.exercises;
CREATE POLICY "exercises_owner_select"
    ON public.exercises FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "exercises_owner_insert" ON public.exercises;
CREATE POLICY "exercises_owner_insert"
    ON public.exercises FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "exercises_owner_update" ON public.exercises;
CREATE POLICY "exercises_owner_update"
    ON public.exercises FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "exercises_owner_delete" ON public.exercises;
CREATE POLICY "exercises_owner_delete"
    ON public.exercises FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "workout_sets_owner_select" ON public.workout_sets;
CREATE POLICY "workout_sets_owner_select"
    ON public.workout_sets FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "workout_sets_owner_insert" ON public.workout_sets;
CREATE POLICY "workout_sets_owner_insert"
    ON public.workout_sets FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "workout_sets_owner_update" ON public.workout_sets;
CREATE POLICY "workout_sets_owner_update"
    ON public.workout_sets FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "workout_sets_owner_delete" ON public.workout_sets;
CREATE POLICY "workout_sets_owner_delete"
    ON public.workout_sets FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "workout_groups_owner_select" ON public.workout_groups;
CREATE POLICY "workout_groups_owner_select"
    ON public.workout_groups FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "workout_groups_owner_insert" ON public.workout_groups;
CREATE POLICY "workout_groups_owner_insert"
    ON public.workout_groups FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "workout_groups_owner_update" ON public.workout_groups;
CREATE POLICY "workout_groups_owner_update"
    ON public.workout_groups FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "workout_groups_owner_delete" ON public.workout_groups;
CREATE POLICY "workout_groups_owner_delete"
    ON public.workout_groups FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. TABLA DE STAGING PARA IMPORTAR FitNotes_Export.csv
-- ----------------------------------------------------------------------------
-- Paso previo en Supabase Dashboard:
--   1) Ejecuta las secciones 1 a 4 de este archivo en SQL Editor.
--   2) Ve a Table Editor -> fitnotes_import -> Insert -> Import data from CSV
--      y sube tu archivo FitNotes_Export.csv.
--   3) Luego ejecuta el bloque 5 (abajo) pegando tu UUID de Authentication -> Users.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fitnotes_import (
    "Date" text,
    "Exercise" text,
    "Category" text,
    "Weight" text,
    "Weight Unit" text,
    "Reps" text,
    "Distance" text,
    "Distance Unit" text,
    "Time" text,
    "Comment" text
);

-- RLS activado sin políticas públicas para que nadie pueda consultar la tabla temporal desde la API
ALTER TABLE public.fitnotes_import ENABLE ROW LEVEL SECURITY;


-- ============================================================================
-- 5. BLOQUE DE MIGRACIÓN DESDE fitnotes_import -> exercises y workout_sets
-- ============================================================================
-- INSTRUCCIONES:
--   Reemplaza 'PEGA_AQUI_TU_USER_ID' con el UUID exacto de tu usuario
--   (lo encuentras en Supabase Dashboard -> Authentication -> Users -> User UID)
--   y ejecuta este bloque DO $$ ... $$; en el SQL Editor.
-- ============================================================================
/*
DO $$
DECLARE
    -- 👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇👇
    v_user_id_raw text := 'PEGA_AQUI_TU_USER_ID'; -- <-- PEGA AQUÍ TU USER_ID (UUID)
    -- 👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆👆
    v_user_id uuid;
BEGIN
    IF v_user_id_raw = 'PEGA_AQUI_TU_USER_ID' OR length(trim(v_user_id_raw)) < 36 THEN
        RAISE EXCEPTION 'Debes pegar tu user_id real (UUID de Authentication -> Users) antes de ejecutar la migración.';
    END IF;

    v_user_id := trim(v_user_id_raw)::uuid;

    -- 5.1 Insertar catálogo único de ejercicios con su categoría y unidad normalizada
    INSERT INTO public.exercises (user_id, name, category, default_unit)
    SELECT DISTINCT ON (trim(f."Exercise"))
        v_user_id,
        trim(f."Exercise") AS name,
        COALESCE(NULLIF(trim(f."Category"), ''), 'Other') AS category,
        CASE
            WHEN lower(trim(COALESCE(f."Weight Unit", 'kg'))) LIKE 'lb%' THEN 'lb'
            ELSE 'kg'
        END AS default_unit
    FROM public.fitnotes_import f
    WHERE NULLIF(trim(f."Exercise"), '') IS NOT NULL
    ORDER BY trim(f."Exercise"), f."Date" DESC
    ON CONFLICT (user_id, name) DO UPDATE
        SET category = EXCLUDED.category,
            default_unit = EXCLUDED.default_unit;

    -- 5.2 Insertar todas las series respetando el orden original del CSV (f.ctid)
    INSERT INTO public.workout_sets (
        client_id,
        user_id,
        exercise_id,
        workout_date,
        set_order,
        weight,
        weight_unit,
        reps,
        distance,
        distance_unit,
        duration_text,
        comment,
        created_at
    )
    SELECT
        gen_random_uuid() AS client_id,
        v_user_id AS user_id,
        e.id AS exercise_id,
        trim(f."Date")::date AS workout_date,
        ROW_NUMBER() OVER (
            PARTITION BY trim(f."Date")::date
            ORDER BY f.ctid
        )::integer AS set_order,
        COALESCE(NULLIF(trim(f."Weight"), '')::numeric, 0) AS weight,
        CASE
            WHEN lower(trim(COALESCE(f."Weight Unit", 'kg'))) LIKE 'lb%' THEN 'lb'
            ELSE 'kg'
        END AS weight_unit,
        COALESCE(NULLIF(trim(f."Reps"), '')::numeric::integer, 0) AS reps,
        NULLIF(trim(f."Distance"), '')::numeric AS distance,
        NULLIF(trim(f."Distance Unit"), '') AS distance_unit,
        NULLIF(trim(f."Time"), '') AS duration_text,
        NULLIF(trim(regexp_replace(COALESCE(f."Comment", ''), '^"|"$', '', 'g')), '') AS comment,
        (trim(f."Date")::date + time '12:00:00')
            + (ROW_NUMBER() OVER (PARTITION BY trim(f."Date")::date ORDER BY f.ctid) * interval '1 second') AS created_at
    FROM public.fitnotes_import f
    INNER JOIN public.exercises e
        ON e.user_id = v_user_id
       AND e.name = trim(f."Exercise")
    WHERE NULLIF(trim(f."Date"), '') IS NOT NULL
      AND NULLIF(trim(f."Exercise"), '') IS NOT NULL;

    -- Opcional: limpia la tabla temporal tras verificar tus datos:
    -- DROP TABLE public.fitnotes_import;
END $$;
*/
