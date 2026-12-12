# Guía para conectar DulceFit a tu Google Sheet centralizado (máx. 6 amigos)

La base de datos vive **100% en tu propia cuenta de Google** (un único Google Sheet centralizado).  
Tus amigos **no ven ni configuran** enlaces de Google Sheets desde la app: simplemente entran a la URL web de DulceFit con su usuario y contraseña privada.

---

## Paso 1: Crear tu Google Sheet privado
1. Entra a [Google Sheets](https://sheets.google.com) con **tu** cuenta de Google y crea una hoja en blanco (por ejemplo: `DulceFit - Base Central`).
2. Ve a **Extensiones → Apps Script**.
3. Borra el código inicial y pega **todo el contenido** de [`google-apps-script/Code.gs`](./google-apps-script/Code.gs).
4. Guarda (`Ctrl + S`) con el nombre `DulceFit API`.

---

## Paso 2: Inicializar las 7 pestañas y crear los usuarios (máx. 6)
1. Vuelve a tu **Google Sheet** y recarga la página (`F5`).
2. En el menú superior aparecerá **`⚡ DulceFit`**.
3. Haz clic en **`⚡ DulceFit → 1. Inicializar / Verificar hojas`** y autoriza los permisos la primera vez.
4. Se crearán las 7 pestañas del sistema:
   - `Usuarios` (máximo 6 amigos, contraseñas SHA-256 + salt)
   - `Sesiones` (tokens privados)
   - `Comidas`
   - `Mediciones` (peso y % grasa)
   - `Alimentos_Personalizados`
   - `Rutinas` (plantillas de entrenamiento)
   - `Entrenamientos` (sesiones, series, pesos y volumen)
5. Para dar de alta a cada amigo (hasta 6), usa **`⚡ DulceFit → 2. Agregar amigo (máx. 6)`**.

---

## Paso 3: Publicar el Apps Script como Web App
1. En el editor de **Apps Script**, haz clic en **Implementar → Nueva implementación**.
2. Tipo: **Aplicación web**.
3. Configura:
   - **Ejecutar como:** `Yo (tu correo)`
   - **Quién tiene acceso:** `Cualquier persona` *(requerido para que la web móvil envíe peticiones; cada acción exige token privado y aísla los datos por `user_id`)*.
4. Copia la **URL de la aplicación web** (termina en `/exec`).

---

## Paso 4: Conectar de forma invisible en tu despliegue (solo tú)
La URL queda fija en la compilación del frontend, sin mostrarse ni poderse editar en la interfaz de los usuarios:

- **En local:** crea un archivo `.env` en la raíz del proyecto:
  ```env
  VITE_APPS_SCRIPT_URL=https://script.google.com/macros/s/TU_ID_AQUI/exec
  ```
- **En Vercel / Netlify / Cloudflare Pages (gratis):** agrega `VITE_APPS_SCRIPT_URL` en las **Environment Variables** del proyecto antes de desplegar.

Luego solo compartes el enlace de tu web app + el usuario/PIN a tus 5 amigos.

---

## Paso 5: Instalar como App en el celular (PWA)
- **Android (Chrome):** abre la web → menú `⋮` → **"Instalar aplicación"**.
- **iPhone (Safari):** abre la web → botón **Compartir** → **"Agregar a inicio"**.
