# 🎮 CÓRDOBA EN FAMILIA - Prototipo de Entorno Virtual Interactivo

## Tabla de Contenido
1. [Información General](#información-general)
2. [Objetivo](#objetivo)
3. [Capturas de Pantalla](#-capturas-de-pantalla)
4. [Tecnologías](#tecnologías)
5. [Características Principales](#características-principales)
6. [Estructura de Carpetas](#estructura-de-carpetas)
7. [Cómo Ejecutar](#cómo-ejecutar)
8. [Controles del Juego](#controles-del-juego)
9. [Créditos y Licencia](#créditos-y-licencia)
10. [Demo en Vivo](#-demo-en-vivo)

---

## Información General
**Córdoba en Familia** es una experiencia interactiva 3D desarrollada como **Trabajo Práctico Integral - Prototipo** para la materia **Creatividad y Desarrollo de Entornos Visuales** . El proyecto implementa un entorno virtual navegable que recrea puntos de interés turísticos de Córdoba (Argentina), permitiendo a los usuarios explorar la ciudad en familia con un vehículo, interactuar con puntos de interés (POIs), visualizar fotografías y experimentar diálogos contextuales.

El prototipo se basa en **Three.js** y funciona íntegramente como aplicación web estática (sin backend), optimizado para publicarse en GitHub Pages o cualquier hosting estático.

### Materia
**Creatividad y Desarrollo de Entornos Visuales**  

### Modalidad
- Proyecto Grupal
- Desarrollo basado en Solution Design Document (SDD)
- Prototipo funcional y navegable

## Objetivo
Aplicar un proceso creativo sistematizado y documentado para diseñar y desarrollar un prototipo funcional de entorno virtual interactivo que:
- Demuestre la aplicación efectiva de metodologías de diseño de soluciones
- Presente un entorno virtual original y coherente con temática turística familiar
- Implemente elementos técnicos de calidad: renderizado 3D, interactividad, optimización de escenas y rendimiento
- Ofrezca una experiencia inmersiva con soporte multiidioma y elementos de gamificación

## 📸 Capturas de Pantalla

### Menú Principal
![Menú Principal](assets/screenshots/menu.png)

### Selección de Idioma
![Selección de Idioma](assets/screenshots/idioma.png)

### Gameplay - Exploración
![Gameplay](assets/screenshots/gameplay.png)

### Interacción con POIs
![Interacción POI](assets/screenshots/poi-interaction.png)

## Características Principales

- 🌍 **Generación Procedural**: Ciudad dinámica con calles, edificios, rotondas y autopistas
- 🎯 **POIs Interactivos**: Puntos de interés con diálogos, fotografías y marcadores visuales
- 👨‍👩‍👧‍👦 **Experiencia Familiar**: Selección de personaje y mascota con sonidos únicos
- 🎨 **Efectos Visuales**: Iluminación dinámica, sombras, fog y lente de oclusión (stencil)
- 🌐 **Multiidioma**: Español, Inglés y Portugués (Brasil)
- 🎵 **Sistema de Audio**: Música, efectos, bocina y sonidos ambientales
- 📊 **Estadísticas**: Velocidad, distancia, tiempo y contador de POIs
- 💾 **Persistencia**: Guardado automático de configuraciones y progreso

## Tecnologías

- **Three.js** (v0.156.0) - Renderizado 3D WebGL
- **JavaScript ES6+ Modules** - Arquitectura modular
- **HTML5 / CSS3** - Interfaz y estilos
- **WebGL 2.0** - Stencil Buffer, sombras, tone mapping
- **localStorage** - Persistencia de datos

## Estructura de Carpetas

```
CDEV/
├── index.html              # Punto de entrada principal
├── style.css               # Estilos globales y temas
├── README.md               # Este archivo
│
├── assets/                 # Recursos del juego
│   ├── audio/
│   │   ├── music/          # Música de fondo
│   │   └── sfx/            # Efectos de sonido
│   ├── data/
│   │   ├── dialogues.json  # Diálogos en español
│   │   ├── dialogues.en.json
│   │   ├── dialogues.pt-br.json
│   │   └── city_templates/ # Configuraciones de ciudades
│   │       ├── cordoba_capital.json
│   │       ├── carlos_paz.json
│   │       └── punilla.json
│   ├── models/             # Modelos 3D (GLTF/GLB)
│   │   ├── padre.glb
│   │   ├── perro.glb
│   │   ├── gato.glb
│   │   └── car.glb
│   └── textures/
│       ├── buildings/      # Texturas de edificios
│       └── ui/             # Iconos e imágenes de interfaz
│           └── gallery/    # Fotografías de POIs
│
├── libs/
│   └── three.min.js        # Three.js local (opcional)
│
└── src/                    # Código fuente modular
    ├── main.js             # Bootstrap, loop principal, render
    ├── city.js             # Generación procedural de ciudad
    ├── placements.js       # Plantillas de objetos 3D
    ├── loader.js           # Carga y normalización GLTF
    ├── player.js           # Lógica del jugador/vehículo
    ├── lighting.js         # Sistema de iluminación
    ├── ui.js               # Interfaz, HUD, menús, i18n
    ├── dialogue.js         # Sistema de diálogos
    ├── gallery.js          # Visor de fotografías
    └── audio.js            # Gestión de audio y sonidos
```

## Cómo Ejecutar

### Opción 1: Abrir Directamente en Navegador
**Recomendado para pruebas rápidas**

1. Navegar al directorio del proyecto
2. Hacer doble clic en `index.html`
3. El navegador cargará Three.js desde CDN automáticamente

### Opción 2: Servidor Local (Recomendado)

#### Usando VS Code:
1. Instalar extensión "Live Server"
2. Click derecho en `index.html`
3. Seleccionar "Open with Live Server"

### Requisitos del Sistema
- Navegador moderno con soporte WebGL 2.0:
  - Chrome 56+ / Edge 79+
  - Firefox 51+
  - Safari 15+
- Conexión a internet (para cargar Three.js desde CDN)
- Mínimo 2GB RAM
- GPU con soporte OpenGL ES 3.0+

## Controles del Juego

### Menú Principal
| Acción | Control |
|--------|---------|
| Seleccionar opciones | Click en botones |
| Seleccionar idioma | Click en tarjetas de idioma |
| Navegar menús | Click en botones "Siguiente/Volver" |
| Ajustar volúmenes | Sliders en Opciones |

### En el Juego
| Acción | Control | Descripción |
|--------|---------|-------------|
| **Mover adelante** | `W` / `↑` | Avanzar vehículo |
| **Mover atrás** | `S` / `↓` | Retroceder vehículo |
| **Girar izquierda** | `A` / `←` | Rotar a la izquierda |
| **Girar derecha** | `D` / `→` | Rotar a la derecha |
| **Interactuar** | `Espacio` | Activar diálogo en POI cercano |
| **Bocina** | `B` (mantener) | Tocar bocina del vehículo |
| **Pausa** | `Esc` | Abrir/cerrar menú de pausa |

### Overlay de Pausa
| Elemento | Función |
|----------|---------|
| **Slider Música** | Ajustar volumen música de fondo |
| **Slider Efectos** | Ajustar volumen efectos de sonido |
| **Botón Sonido** | Activar/Desactivar todo el audio |
| **Botón Reanudar** | Cerrar pausa y continuar |

### Navegación de Diálogos
| Acción | Control |
|--------|---------|
| Avanzar diálogo | Click en botón `▶` o `Enter` |
| Ver foto siguiente | Click en flechas galería |
| Cerrar galería | Click en botón cerrar |

### Estadísticas en Pantalla (HUD)
- **Velocidad**: Actualizada en tiempo real (km/h)
- **Distancia**: Total recorrida en la sesión (km)
- **Tiempo**: Cronómetro de juego (mm:ss)
- **POIs**: Contador de puntos visitados
- **Ciudad**: Nombre de la ciudad actual
- **Íconos**: Personaje y mascota seleccionados

## Créditos y Licencia

### Equipo de Desarrollo
(Completar con información del equipo)

**Integrantes**:
- Joaquin H. - [GitHub: Joaquin-H](https://github.com/Joaquin-H)
- Avalent Ledesma - [GitHub: AvalentLedesma](https://github.com/AvalentLedesma)

### Tecnologías y Bibliotecas
- [Three.js](https://threejs.org/) - Licencia MIT
- Modelos 3D: (Especificar fuentes y licencias)
- Texturas: (Especificar fuentes y licencias)
- Audio: (Especificar fuentes y licencias)
- Fotografías: (Especificar fuentes y licencias)

### Recursos Externos
- Modelos base: (Blender, Sketchfab, etc.)
- Texturas: (Freepik, Unsplash, etc.)
- Sonidos: (Freesound, etc.)
- Fuentes: Google Fonts, System Fonts

### Licencia
**Libre Uso No Comercial**

Este proyecto fue desarrollado con fines educativos como parte del Trabajo Práctico Integral de la materia **Creatividad y Desarrollo de Entornos Visuales**.

Se concede permiso, libre de cargos, a cualquier persona que obtenga una copia de este software y de los archivos de documentación asociados (el "Software"), para:

✅ **Permitido**:
- Usar el software libremente
- Copiar y distribuir el software
- Modificar el código fuente
- Crear trabajos derivados
- Publicar y compartir el proyecto
- Uso educativo y de investigación

❌ **No permitido**:
- **Venta comercial** del software o sus derivados
- Uso comercial sin autorización expresa del equipo de desarrollo

**Condiciones**:
- Se debe mantener el aviso de copyright original
- Se debe incluir esta nota de licencia en todas las copias
- Las modificaciones deben ser claramente indicadas


---

## 🌟 Demo en Vivo

🎮 **[Jugar ahora](https://joaquin-h.github.io/cdev-cordoba-familia/)**

---


