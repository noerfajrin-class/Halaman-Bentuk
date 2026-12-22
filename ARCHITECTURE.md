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
folding/surface-fold-engine.js
```

`parametric-models.js` dispatches model generation to the curved, polygonal, and regular polyhedron modules. Shared polygon coordinates come from the mathematics modules. The folding viewer uses `vertex-fold-engine.js` to extract the final mesh, build planar patches and hinge adjacency, unfold those patches, and reversibly fold them back to the source vertex positions.

Automatic mode uses Surface Lab for uncut circular cylinders, cones and frustums. Recognition uses the primitive kind and Three.js geometry parameters. The sheet rolls along a family of developable surfaces, with disks pivoting at tangent points. SVG uses exact circular arcs in centimeters. The preview samples those arcs, doubling odd segment counts to include the contact point. Validation measures analytical world coordinates before Float32 rendering. A low-resolution faceted solid can differ from the smooth surface between original vertices.

Other objects and unequal radial scales use Mesh-Based Folding in automatic mode. Selecting Mesh-Based forces the original engine. Explicit Surface Lab selection reports unsupported objects.

Run node tests/surface-fold.mjs with three@0.166.1 installed or pass the local three.module.js path as its first argument.

## Current limits

- The editor supports Boolean Subtract. Group, Union, Intersection, and custom mesh editing are not available.
- Faceted curved surfaces may need separate sheets or manual layout adjustment.
- A valid closed mesh does not guarantee that the generated net is overlap-free.
- Changing cutter resolution is available only for supported sphere Boolean cutters.
