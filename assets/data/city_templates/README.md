# City Templates (Plantillas de celdas)

Estos archivos JSON te permiten definir celdas específicas del grid que usarán una plantilla, mientras que el resto de las celdas se generan como siempre (3–4 edificios por celda).

## Plantillas disponibles hoy
- `fountain_plaza`: plaza circular con una fuente simple (procedural, sin archivo externo).
- `special_place`: bloque/volumen marcado como landmark (id, name, info) y con colisión (procedural).
- `gltf`: instancia un modelo externo `.glb/.gltf` en el centro de la celda.

Props de `gltf`:
- `url` (obligatorio): ruta al modelo.
- `targetSize` (opcional): escala el modelo para que su mayor dimensión coincida con este tamaño.
- `rotationY` (opcional, radianes): rotación alrededor de Y al colocar.
- `y` (opcional): elevación inicial (por defecto 0).
- `scale` (opcional): factor adicional uniforme (se aplica luego de `targetSize`).

## Coordenadas
Usa índices de celda `(i, j)` con `i` en columnas y `j` en filas: `0 <= i < cols`, `0 <= j < rows`.

## Ejemplo completo de preset
Archivo: `city_preset_example.json`

```
{
  "cols": 13,
  "rows": 13,
  "blockSize": 14,
  "altBlockSize": 20,
  "streetWidth": 5,
  "buildingsPerCell": [3, 4],
  "pattern": "checker",
  "addRoundabout": false,
  "addEntryRoad": true,
  "entrySide": "south",
  "entryLength": 180,
  "addPerimeterRoads": true,
  "perimeterWallMargin": 3.0,
  "cellPlacements": [
    { "i": 3, "j": 3, "template": "fountain_plaza" },
    { "i": 5, "j": 5, "template": "special_place", "props": { "id": "plaza_central", "name": "Plaza Central", "info": "Sitio destacado" } }
  ]
}
```

## Solo colocaciones
Archivo: `placements_basic.json`

```
{
  "cellPlacements": [
    { "i": 3, "j": 3, "template": "fountain_plaza" },
    { "i": 5, "j": 5, "template": "special_place", "props": { "id": "plaza_central" } }
  ]
}
```

Coloca tus propias combinaciones creando nuevos JSON dentro de esta carpeta y (opcionalmente) cargándolos desde `main.js`.

## Ejemplo con GLTF
Archivo: `gltf_example.json`

```
{
  "cellPlacements": [
    { "i": 4, "j": 6, "template": "gltf", "props": { "url": "assets/models/fountain.glb", "targetSize": 6, "rotationY": 1.57 } },
    { "i": 7, "j": 2, "template": "gltf", "props": { "url": "assets/models/statue.glb", "targetSize": 5, "y": 0.0 } }
  ]
}
```

## Fotos para carrusel en POIs (opcional)

Tanto en `poi` como en `gltf` (si actúa como landmark, es decir, si defines `props.id`), podés adjuntar un carrusel de fotos mediante `props.photos` (array de rutas):

```
{ "i": 0, "j": 0, "template": "poi", "props": {
  "id": "poi_entrada_1",
  "name": "Punto 1",
  "photos": [
    "assets/textures/ui/gallery/cordoba_capital/poi_entrada_1/1.jpg",
    "assets/textures/ui/gallery/cordoba_capital/poi_entrada_1/2.jpg",
    "assets/textures/ui/gallery/cordoba_capital/poi_entrada_1/3.jpg"
  ]
} }
```

- El orden del array define el orden del carrusel (auto-avanza cada 3 segundos).
- Los nombres pueden ser cualquiera; se recomienda numerarlos (1.jpg, 2.jpg, 3.jpg) para orden fácil.
- Si una imagen falla al cargar se omite; si todas fallan se oculta el carrusel.
- Sugerimos organizar los archivos en `assets/textures/ui/gallery/{cityKey}/{poiId}/`.
