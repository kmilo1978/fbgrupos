# FBGrupos

Aplicación de escritorio independiente para gestión y programación de publicaciones en grupos y fanpages de Facebook, construida con **Electron + React + TypeScript + Tailwind CSS + SQLite (`sql.js`)**.

> **Principio de cumplimiento:** Toda integración con Facebook utiliza mecanismos oficiales permitidos por Meta (Graph API para Fanpages) y flujos asistidos con confirmación explícita del usuario para acciones en grupos.

---

## Instalación y ejecución en Windows

### Requisitos
- Node.js 20+ y npm 10+

### Pasos
```bash
git clone https://github.com/kmilo1978/fbgrupos.git
cd fbgrupos
npm install
npm run build
```

### Comandos principales
- `npm run electron:dev` — Ejecuta la aplicación de escritorio en modo desarrollo.
- `npm test` — Ejecuta la suite de pruebas (`vitest run`).
- `npm run build` — Compila frontend (`vite build`) y proceso principal Electron (`tsc -p tsconfig.electron.json`).
- `npm run package:win` — Genera el instalador de Windows (NSIS) en `release/`.

---

## Documentación incluida

- [Arquitectura y Plan SaaS](docs/ARCHITECTURE.md) — Stack, esquema SQLite y plan de evolución a PostgreSQL/Supabase.
- [Matriz de Paridad Funcional (`FEATURE_PARITY.md`)](docs/FEATURE_PARITY.md) — Estado de las 15 funcionalidades (`F-01` a `F-15`) y pruebas de aceptación.
- [Inventario de Instalación](docs/INSTALLATION_INVENTORY.md) — Inventario de referencia del análisis inicial.
- [Tecnología y Arquitectura Original](docs/TECH_STACK_AND_ARCHITECTURE.md) — Hallazgos clasificados del análisis estático y visual.
