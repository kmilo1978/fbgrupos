# Arquitectura del Sistema — fbgrupos

## 1. Decisiones tecnológicas

| Capa | Tecnología | Justificación |
| :--- | :--- | :--- |
| **Escritorio** | Electron + TypeScript | Paridad nativa con ventanas múltiples en Windows, `contextBridge` seguro y empaquetado sencillo con `electron-builder`. |
| **Frontend** | React 18 + TypeScript + Vite + Tailwind CSS | Renderizado rápido, tipado estricto y diseño modular por pantalla. |
| **Backend local** | Proceso principal Electron (Node.js) | Gestiona cola de trabajos, programador (`tick` cada 15s), rotación viral, cliente HTTP IA, Graph API de Meta y acceso a archivos. |
| **Base de datos local** | SQLite (`sql.js` persistido en disco) | SQLite real sin compilación nativa C++ en Windows; migración directa de esquema a PostgreSQL/Supabase. |
| **Integración Facebook** | Meta Graph API (Fanpages) + Flujos Asistidos (Grupos) | Cumple políticas de Meta: publicaciones en Páginas vía API oficial y flujos asistidos paso a paso con confirmación del usuario para Grupos. |
| **Pruebas** | Vitest + Playwright | Pruebas unitarias de motores (Spintax, SQLite, Programador, Campañas) y pruebas E2E de interfaz. |

---

## 2. Esquema de Base de Datos (SQLite -> PostgreSQL/Supabase)

```sql
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  auth_mode TEXT NOT NULL DEFAULT 'assisted', -- 'graph_api' | 'assisted'
  page_access_token_enc TEXT,
  status TEXT NOT NULL DEFAULT 'disconnected', -- 'connected' | 'disconnected'
  created_at INTEGER NOT NULL
);

CREATE TABLE destinations (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  kind TEXT NOT NULL, -- 'group' | 'page'
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  external_id TEXT,
  member_count INTEGER,
  posts_per_day INTEGER,
  selected INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE TABLE campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  link TEXT DEFAULT '',
  comment_text TEXT DEFAULT '',
  media_json TEXT NOT NULL DEFAULT '[]',
  destination_kind TEXT NOT NULL DEFAULT 'group',
  destination_ids_json TEXT NOT NULL DEFAULT '[]',
  account_ids_json TEXT NOT NULL DEFAULT '[]',
  delay_seconds INTEGER NOT NULL DEFAULT 60,
  parallel_accounts INTEGER NOT NULL DEFAULT 0,
  use_ai INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE scheduled_jobs (
  id TEXT PRIMARY KEY,
  campaign_id TEXT,
  title TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  run_at INTEGER NOT NULL,
  repeat_daily INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'running' | 'completed' | 'cancelled'
  created_at INTEGER NOT NULL
);

CREATE TABLE viral_configs (
  id TEXT PRIMARY KEY,
  active INTEGER NOT NULL DEFAULT 0,
  images_json TEXT NOT NULL DEFAULT '[]',
  caption TEXT DEFAULT '',
  comment_text TEXT DEFAULT '',
  page_ids_json TEXT NOT NULL DEFAULT '[]',
  interval_minutes INTEGER NOT NULL DEFAULT 30,
  current_image_index INTEGER NOT NULL DEFAULT 0,
  next_run_at INTEGER
);

CREATE TABLE activity_logs (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL, -- 'publish' | 'viral' | 'growth' | 'schedule' | 'system'
  status TEXT NOT NULL, -- 'success' | 'error' | 'info' | 'warn'
  destination_name TEXT,
  account_name TEXT,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL
);
```

---

## 3. Plan de evolución a plataforma SaaS (PostgreSQL / Supabase)

1. **Autenticación y Multi-tenancy:** Añadir columna `user_id UUID REFERENCES auth.users(id)` y políticas **Row Level Security (RLS)** en Supabase en todas las tablas (`accounts`, `destinations`, `campaigns`, `scheduled_jobs`, `viral_configs`, `activity_logs`, `settings`).
2. **Almacenamiento Multimedia:** Migrar rutas locales de `media_json` a buckets privados de **Supabase Storage** con URLs firmadas.
3. **Cola y Programador en la Nube:** Reemplazar el `setInterval` local de 15s por **Supabase Edge Functions + pg_cron** o **BullMQ / Redis** para ejecutar publicaciones programadas en Fanpages incluso con el computador apagado.
4. **Cifrado de Tokens:** Usar **Supabase Vault** o KMS para tokens OAuth de Meta Graph API.
5. **Facturación y Planes:** Integrar Stripe / MercadoPago para planes por número de cuentas, campañas programadas y cuota de IA.
