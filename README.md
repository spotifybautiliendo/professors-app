# Professors App (MVP)

Aplicacion web para profesores independientes y academias.
Objetivo del MVP: centralizar alumnos, cobros recurrentes y operacion diaria en una sola herramienta.

## Fuente de verdad de base de datos

La referencia oficial del esquema actual esta en `db.md`.

Estado actual documentado en `db.md`:
- 6 tablas en `public`
- RLS habilitado en todas las tablas
- Policies CRUD por tenant/profesor en cada tabla
- Indices y foreign keys ya definidos

Extension V2 en implementacion:
- ver `database-sql-v2-groups-import.sql`
- agrega tablas para `student_profiles`, `training_groups`, `student_group_memberships` e `import_runs`

Tablas actuales:
- `professors`
- `students`
- `mp_accounts`
- `plans`
- `subscriptions`
- `payments`

## Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- shadcn/ui
- Supabase (Auth + Postgres + RLS)

## Alcance funcional del MVP

### Ya implementado
- Auth con email/password (`/login`, `/register`, `/forgot-password`)
- Estructura principal de app con sidebar
- Modulo `Alumnos` conectado a Supabase:
  - listar
  - crear
  - editar
  - activar/inactivar
  - eliminar
  - importar Excel inicial de alumnos (`.xlsx`, `.xls`, `.csv`)
- Modulo `Grupos` conectado a Supabase:
  - crear/editar/archivar grupos por profesor
  - asignar alumnos a multiples grupos activos

### Placeholder (a construir luego)
Estas secciones existen en UI pero hoy son placeholder:
- `Dashboard`
- `Clases`
- `Suscripciones`
- `Settings`
- `Plan y Facturacion`
- `Ayuda`

## Rutas actuales

Rutas publicas de auth:
- `/login`
- `/register`
- `/forgot-password`
- `/auth/confirm`

Rutas privadas (layout de app):
- `/dashboard`
- `/alumnos`
- `/grupos`
- `/clases`
- `/suscripciones`
- `/settings`
- `/billing`
- `/help`

Nota: estas rutas estan disponibles y navegables; varias son placeholder por decision de roadmap.

## Sidebar actual

Items visibles hoy:
- Dashboard
- Alumnos
- Grupos
- Clases
- Suscripciones

Las secciones `Settings`, `Plan y Facturacion` y `Ayuda` existen como paginas, pero no estan en el menu principal todavia.

## Estructura App Router

Se usa route group `app/(app)` para el area autenticada.

Ejemplos reales:
- `app/(app)/dashboard/page.tsx`
- `app/(app)/alumnos/page.tsx`
- `app/(app)/grupos/page.tsx`
- `app/(app)/clases/page.tsx`
- `app/(app)/suscripciones/page.tsx`
- `app/(app)/settings/page.tsx`
- `app/(app)/billing/page.tsx`
- `app/(app)/help/page.tsx`

Loading UI:
- Hoy solo existe `app/(app)/alumnos/loading.tsx`
- El resto de `loading.tsx` se agregara cuando cada modulo se implemente

## Modelo de datos (resumen)

### `professors`
Perfil del profesor (tenant principal).

### `students`
Alumnos del profesor. Relacion 1:N con `professors`.

### `mp_accounts`
Cuenta de Mercado Pago conectada por profesor (multi-merchant).

### `plans`
Planes de cobro, con dos scopes:
- `saas_professor`
- `professor_student`

### `subscriptions`
Suscripciones para ambos scopes (SaaS y cobro profesor->alumno).

### `payments`
Eventos/pagos registrados para metricas y trazabilidad.

Para columnas, constraints, indices y policies exactas, ver `db.md`.

## Estado de sincronizacion

Este README describe:
- lo que existe hoy en codigo
- lo que esta placeholder y se construira luego
- el esquema real de datos tomando `db.md` como referencia

Si cambia la DB en Supabase, primero regenerar/actualizar `db.md` y luego actualizar este README.
