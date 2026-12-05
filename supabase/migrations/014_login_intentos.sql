-- Intentos fallidos de login del admin, por huella de IP (hash, no la IP en claro).
-- Sirve para limitar la fuerza bruta aunque Vercel levante varias instancias.
-- RLS activado y SIN políticas: solo la clave service_role (servidor) puede leer o escribir.
create table if not exists login_intentos (
  huella text primary key,
  fallos int not null default 0,
  desde timestamptz not null default now()
);

alter table login_intentos enable row level security;
