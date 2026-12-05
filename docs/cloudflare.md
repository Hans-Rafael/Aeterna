# Cloudflare para Aeterna (guía paso a paso)

Esta guía es para poner **Cloudflare (plan Free)** delante del sitio, que está en **Vercel**.
Cloudflare no lee archivos del repositorio para este caso: todo se configura en los paneles de
Cloudflare, Vercel y Mercado Pago. Lo único que vive en el repo es la variable
`TRUST_CLOUDFLARE_IP` (ver paso 10).

> Los nombres de menús de Cloudflare cambian de vez en cuando. Si algo no aparece con el nombre
> exacto, buscalo con la lupa del panel. Los límites del plan Free (cantidad de reglas) también
> cambian: verificalos en el panel antes de planear.

## Leyenda de riesgo

- **[SEGURO]**: no afecta al sitio si te equivocás; se deshace fácil.
- **[CUIDADO]**: puede causar un problema visible, pero se revierte rápido.
- **[PUEDE ROMPER EL SITIO]**: un error deja el sitio inaccesible, sin pagos o sin acceso al admin.

## Antes de empezar

1. **Necesitás un dominio propio** (ej. `aeterna.com.ar`). Cloudflare no puede ponerse delante de
   `aeterna-kappa-nine.vercel.app`: ese dominio es de Vercel, no tuyo. Si todavía no tenés dominio,
   los pasos 1 a 8 no se pueden hacer; sí valen los de Turnstile (9) y Mercado Pago (11).
2. Anotá dónde está registrado el dominio (NIC Argentina para `.com.ar`, u otro registrador) y
   tené a mano el acceso.
3. Si usás correo con ese dominio (Gmail, Zoho, etc.), anotá todos los registros **MX** y **TXT**
   actuales. Si se pierden al cambiar de DNS, el correo deja de llegar.
4. Sacá una captura de los registros DNS actuales como respaldo.

---

## Lista de pasos en orden

### 1. Crear la cuenta y agregar el dominio — [SEGURO]

- cloudflare.com → crear cuenta → **Add a domain** → escribí tu dominio → plan **Free**.
- Cloudflare importa los registros DNS que encuentra. **Compará con tu captura**: tienen que estar
  todos los MX y TXT del correo. Agregá a mano los que falten.
- Todavía no cambia nada en tu sitio.

### 2. Revisar DNSSEC en el registrador — [PUEDE ROMPER EL SITIO]

- Si el dominio tiene **DNSSEC activado** en el registrador, **desactivalo antes** de cambiar los
  nameservers (paso 4). Si no, los resolvers rechazan el dominio y el sitio "desaparece".
- Cuando Cloudflare esté activo (paso 5) podés volver a activar DNSSEC desde Cloudflare
  (DNS → Settings → DNSSEC) y cargar el registro DS en el registrador.

### 3. Conectar el dominio a Vercel, con las nubes en gris — [CUIDADO]

- Vercel → tu proyecto → **Settings → Domains → Add** → tu dominio (y `www`).
- Vercel te muestra los registros a crear (un A para el dominio raíz y un CNAME para `www`; **usá
  los valores que te muestre Vercel**, pueden variar).
- En Cloudflare → **DNS → Records**, creá esos registros con la nube **gris ("DNS only")**.
- Esperá a que Vercel marque el dominio como **válido** y emita el certificado.
- Dejalos en gris por ahora: pasar a naranja antes de tener certificado puede hacer fallar la
  emisión.

### 4. Cambiar los nameservers en el registrador — [PUEDE ROMPER EL SITIO]

- Cloudflare te da dos nameservers (tipo `xxx.ns.cloudflare.com`).
- Entrá al registrador (en NIC Argentina: tu dominio → Delegación / Servidores DNS) y reemplazá los
  nameservers por esos dos. **Borrá los anteriores**, no dejes mezclados.
- Si algún registro quedó mal en el paso 1, ahora se nota: sitio caído o correo sin llegar.
- La propagación puede tardar de minutos a 24-48 horas. Mientras tanto el sitio puede responder
  desde el DNS viejo o el nuevo.
- **Reversión:** volver a poner los nameservers anteriores en el registrador.

### 5. Esperar a que figure "Active" — [SEGURO]

