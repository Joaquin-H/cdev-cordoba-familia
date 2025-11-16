# Galería de fotos para POIs

Estructura sugerida:

assets/textures/ui/gallery/
  └─ {cityKey}/
     └─ {poiId}/
        ├─ 1.jpg
        ├─ 2.jpg
        ├─ 3.jpg
        └─ ...

- cityKey: clave de ciudad del template (p.ej. `cordoba_capital`, `carlos_paz`, `punilla`).
- poiId: `props.id` del punto turístico en el JSON (p.ej. `poi_entrada_1`).

## Cómo referenciar las fotos

En el JSON de la ciudad (assets/data/city_templates/<ciudad>.json), agrega en el placement del POI:

```
{
  "i": 0, "j": 0,
  "template": "poi",
  "props": {
    "id": "poi_entrada_1",
    "name": "Punto 1",
    "photos": [
      "assets/textures/ui/gallery/cordoba_capital/poi_entrada_1/1.jpg",
      "assets/textures/ui/gallery/cordoba_capital/poi_entrada_1/2.jpg",
      "assets/textures/ui/gallery/cordoba_capital/poi_entrada_1/3.jpg"
    ]
  }
}
```

- El orden en el array define el orden del carrusel.
- Los nombres de archivo pueden ser cualquiera; usar 1.jpg, 2.jpg, 3.jpg ayuda a mantener el orden.
- Si alguna imagen no existe, se omite; si fallan todas, el carrusel no se muestra.

## También válido en `gltf`

Si usás `template: "gltf"` con landmark (props.id), podés agregar `props.photos` igual.
