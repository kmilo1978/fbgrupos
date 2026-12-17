# fbgrupos

Aplicación de escritorio independiente para gestión y programación de publicaciones en grupos y fanpages de Facebook, diseñada a partir del análisis funcional limpio (clean-room) de **FB AutoGruPost Pro (v5.0.5)**.

> **Principio de cumplimiento:** Toda integración con Facebook utiliza mecanismos oficiales permitidos por Meta (Graph API para Fanpages) y flujos asistidos con confirmación explícita del usuario para acciones en grupos. No se copian activos gráficos ni código propietario.

---

## Documentación de Ingeniería Inversa Funcional

- [Inventario de Instalación](docs/INSTALLATION_INVENTORY.md) — Entorno, ubicación del programa, metadatos y estructura de archivos.
- [Tecnología y Arquitectura Original](docs/TECH_STACK_AND_ARCHITECTURE.md) — Stack detectado (Electron + Vite + React), persistencia, sesiones y capacidades/limitaciones de REA.
- [Matriz de Paridad Funcional (`FEATURE_PARITY.md`)](docs/FEATURE_PARITY.md) — Las 15 funcionalidades identificadas (`F-01` a `F-15`), entradas, salidas, dependencias y pruebas de aceptación.

---

## Roadmap del Proyecto

1. **Etapas 1–6 (Completadas):** Preparación de entorno, inventario, análisis tecnológico con REA, captura visual de las 11 pantallas y matriz funcional.
2. **Etapa 7 (Siguiente):** Diseño de arquitectura independiente (Electron + React + TypeScript + SQLite + Node.js) y esquema de base de datos listo para evolución a SaaS (PostgreSQL/Supabase).
3. **Etapa 8:** Implementación modular completa de los 15 módulos identificados.
4. **Etapa 9:** Validación automatizada con datos de demostración y actualización de `FEATURE_PARITY.md`.
5. **Etapa 10:** Empaquetado instalable para Windows, reporte de pruebas y guía de instalación.
