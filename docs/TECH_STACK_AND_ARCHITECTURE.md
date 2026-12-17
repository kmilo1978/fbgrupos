# Análisis Tecnológico y Arquitectura — FB AutoGruPost Pro (v5.0.5)

> **Clasificación de hallazgos:** Cada afirmación indica si fue **OBSERVADA** (evidencia directa en archivos o ejecución), **INFERIDA** (deducción técnica directa a partir de artefactos) o **DESCONOCIDA**.

---

## 1. Formato del ejecutable y empaquetado

| Aspecto | Hallazgo | Clasificación | Evidencia |
| :--- | :--- | :--- | :--- |
| Formato de distribución | Instalador NSIS de Windows (`electron-builder`) + ejecutable PE x64 (`FB AutoGruPost Pro.exe`, ~238.5 MB) | **OBSERVADO** | `Uninstall FB AutoGruPost Pro.exe`, `elevate.exe`, `fb-autogrupost-pro-desktop-updater` |
| Motor de escritorio | **Electron** con Chromium y V8 embebidos | **OBSERVADO** | `LICENSE.electron.txt`, `LICENSES.chromium.html`, `electron_wer.dll`, `v8_context_snapshot.bin` |
| Empaquetado de código | `resources\app.asar` (~1.94 MB) + `resources\app.asar.unpacked\` | **OBSERVADO** | `rea inspect-artifact` (`inspect-artifact.json`) |
| Compilador / Bundler | **Vite** (para interfaz web en `dist/assets/`) + `dist-electron/` (`main.js`, `preload.js`) | **OBSERVADO** | `dist/index.html`, `dist/assets/App-D3NI8QX7.js`, `index-9ZuQy2Mh.js`, `index-DbqU9iRV.css` |
| Uso de .NET | **No** (no utiliza CLR ni ensamblados administrados) | **OBSERVADO** | Estructura Electron pura en `app.asar` |
| Uso de Ghidra | **No requerido** para la lógica de negocio (código JS/Electron) | **OBSERVADO** | `rea doctor` + estructura `app.asar` |

---

## 2. Tecnología de interfaz y dependencias

| Aspecto | Hallazgo | Clasificación | Evidencia |
| :--- | :--- | :--- | :--- |
| Framework UI | **React** (bundle Vite con `jsx`, `useState`, etc.) + CSS utilitario (estilo Tailwind) | **OBSERVADO** | `App-D3NI8QX7.js`, `index-DbqU9iRV.css` |
| Tipografías incluidas | Inter, JetBrains Mono, Space Grotesk (`.woff2` locales) | **OBSERVADO** | `dist/assets/*.woff2` |
| Dependencias en `package.json` | `@capacitor/android`, `@capacitor/app`, `@capacitor/core`, `@capacitor/device`, `@capacitor/filesystem`, `@capacitor/preferences` | **OBSERVADO** | `package.json` (indica código base compartido o reutilizado desde Capacitor/móvil) |
| Ventana principal | `BrowserWindow` de `1320x840` (`minWidth: 1120`, `minHeight: 720`), `titleBarStyle: 'hidden'`, fondo `#050807` | **OBSERVADO** | `dist-electron/main.js` |
| Seguridad IPC | `contextBridge.exposeInMainWorld('api', ...)` en `preload.js` con canales explícitos | **OBSERVADO** | `dist-electron/preload.js` |

---

## 3. Persistencia, sesiones y automatización

| Aspecto | Hallazgo | Clasificación | Evidencia |
| :--- | :--- | :--- | :--- |
| Persistencia local | Archivo JSON `fewfeed-data.json` en `%APPDATA%\FB AutoGruPost Pro\` | **OBSERVADO** | `AppData\Roaming\FB AutoGruPost Pro\fewfeed-data.json` y `main.js` |
| Esquema de datos local | `campaigns`, `accounts`, `activeAccountId`, `lastAccountIds`, `groups`, `pages`, `history`, `scheduled`, `ai`, `settings`, `viral`, `draft` | **OBSERVADO** | Objeto por defecto en `dist-electron/main.js` |
| Sesiones de Facebook | Ventana secundaria `BrowserWindow` (`1180x820`) con particiones persistentes de Electron (`Partitions\facebook` y por cuenta) | **OBSERVADO** | `AppData\Roaming\FB AutoGruPost Pro\Partitions\facebook` y `main.js` |
| Mecanismo de publicación/extracción | Automatización DOM dentro de la ventana embebida de Facebook (scroll, lectura de grupos/páginas, pegado rápido, clic en botones) | **OBSERVADO** | Funciones `scrollToEnd`, `joinGroups`, `leaveGroups` en `main.js` |
| Proveedores de IA soportados | Endpoints compatibles con OpenAI (`Groq`, `OpenAI`, `OpenRouter`, `DeepSeek`, `Gemini`) configurados con API Key local | **OBSERVADO** | `App-D3NI8QX7.js` (`A_`) y pantalla *Inteligencia IA* (`screen_ia.png`) |
| Capacidades y limitaciones de REA | `inspect-artifact` funcionó completamente; `extract-artifact` falló por entrada desempaquetada de `@capacitor/android`; `recover-javascript-sources` requiere Linux x64 (`Wakaru`); `analyze-javascript-application` excede tiempo en bundles minificados grandes | **OBSERVADO** | Salidas de comandos `rea` en `fb-autogrupost-re/evidence/` |
