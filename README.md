# USS GEX — Portal de Consulta y Verificación "Gente con Experiencia"

Portal oficial y aplicativo web para la verificación y consulta en tiempo real del estado académico y de acreditación de estudiantes del programa **Gente con Experiencia (GEX)** del Centro de Informática (**CINF**) de la **Universidad Señor de Sipán**.

---

## 🏛️ Características Principales

- **Acceso a la ficha**. El estudiante ingresa su código universitario o correo institucional y verifica su correo. El backend de CINF consulta la hoja publicada en Drive y conserva el histórico en Supabase.
- **Respaldo de Excel**. El servidor genera un archivo `.xlsx` cuando detecta cambios en los datos de los estudiantes. Reordenar la hoja o volver a consultar la misma información conserva la versión anterior.
- **Vista de Detalle 1/3 y 2/3**:
  - **1/3 (Nav Izquierdo)**: Ficha de datos personales y académicos del estudiante (Apellidos, Nombres, Escuela, Ciclo, Campus, Modalidad, Correo, Teléfono).
  - **2/3 (Sección de Cursos)**: Estado de acreditación oficial con cálculo de progreso independiente.
- **Reglas Curriculares CINF USS**:
  - **Plan Tradicional (Base: 3 cursos)**: Computación I, II y III (cada uno 33.3%).
  - **Plan Rutas de Aprendizaje**. Se requieren cuatro cursos en total entre Genérico, Específico y Taller.
- **Diseño Responsivo**: En escritorio la ficha cabe en una sola pantalla (`100vh`); en el celular fluye con scroll, con header fijo, pestañas por plan y modales que abren desde abajo.
- **Ilustraciones por curso**: Cada tarjeta lleva un único dibujo propio en la esquina (`CourseIllustration.tsx`), sin mosaicos repetidos de fondo.
- **Identidad Institucional USS**: Paleta de colores `#073299`, tipografías institucionales y modo de alto contraste.

---

## Sincronización del padrón

La portada solo consulta el total de fichas, incluidas las históricas. Al buscar un estudiante, la API revisa la hoja si su copia en memoria tiene más de un minuto. En el panel de CINF, **Versiones de Excel → Sincronizar con Drive** permite revisarla en ese momento. **Refrescar** vuelve a consultar los datos guardados.

La versión marcada como vigente determina el informe que se abre en el panel. Activar una versión archivada mantiene intactas la hoja de Drive y las fichas. La próxima importación con cambios reales pasará a ser la vigente.

Antes de publicar el backend de CINF, aplicar `ecosistema-cinf/supabase/migration_v48_gex_versiones_padron.sql`. La primera sincronización compara la hoja con los datos originales de la última importación. Para comprobar el despliegue, sincronizar dos veces sin editar la hoja y verificar que la segunda consulta conserva la versión.

## 🛠️ Tecnologías

- **React 19**
- **TypeScript**
- **Vite**
- **Tailwind CSS**
- **SheetJS (xlsx)**
- **Supabase JS**
- **Lucide React**

---

## 🚀 Instalación y Desarrollo Local

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev

# Ejecutar pruebas y verificación de tipos
npm test

# Compilar para producción
npm run build
```