- Cloudflare avisa por mail cuando el dominio está activo. No sigas hasta entonces.
- Comprobá que `https://tudominio` abre el sitio y que el login de `/admin` funciona.

### 6. SSL/TLS en modo "Full (strict)" — [PUEDE ROMPER EL SITIO]

- Cloudflare → **SSL/TLS → Overview** → elegir **Full (strict)**.
- Hacelo **antes** de encender el proxy (paso 7).
- **Nunca uses "Flexible"** con Vercel: provoca un bucle infinito de redirecciones
  (`ERR_TOO_MANY_REDIRECTS`), porque Cloudflare habla en HTTP con Vercel y Vercel redirige a HTTPS.
- "Full (strict)" exige un certificado válido en Vercel (paso 3). Si el certificado no está bien
  emitido, el sitio da **error 526**.
- **Reversión:** volver a "Full" y revisar el dominio en Vercel.

### 7. Encender el proxy (nube naranja) — [PUEDE ROMPER EL SITIO]

- DNS → Records → pasar a **naranja** el registro del dominio raíz y el de `www`.
- Hacelo recién con el paso 6 aplicado y Vercel mostrando el dominio como válido.
- Si algo falla (errores 52x, bucles), volvé a **gris**: el sitio vuelve a funcionar directo.
- Efecto colateral importante: con el proxy, Vercel puede ver la IP de Cloudflare en vez de la del
  visitante. Por eso existe el paso 10.

### 8. Always Use HTTPS y TLS mínimo — [CUIDADO]

- **SSL/TLS → Edge Certificates**:
  - **Always Use HTTPS**: activar.
  - **Minimum TLS Version**: 1.2.
  - **Automatic HTTPS Rewrites**: activar.
- **No actives HSTS en Cloudflare**: la aplicación ya envía su propio HSTS.
- Con "Full (strict)" y el paso 6 bien hecho, no hay riesgo de bucle.

### 9. Turnstile con el dominio nuevo — [CUIDADO]

- Cloudflare → **Turnstile** → tu widget → **Hostnames**: agregá tu dominio (y `www`). Dejá también
  `aeterna-kappa-nine.vercel.app` mientras lo uses.
- Si falta el dominio en esa lista, el widget muestra error y **nadie puede comprar ni entrar al
  admin desde ese dominio** (las dos páginas exigen el token).
- En Vercel → Settings → Environment Variables (Production), cargá `PUBLIC_TURNSTILE_SITE_KEY` y
  `TURNSTILE_SECRET_KEY`. Si falta alguna de las dos, el anti-spam queda apagado (el sitio sigue
  funcionando, pero sin protección).

### 10. Activar `TRUST_CLOUDFLARE_IP` en Vercel — [CUIDADO]

- Solo **después** del paso 7. En Vercel → Environment Variables (Production):
  `TRUST_CLOUDFLARE_IP` = `1`, y volver a desplegar.
- Por qué: sin esto, con el proxy encendido, todos los visitantes pueden figurar con la misma IP y
  **5 intentos fallidos de login de cualquiera bloquearían el admin para todos**.
- Por qué no viene activado: la cabecera `CF-Connecting-IP` se puede falsificar si alguien entra a
  Vercel sin pasar por Cloudflare. Activala solo con el proxy ya funcionando.

### 11. Mercado Pago con el dominio nuevo — [PUEDE ROMPER EL SITIO]

- El sitio arma la URL del webhook con el dominio por el que se compra
  (`https://tudominio/api/mercadopago/webhook`).
- En Mercado Pago → Tus integraciones → Webhooks, actualizá la URL si la tenías cargada con
  `vercel.app`, y comprobá que `MP_WEBHOOK_SECRET` en Vercel sea el de esa integración.
- Si el webhook no llega o la firma no coincide, **los pagos no se marcan como aprobados** y el
  pedido queda pendiente. Hacé siempre una **compra de prueba** (modo prueba de Mercado Pago)
  después de cada cambio de Cloudflare y confirmá que el pedido pasa a pagado.

### 12. Reglas WAF personalizadas — [PUEDE ROMPER EL SITIO]

Cloudflare → **Security → WAF → Custom rules**. El **orden importa**: se evalúan de arriba hacia
abajo. Creá estas tres, en este orden:

**Regla 1 — Dejar pasar el webhook de Mercado Pago (primero, siempre)**

