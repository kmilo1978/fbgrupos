# FBGrupos

Aplicación de escritorio independiente para gestión y programación de publicaciones en grupos y fanpages de Facebook, construida con **Electron + React + TypeScript + Tailwind CSS + SQLite (`sql.js`)**.

> **Principio de cumplimiento:** Toda integración con Facebook utiliza mecanismos oficiales permitidos por Meta (Graph API para Fanpages) y flujos asistidos con confirmación explícita del usuario para acciones en grupos.

---

## Instalación y ejecución en Windows

### Ejecutables listos (sin compilar)
Dentro de `Ejecutables/` encontrarás:
- **`FBGrupos Setup 1.0.0.exe`** — Instalador de Windows (se ejecuta una sola vez).
- **`FBGrupos Portable\FBGrupos.exe`** — Versión portable lista para abrir.
- **`MANUAL_DE_USUARIO.md`** — Guía completa paso a paso.

### Desde código fuente
```bash
git clone https://github.com/kmilo1978/fbgrupos.git
cd fbgrupos
npm install
npm test        # 13/13 pruebas unitarias e integración
npm run build   # Compila frontend + proceso principal Electron
npm run package:win
```

---

## Características principales

- **13 pantallas funcionales:** `Panel`, `Publicar`, `Campañas`, `Cuentas`, `Grupos`, `Fanpages` (con `Modo viral 24/7`), `Programador`, `Crecimiento`, `Oportunidades IA`, `Anuncios Meta`, `Inteligencia IA`, `Actividad` y `Ajustes`.
- **Agentes y protección de cuenta:** **Guardián Anti-Spam** (reconoce IA activa y rotación de enlaces), **Analista de Horarios y Nichos**, **Agente de Seguimiento (Follow-up)**, **Escudo de Cuotas Meta One** (contador mensual de enlaces externos que respeta WhatsApp/Instagram/Threads) y **Modo seguro** en Crecimiento.
- **Ayuda integrada:** **Manual de Usuario** dentro de **Ajustes** y burbuja compacta **`Asistente FBGrupos`** (modo local + IA).

---

## Documentación incluida

- [Manual de Usuario (`MANUAL_DE_USUARIO.md`)](docs/MANUAL_DE_USUARIO.md) — Guía completa para operar todas las secciones y agentes.
- [Matriz de Paridad Funcional (`FEATURE_PARITY.md`)](docs/FEATURE_PARITY.md) — Estado de las funcionalidades (`F-01` a `F-23`, **13/13 pruebas aprobadas**).
- [Arquitectura y Plan SaaS (`ARCHITECTURE.md`)](docs/ARCHITECTURE.md) — Stack, esquema SQLite y evolución a PostgreSQL/Supabase.
- [Inventario de Instalación](docs/INSTALLATION_INVENTORY.md) — Inventario de referencia del análisis inicial.
- [Tecnología y Arquitectura Original](docs/TECH_STACK_AND_ARCHITECTURE.md) — Hallazgos del análisis estático y visual.
