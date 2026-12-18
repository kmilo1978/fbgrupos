# Manual de Usuario — FBGrupos

Guía completa para aprender a usar cada pantalla, botón, switch y agente de **FBGrupos** paso a paso, sin conocimientos técnicos.

---

## 1. Dónde abrir el programa

Dentro de `C:\Users\Usuario\Documents\Fbgrupo\Ejecutables\` tienes dos opciones:

| Archivo | Uso |
| :--- | :--- |
| **`FBGrupos Setup 1.0.0.exe`** | **Instalador (recomendado).** Se ejecuta una sola vez para instalar el programa y crear accesos directos en Windows. |
| **`FBGrupos Portable\FBGrupos.exe`** | **Versión portable.** Se abre directo sin instalar (no saques `FBGrupos.exe` de esa carpeta). |

Tus cuentas, grupos, campañas, programaciones, oportunidades e historial se guardan automáticamente en tu computador.

---

## 2. Flujo rápido para empezar (Primeros 5 minutos)

1. Ve a **Inteligencia IA** y guarda tu API Key (opcional, solo si quieres variaciones y agentes con IA).
2. Ve a **Cuentas** → pulsa **`Entrar a Facebook`** e inicia sesión una sola vez (la sesión queda guardada).
3. Ve a **Grupos** o **Fanpages** y agrega tus destinos.
4. Ve a **Publicar**, redacta tu mensaje, revisa el **Guardián Anti-Spam** y pulsa **`Lanzar ahora`** (o **`Simular envío`** si primero quieres ensayar).

---

## 3. Guía completa por sección

### 3.1 `Panel`
- **Saludo dinámico:** Cambia automáticamente según la hora del día.
- **Botones rápidos:** **`Nueva publicación`** (va a `Publicar`) y **`Programador`** (va a `Programador`).
- **4 indicadores:** *Publicaciones exitosas*, *Tasa de éxito*, *Grupos importados* y *Fanpages*.
- **Gráfico últimos 14 días:** Muestra cuántas publicaciones reales completaste por día (las simulaciones no cuentan).
- **Primeros pasos:** Lista interactiva que te lleva directo a conectar cuenta, importar grupos y lanzar tu primera campaña.
- **Estado del sistema:** Resumen en vivo de cuentas conectadas, proveedor IA, Modo viral y tareas programadas.

### 3.2 `Publicar`
- **Selector `Grupos` / `Fanpages`:** Define el tipo de destino de la tanda.
- **Editor de mensaje:**
  - Soporta saltos de línea, emojis y **Spintax** (`{Hola|Buenas|Qué tal}`): cada destino recibe una combinación distinta.
  - Botón **`Mejorar con IA`**: reescribe tu borrador actual en 1 clic.
  - Switch **`Variación única con IA por destino`**: genera una redacción distinta para cada grupo/página antes de enviarla.
- **Enlaces:**
  - **Enlace principal (opcional):** Tu URL principal.
  - **Switch `Incluir enlace aleatoriamente`:** Alterna al azar en cuáles grupos se añade enlace y en cuáles se publica solo texto (ayuda a evitar filtros de spam).
  - **Enlaces personalizados adicionales:** Pega una URL por línea para rotarlas entre destinos.
- **Guardián Anti-Spam (en vivo):**
  - Muestra puntaje `0–100` y riesgo (`Bajo / Medio / Alto`).
  - Reconoce automáticamente si activaste **`Variación única con IA`**, enlaces múltiples o enlace aleatorio.
  - Botón **`Limpiar formato básico`**: corrige exceso de mayúsculas y signos repetidos (`!!!`).
- **Imágenes y videos:** Botón **`Elegir archivos`** (`JPG, PNG, GIF, WEBP, MP4, MOV`) con **miniaturas reales** para las imágenes.
- **Destinos, Cuentas y Orden de cola:**
  - Selecciona destinos y cuentas.
  - Si eliges 2+ cuentas, aparece el switch **`Rotación multi-cuenta`** (alterna destinos entre cuentas).
  - Con **`↑ / ↓`** puedes reordenar la cola antes de lanzar.
- **Controles de envío y aleatoriedad:**
  - **Pausa entre publicaciones (seg):** Tiempo base entre un destino y el siguiente.
  - **Switch `Orden aleatorio de destinos`:** Baraja el orden de los grupos.
  - **Switch `Pausa aleatoria (±30%)`:** Varía la pausa para evitar intervalos fijos.
  - **Switch `Modo prueba (sin publicar)`:**
    - **Apagado (por defecto):** Botón verde **`Lanzar ahora`**. En Fanpages con `Graph API` publica directo; en Grupos copia el texto al portapapeles (`Ctrl+V`) y muestra el cuadro de **Confirmación asistida** con **`Abrir en ventana de Facebook`**, **`Publicado`**, **`Pendiente de admin`** y **`Omitir`**.
    - **Encendido:** Botón ámbar **`Simular envío (Modo prueba)`**. Al terminar muestra un aviso indicando que fue una versión simulada y el botón **`Enviar de verdad ahora`** para lanzar la tanda real con 1 clic.
- **Botones adicionales:**
  - **`Programar para después`:** Incluye atajos rápidos (**`En 1 hora`**, **`Hoy 8 p. m.`**, **`Mañana 9 a. m.`**, **`Mañana 8 p. m.`**) y opción **`Repetir cada día`**.
  - **`Guardar como campaña`:** Guarda todo el borrador para reutilizarlo en **Campañas**.

### 3.3 `Campañas`
- Guarda, busca, renombra, duplica, elimina, exporta e importa campañas en formato JSON.
- Botón **`Usar en editor`**: carga esa campaña directamente en **Publicar**.

### 3.4 `Cuentas`
- **Sin límite de cuentas:** Usa el botón superior o la tarjeta punteada **`Agregar otra cuenta`**.
- **Sesión persistente:** Al iniciar sesión una vez con **`Entrar a Facebook`**, Chromium guarda las cookies en una partición independiente por cuenta (`persist:fb_<id>`), así que no tienes que volver a escribir tu contraseña.
- **Accesos por cuenta:** Los cuadros **`Grupos →`** y **`Fanpages →`** activan esa cuenta y te llevan directo a sus destinos.
- **Escudo de Cuotas Meta One y Salud de Cuenta:**
  - Configura por cuenta el **Plan Meta One**: `Sin Meta One (2/mes)`, `Meta One / Custom` (límite editable, ej. `8/mes`) o `Ilimitado`.
  - Configura la **Antigüedad**: `Nueva (<6m · 15/día)`, `Media (6–12m · 40/día)` o `Antigua (+1a · 80/día)`.
  - Muestra contadores en vivo de **`Enlaces externos (mes)`** y **`Publicaciones hoy`**. Cuando se alcanza la cuota mensual, **Publicar** omite automáticamente los enlaces externos (no descuenta enlaces de **WhatsApp, Instagram ni Threads**).
- **Botón `API`:** Permite conectar un token oficial de **Meta Graph API** para importar y publicar automáticamente en tus **Fanpages**.

### 3.5 `Grupos`
- **Barra de búsqueda y captura:** **`Mis Grupos en FB`** / **`Buscar en Facebook`** y **`Capturar grupo abierto`** para guardar el grupo que estás viendo.
- **Modos `Manual` / `Semi-automático` / `Automático`:**
  - **Manual:** Pegar enlace, **`Importar lista / CSV`** o capturar grupo abierto.
  - **Semi-automático:** Genera búsquedas relacionadas desde un tema y te deja escanear los grupos visibles de Facebook (**`Escanear grupos visibles en FB`**) para agregarlos en lote.
  - **Automático:** Rota búsquedas relacionadas y ofrece **`Seleccionar al azar`** para marcar `N` grupos aleatorios de tu lista.
- **Nichos y exportación:** Etiqueta cada grupo con un **Nicho**, filtra con 1 clic por nicho y usa **`Exportar CSV`**.

### 3.6 `Fanpages`
- Incluye **`Mis Fanpages en FB`**, **`Importar vía API`** (si conectaste tu token de Meta), importación/exportación CSV y filtros por nicho.
- **Modo viral (24/7):** Selecciona varias imágenes, escribe el texto acompañante, elige el intervalo en minutos y pulsa **`Iniciar modo viral`** (rota las imágenes mientras la app esté abierta).

### 3.7 `Programador`
- Muestra todas tus publicaciones programadas (únicas o diarias) con fecha, hora y estado.
- Evalúa tareas cada 15 segundos mientras **FBGrupos** esté abierto (aunque esté minimizado).

### 3.8 `Crecimiento`
- **Switch `Modo seguro` (activado por defecto):** Limita la tanda a **máx. 25 grupos** y fija una pausa mínima de **45 segundos**.
- **Cola de solicitudes de unión:**
  1. **`1. Buscar grupos en FB`**
  2. **`2. Escanear y armar cola de unión`** (arma la cola solo con grupos nuevos fuera de tu lista)
  3. **`Solicitud enviada + Guardar grupo`** (guarda en Mis Grupos, registra en Actividad y abre el siguiente tras la pausa).
- **Plantillas de respuestas de ingreso:** Guarda tus respuestas frecuentes y cópialas en 1 clic.
- **Asistente IA para ingreso y comentarios (manual):** Pega preguntas de ingreso o un post y la IA redacta respuestas listas para copiar.

### 3.9 `Oportunidades IA`
- Selector **`Posts`** / **`Grupos`**.
- **Búsquedas aleatorias:** Guarda palabras clave y pulsa **`Búsqueda aleatoria en FB`**.
- **Analizador con filtro de mínimo de comentarios:** Pega el texto de la publicación y sus comentarios (o captura la URL abierta), activa o apaga el switch **`Incluir enlace UTM`** y genera un borrador clasificado por intención (`Alta / Media / Baja / Ruido`).
- **Cola de aprobación:** Revisa, edita, pulsa **`Aprobar y copiar`** (o **`Abrir en Facebook`**) o **`Descartar`**.
- **Agente de Seguimiento (Follow-up):** Encuentra oportunidades aprobadas (todas, `+24h` o `+48h`) y genera mensajes cortos de seguimiento.

### 3.10 `Inteligencia IA`
- Compatible con **`Groq`**, **`OpenAI`**, **`OpenRouter`**, **`DeepSeek`**, **`Gemini`** o endpoint personalizado compatible con OpenAI.
- Incluye **`Cargar modelos de mi cuenta`**, **`Probar conexión`** y **`Guardar cambios`**. La API Key se guarda solo en tu equipo.

### 3.11 `Actividad`
- Pestañas **`Historial`** (solo envíos) y **`Registro`** (todo el sistema).
- Filtros por estado: **`Todos`**, **`Publicados`**, **`Pendiente de admin`**, **`Fallidos`**.
- Botón **`Analista IA`:** Muestra mejores horarios, tasa de éxito por nicho y recomendaciones accionables.

### 3.12 `Anuncios Meta` (Biblioteca de Anuncios)
- **Modos de búsqueda:** **`Palabra clave`**, **`Frase exacta`** o **`Anunciante / Página`** (con campo opcional para ID numérico de Fanpage).
- **Variables de búsqueda:** País, Estado (*Activos / Inactivos / Todos*), Tipo de anuncio (incluye **`Personalizado…`**), Formato/Medio (*Imágenes / Videos / Memes / Solo texto*), Idioma, Rango de fechas (*Desde / Hasta*), Orden (*Más relevantes / Más impresiones*) y Plataformas (*Facebook / Instagram / Audience Network / Messenger*).
- **Favoritos:** Botón **`Guardar en favoritos`** para guardar búsquedas en SQLite con botones **`Abrir`**, **`Copiar`** y eliminar.
- **Analizador de copy con IA:** Pega un anuncio de referencia para desarmar su estructura y generar **3 variaciones originales con Spintax** con botón **`Usar en Publicar`**.

### 3.13 `Threads`
- **Redactor y optimizador IA:** Convierte textos largos en hilos conversacionales (`<= 500` caracteres por parte) y valida en vivo el límite oficial de **5 enlaces por post**.
- **Buscador de temas y GIFs:** Abre búsquedas por tema en **Threads** y búsquedas de GIF en **GIPHY**.
- **Publicación:** Publica directo con **Meta Threads API oficial** (`Threads User ID` + `Access Token` + `topic_tag` + URL pública de imagen/video) o con **`Copiar y abrir Threads`**.

### 3.14 `Ajustes`
- Switches animados para guía visual en flujo asistido, notificación al finalizar y sonidos.
- **Autodiagnóstico del sistema (`Ejecutar diagnóstico`):** Verifica SQLite, cuentas activas e Inteligencia IA.
- **Manual de Usuario (`Abrir manual`):** Visor integrado con esta guía completa dentro de la aplicación.

### 3.15 Burbuja de `Asistente FBGrupos`
- Botón circular compacto en la esquina inferior derecha disponible desde cualquier pantalla (con **`×`** para ocultarla si no la necesitas).
- **Con API Key:** Responde con IA usando este manual y el estado actual de tus cuentas/grupos/campañas.
- **Sin API Key:** Responde al instante en **modo local gratuito** con respuestas clave del manual y botones de preguntas rápidas.

---

## 4. Errores comunes y solución rápida

| Problema | Causa probable | Solución |
| :--- | :--- | :--- |
| *“Dijo que envió pero no salió en Facebook”* | Tenías encendido **`Modo prueba`**. | Apaga el switch **`Modo prueba`** o pulsa **`Enviar de verdad ahora`** tras simular. |
| *“Error en Asistente IA o variación IA”* | No hay API Key guardada o el modelo es inválido. | Ve a **Inteligencia IA**, pega tu clave, pulsa **`Probar conexión`** y **`Guardar cambios`**. |
| *“No aparece ningún grupo al escanear”* | No tenías abierta una búsqueda de grupos en Facebook. | Pulsa primero **`1. Buscar grupos en FB`**, espera a que carguen los resultados y luego escanea. |
| *“No se ejecuta una publicación programada”* | La app estaba cerrada a esa hora. | Deja **FBGrupos** abierto (puede estar minimizado). |