- Expresión: `(http.request.uri.path eq "/api/mercadopago/webhook")`
- Acción: **Skip** → marcá saltar "All remaining custom rules" (y reglas de rate limiting y de
  managed rules si el panel lo ofrece).
- Si no la ponés primera, una regla posterior puede bloquear a Mercado Pago y dejar los pagos sin
  confirmar. Ya hay una firma que valida cada aviso, así que no se pierde seguridad.

**Regla 2 — Desafiar el panel de admin desde fuera de Argentina**

- Expresión: `(http.request.uri.path contains "/admin" and ip.src.country ne "AR")`
- Acción: **Managed Challenge** (**no** "Block").
- Riesgo: con una VPN o de viaje te pide un desafío. Como es desafío y no bloqueo, se resuelve.
  Con "Block" te dejarías afuera del admin.

**Regla 3 — Bloquear escaneos de rutas que este sitio no usa**

- Expresión:
  `(http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or (http.request.uri.path contains "wp-login") or (http.request.uri.path contains "wp-admin") or (http.request.uri.path contains "xmlrpc.php") or (http.request.uri.path contains "phpmyadmin")`
- Acción: **Block**.
- Es segura: ninguna de esas rutas existe en el sitio.

Después de guardar cada regla: probá la tienda, `/checkout` y `/admin/login` desde tu celular
con datos móviles (otra IP) antes de dar el paso por terminado.

### 13. Límite de intentos en el login — [CUIDADO]

- **Security → WAF → Rate limiting rules**:
  - Expresión: `(http.request.uri.path eq "/admin/login" and http.request.method eq "POST")`
  - Característica: **IP**.
  - Umbral: **5 solicitudes cada 10 segundos** (el plan Free tiene opciones limitadas: elegí la
    más cercana).
  - Acción: **Block**, duración mínima disponible.
- Se suma al límite de 5 intentos por 15 minutos que ya tiene la aplicación.

### 14. Bot Fight Mode — [PUEDE ROMPER EL SITIO]

- **Security → Bots → Bot Fight Mode**: activar.
- Riesgo: en el plan Free no se puede excluir de Bot Fight Mode con reglas WAF, así que puede tratar
  al servidor de Mercado Pago como un bot y **bloquear los avisos de pago**.
- Después de activarlo hacé una compra de prueba y revisá que el webhook llegue (en Mercado Pago →
  Webhooks → historial de entregas, y en el pedido). Si falla, **desactivalo**; la aplicación ya
  se protege con Turnstile y la firma del webhook.

### 15. Desactivar funciones que chocan con la CSP — [CUIDADO]

La aplicación tiene una política de seguridad de contenido (CSP) estricta. Estas funciones de
Cloudflare insertan scripts propios que la CSP bloquea y ensucian la consola o rompen cosas:

- **Speed → Optimization → Rocket Loader**: dejalo **apagado**.
- **Scrape Shield → Email Address Obfuscation**: apagado.
- **Web Analytics**: si lo activás, que no inyecte el script automáticamente.
- **Auto Minify**: no hace falta (SvelteKit ya minifica).

### 16. Verificación final — [SEGURO]

- [ ] `https://tudominio` y `https://www.tudominio` cargan (con candado).
- [ ] `http://tudominio` redirige a `https://`.
- [ ] La tienda se ve con imágenes y tipografía.
- [ ] El login de `/admin` funciona y el widget de Turnstile aparece.
- [ ] Compra de prueba con Mercado Pago: el pedido pasa a pagado.
- [ ] Compra de prueba por alias: llega a la pantalla del alias.
- [ ] Correo del dominio sigue llegando.
- [ ] Probá en https://securityheaders.com y https://www.ssllabs.com/ssltest/ .

## Cómo deshacer todo si algo falla

1. **Rápido:** en Cloudflare → DNS, poner las nubes en **gris** (DNS only). El tráfico va directo a
   Vercel y se salta WAF y Bot Fight Mode.
2. **Más fuerte:** Cloudflare → Overview → **Pause Cloudflare on Site**.
3. **Total:** devolver los nameservers anteriores en el registrador.
4. Si el problema es el login o el admin bloqueado por IP, también se limpia vaciando la tabla
   `login_intentos` en Supabase.
