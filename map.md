# Map Design for Tower Defense

## Existing Maps
The game includes three pre‑defined sci‑fi themed maps, each with a unique path layout and decorative scenery.

### 1. Orbital Ring (`id: 'orbit'`)
- **Name**: Orbital Ring
- **Path**: A winding route that starts left of the screen, moves right, down, right again, up, right, down, right, up, and exits right.
- **Scenery**:
  - Ponds: three small water features at (34,470), (492,40), (668,628)
  - Rocks: five rocky outcrops
  - Trees: six alien trees
- **Visual theme**: Lush green terrain with metallic structures.

### 2. Void Canyon (`id: 'void'`)
- **Name**: Void Canyon
- **Path**: Vertical entry from top, turns left, goes down, right, down, right, exits right.
- **Scenery**:
  - Ponds: two (50,50) and (600,100)
  - Rocks: two
  - Trees: two
- **Visual theme**: Deep canyon with sparse vegetation.

### 3. Nebula Peak (`id: 'nebula'`)
- **Name**: Nebula Peak
- **Path**: Enters from left bottom, goes right, up, right, down, right, exits right.
- **Scenery**:
  - Ponds: one large pond at (300,400)
  - Rocks: two
  - Trees: two
- **Visual theme**: Mountainous peak with nebula backdrop.

## Map Specifications
- **Canvas dimensions**: 800 × 720 pixels.
- **Path width**: 72 pixels (radius 36).
- **Path rendering**: Drawn as a rounded capsule with edge highlighting.
- **Grid**: Invisible 40 × 40 grid for tower placement (snap‑to‑grid).

## Mobile Considerations
- The maps are displayed at a scaled size on mobile devices; the path and scenery remain proportionally correct.
- Touch accuracy is maintained via coordinate transformation between screen pixels and game units.

## Adding New Maps
To add a new map, edit `src/constants.js` and extend the `MAPS` array with an object having:
- `id` (unique string)
- `name` (display name)
- `path` (array of {x, y} points in game coordinates; first point should be outside the canvas, last point outside the canvas)
- `scenery` (optional ponds, rocks, trees)

Example:
```js
{
  id: 'custom',
  name: 'Custom Map',
  path: [
    { x: -70, y: 360 },
    { x: 400, y: 360 },
    { x: 400, y: 600 },
    { x: MAP_WIDTH + 70, y: 600 }
  ],
  scenery: {
    ponds: [],
    rocks: [],
    trees: []
  }
}
```

## Map Selection UI
The map selection screen (`MAP_SELECT` state) displays all available maps as square buttons with name and description. On mobile, the grid changes from 2 columns to 1 column for easier tapping.