# LSR Acopio y Trazabilidad

Aplicacion web para registrar lotes de queso desde su recepcion hasta su salida a ahumado y su repeso final, con trazabilidad por lote, control de merma y administracion basica de usuarios y proveedores.

## Problema que resuelve

En operaciones pequenas y medianas de procesamiento de queso es comun llevar recepciones, despachos y repesos en papel, WhatsApp o archivos sueltos. Eso genera tres problemas concretos:

- No hay trazabilidad clara entre el lote recibido y las carretadas enviadas a ahumado.
- La merma se detecta tarde o no se puede justificar.
- El personal administrativo pierde tiempo conciliando pesos, proveedores y responsables de cada movimiento.

Esta aplicacion centraliza ese flujo en una sola interfaz y deja cada evento asociado a un usuario, un proveedor y un estado operativo.

## Contexto real de uso

El proyecto esta pensado para una planta o centro de acopio que recibe queso por proveedor, lo consolida en lotes, lo envia a proceso de ahumado y luego registra el regreso para calcular la merma del proceso. El valor real no esta en "mostrar tablas", sino en reducir errores operativos del dia a dia:

- Recepcion: registrar varias pesadas para un mismo lote.
- Produccion: enviar solo los bultos disponibles a ahumado.
- Control: saber que lotes siguen en proceso, cuales ya regresaron y cuales generaron alerta de merma.
- Administracion: gestionar catalogo de proveedores y perfiles internos con roles.

## Que demuestra este proyecto

- Modelado de un flujo operativo real, no solo CRUD aislado.
- Integracion frontend + autenticacion + base de datos con Supabase.
- Control de acceso por rol (`admin` y `trabajador`).
- Trazabilidad por lote con estados de negocio.
- Calculo automatico de disponibilidad y merma.

## Tecnologias utilizadas

- Frontend: React 18 + Vite 8
- Routing: React Router DOM 6
- Base de datos y autenticacion: Supabase (PostgreSQL + Auth + Realtime)
- Lenguaje: JavaScript (ES Modules)
- Iconografia UI: Lucide React
- Calidad de codigo: ESLint 9

## Arquitectura basica del sistema

```text
React SPA
  -> App / Router / Route Guards
  -> Pages por feature
  -> dataService (reglas de acceso a datos y logica de negocio)
  -> Supabase Client
      -> Auth
      -> PostgreSQL
          usuarios
          proveedores
          entradas
          pesadas
          procesos_humo
          mermas
```

### Estructura de carpetas propuesta e implementada

```text
src/
  app/
    App.jsx
    router/
      AppRouter.jsx
  config/
    env.js
    routes.js
  features/
    ahumado/
      AhumadoPage.jsx
    auth/
      LoginPage.jsx
    dashboard/
      DashboardPage.jsx
    entradas/
      EntradasPage.jsx
    proveedores/
      ProveedoresPage.jsx
    repeso/
      RepesoPage.jsx
    usuarios/
      UsuariosPage.jsx
  shared/
    layout/
      MainLayout.jsx
    lib/
      supabaseClient.js
    pages/
      NotFoundPage.jsx
    services/
      api.js
      dataService.js
  styles/
    index.css
supabase/
  sql/
    usuarios_rls.sql
```

## Mejoras aplicadas en esta reorganizacion

- Se eliminaron credenciales hardcodeadas del frontend y se movieron a variables de entorno.
- Se separo el enrutamiento de la logica de sesion para que `App` no haga todo.
- Se renombraron archivos y componentes con nombres consistentes (`LoginPage`, `DashboardPage`, `AhumadoPage`, etc.).
- Se limpiaron responsabilidades compartidas en `shared/` y modulos de negocio en `features/`.
- Se retiraron restos del template/base anterior que no aportaban al producto.

## Instalacion paso a paso

### 1. Clonar el repositorio

```bash
git clone <tu-repo>
cd cheese-app
```

