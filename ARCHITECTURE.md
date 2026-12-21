# Draw It Architecture

The application runs client-side on GitHub Pages. `index.html` owns the workspace UI, project state, object manager, and interaction flow. Geometry generation and the reversible mesh folding engine are kept in ES modules.

## Active modules

```text
index.html
ui/layout.js
models/parametric-models.js
models/curved-solids.js
models/polygonal-solids.js
models/regular-polyhedra.js
mathematics/trigonometry.js
mathematics/polygons.js
folding/vertex-fold-engine.js
```

`parametric-models.js` dispatches model generation to the curved, polygonal, and regular polyhedron modules. Shared polygon coordinates come from the mathematics modules. The folding viewer uses `vertex-fold-engine.js` to extract the final mesh, build planar patches and hinge adjacency, unfold those patches, and reversibly fold them back to the source vertex positions.

The current folding method is Mesh-Based Folding. Curved meshes are represented by planar facets in the generated net. Analytical development for curved surfaces is not currently part of the active folding path.

## Current limits

- The editor supports Boolean Subtract. Group, Union, Intersection, and custom mesh editing are not available.
- Faceted curved surfaces may need separate sheets or manual layout adjustment.
- A valid closed mesh does not guarantee that the generated net is overlap-free.
- Changing cutter resolution is available only for supported sphere Boolean cutters.
