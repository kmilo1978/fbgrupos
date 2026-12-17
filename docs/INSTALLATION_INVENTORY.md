# Inventario de Instalación — FB AutoGruPost Pro

> **Fecha de inspección:** 2026-12-17  
> **Estado:** Solo lectura (instalación original intacta; sin lectura de credenciales, cookies ni tokens).

---

## 1. Entorno del sistema y herramientas de análisis

| Componente | Valor observado |
| :--- | :--- |
| Sistema operativo | Windows (`Microsoft Windows NT 10.0.26300.0`) |
| Arquitectura | X64 (`x86_64`) |
| PowerShell | 5.1 (Build 26100.10248) |
| Node.js | `v24.14.0` |
| npm | `11.9.0` |
| REA CLI (`rea`) | `6.3.0` (`C:\Users\Usuario\AppData\Roaming\npm\rea.ps1`) |
| Servidor MCP REA | Activo y conectado (`binary_session` operativo) |
| Ghidra | No configurado (`GHIDRA_INSTALL_DIR` no definido; Java JRE `1.8.0_421`, requiere JDK 21+ si se usara para análisis nativo) |
| Python | `3.12` (`C:\Program Files\Python312\python.exe`) |
| .NET SDK/Runtime | `C:\Program Files\dotnet\dotnet.exe` |

> **Nota sobre Ghidra:** Al tratarse de una aplicación **Electron** (JavaScript/HTML/CSS empaquetado en `app.asar`), el proveedor adecuado en REA es `rea-javascript-application` (`analyze_javascript_application`, `trace_application_feature`, `list_electron_targets`, `inspect_electron_page`), por lo que no se requiere decompilación nativa con Ghidra para analizar la lógica principal.

---

## 2. Ubicaciones de la instalación encontradas

Solo se detectó **una** instalación activa en el equipo:

| Tipo | Ruta |
| :--- | :--- |
| Acceso directo (Menú Inicio) | `C:\Users\Usuario\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\FB AutoGruPost Pro.lnk` |
| Acceso directo (Escritorio) | `C:\Users\Usuario\Desktop\FB AutoGruPost Pro.lnk` |
| Carpeta de instalación | `C:\Users\Usuario\AppData\Local\Programs\FB AutoGruPost Pro` |
| Ejecutable principal | `C:\Users\Usuario\AppData\Local\Programs\FB AutoGruPost Pro\FB AutoGruPost Pro.exe` |
| Desinstalador | `C:\Users\Usuario\AppData\Local\Programs\FB AutoGruPost Pro\Uninstall FB AutoGruPost Pro.exe` |
| Caché del actualizador | `C:\Users\Usuario\AppData\Local\fb-autogrupost-pro-desktop-updater` |
| Datos de usuario (AppData) | `C:\Users\Usuario\AppData\Roaming\FB AutoGruPost Pro` |

---

## 3. Metadatos del ejecutable principal

| Campo | Valor |
| :--- | :--- |
| Archivo | `FB AutoGruPost Pro.exe` |
| Tamaño | `250,133,504` bytes (~238.5 MB) |
| Fecha de modificación | `2026-12-06 16:40:20` |
| `ProductName` | `FB AutoGruPost Pro` |
| `FileDescription` | `FB AutoGruPost Pro` |
| `FileVersion` | `5.0.5` |
| `ProductVersion` | `5.0.5.0` |
| `CompanyName` | `Alcanzia` |

---

## 4. Estructura de archivos relevantes

### 4.1 Directorio de instalación (`...\FB AutoGruPost Pro\`)

- **Binarios y librerías de Electron / Chromium:**
  - `FB AutoGruPost Pro.exe`
  - `electron_wer.dll`, `ffmpeg.dll`, `d3dcompiler_47.dll`, `dxcompiler.dll`, `vk_swiftshader.dll`, `vulkan-1.dll`
  - `icudtl.dat`, `resources.pak`, `chrome_100_percent.pak`, `chrome_200_percent.pak`, `snapshot_blob.bin`, `v8_context_snapshot.bin`
  - `locales\`, `LICENSE.electron.txt`, `LICENSES.chromium.html`
- **Recursos de la aplicación (`resources\`):**
  - `app.asar` (`1,938,878` bytes) — Código fuente/empaquetado principal de la aplicación.
  - `app.asar.unpacked\` — Módulos desempaquetados (`node_modules\@capacitor\android`, `app`, `device`, `filesystem`, `preferences`, etc.).
  - `elevate.exe` (`107,520` bytes) — Utilidad estándar de `electron-builder` para elevación en actualizaciones.
  - `icon.png` (`65,340` bytes).

### 4.2 Directorio de datos (`AppData\Roaming\FB AutoGruPost Pro\`)

- **Caché y almacenamiento de Chromium/Electron:** `Cache`, `Code Cache`, `Local Storage\leveldb`, `Network`, `GPUCache`, `DawnGraphiteCache`, `DawnWebGPUCache`, `Shared Dictionary`, `blob_storage`, `DIPS`.
- **Particiones de sesión:** `Partitions\facebook\` (sesión embebida/webview de Facebook; no inspeccionada por contener datos de sesión).
- **Archivo de datos local:** `fewfeed-data.json` (archivo de configuración/estado de la aplicación; no leído para evitar exposición de tokens o datos personales).
- **Bases de datos auxiliares de Chromium:** `declarative_performance_observer.db`, `Local State`, `Preferences`, `lockfile`.