### 2. Usar una version compatible de Node.js

Este proyecto requiere `Node.js 20.19.0` o superior porque usa Vite 8.

### 3. Instalar dependencias

```bash
npm install
```

### 4. Crear variables de entorno

Duplica `.env.example` a `.env` y completa los valores:

```env
VITE_APP_NAME="LSR Acopio y Trazabilidad"
VITE_SUPABASE_URL="https://tu-proyecto.supabase.co"
VITE_SUPABASE_ANON_KEY="tu-anon-key"
```

### Despliegue en Vercel

Configura el directorio raiz del proyecto como `.`. La URL y la clave publica existentes de Supabase
se usan como valores predeterminados; puedes sobrescribirlas con `VITE_SUPABASE_URL` y
`VITE_SUPABASE_ANON_KEY` en **Settings > Environment Variables**. Luego crea un nuevo despliegue.
El archivo `vercel.json` incluye la reescritura necesaria para que las rutas de la aplicacion React
funcionen al recargar. La clave `anon` es publica para clientes web; nunca uses una clave
`service_role` en el frontend.

### 5. Preparar Supabase

Este repositorio incluye `supabase/sql/usuarios_rls.sql` para politicas RLS relacionadas con la tabla `usuarios`.

Suposiciones explicitas:

- La base de datos principal ya existe en Supabase.
- Ya estan creadas las tablas `usuarios`, `proveedores`, `entradas`, `pesadas`, `procesos_humo` y `mermas`.
- El script incluido ajusta seguridad, pero no crea el esquema completo.

### 6. Levantar el entorno local

```bash
npm run dev
```

Abre la URL que entregue Vite en consola, normalmente `http://localhost:5173`.

## Como ejecutar el proyecto

- Desarrollo: `npm run dev`
- Lint: `npm run lint`
- Build de produccion: `npm run build`
- Preview local del build: `npm run preview`

## Ejemplos de uso

### Caso 1. Recepcion de lote

1. Un operario selecciona el proveedor.
2. Registra varias pesadas del mismo lote.
3. El sistema suma libras y bultos y crea la entrada consolidada.

### Caso 2. Envio a ahumado

1. El usuario elige un lote con disponibilidad.
2. Indica cuantos bultos saldran a proceso.
3. El sistema evita despachar mas bultos de los disponibles y calcula las libras estimadas enviadas.

### Caso 3. Repeso y merma

1. Al regresar la carretada se registran libras y bultos recibidos.
2. El sistema calcula la merma automaticamente.
3. Si faltan piezas o la merma supera el umbral esperado, el proceso queda en alerta.

### Caso 4. Administracion

1. Un usuario `admin` crea o actualiza proveedores.
2. Tambien puede crear perfiles internos con rol.
3. Las rutas administrativas quedan restringidas para usuarios sin permisos.

## Mejoras futuras realistas

- Agregar migraciones completas de Supabase para versionar todo el esquema, no solo RLS.
- Implementar pruebas con Vitest y React Testing Library para login, guardado de entradas y cierre de repeso.
- Mover estilos inline repetidos a un sistema compartido de tokens y componentes visuales.
- Crear una Edge Function para eliminar usuarios de Supabase Auth de forma segura desde el panel admin.
- Incorporar exportacion CSV/PDF para cierre diario de produccion y control de merma.
- Anadir datos demo y capturas del flujo para facilitar evaluacion de reclutadores.

## Notas tecnicas y supuestos

- Se asumio que el dominio del negocio es una operacion de acopio/procesamiento de queso por lotes.
- Se mantuvo la terminologia del negocio en espanol dentro del codigo porque coincide con el lenguaje operativo del usuario final.
- No se encontraron tests automatizados en el repositorio actual.
- Si este proyecto ya fue publicado con las credenciales anteriores embebidas, conviene revisar y rotar las variables del proyecto por higiene operativa.
