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
folding/surface-lab.js
folding/profile-state.js
folding/panel-state.js
```

`parametric-models.js` dispatches model generation to the curved, polygonal, and regular polyhedron modules. Shared polygon coordinates come from the mathematics modules. The folding viewer uses `vertex-fold-engine.js` to extract the final mesh, build planar patches and hinge adjacency, unfold those patches, and reversibly fold them back to the source vertex positions.

Automatic mode uses Surface Lab for uncut circular cylinders, cones and frustums. Recognition uses the primitive kind and Three.js geometry parameters. The sheet rolls along a family of developable surfaces, with disks pivoting at tangent points. SVG uses exact circular arcs in centimeters. The preview samples those arcs, doubling odd segment counts to include the contact point. Validation measures analytical world coordinates before Float32 rendering. A low-resolution faceted solid can differ from the smooth surface between original vertices.

The Surface Lab dispatcher handles all built-in shapes. Automatic mode uses it by default. Mesh-Based remains selectable for comparison.

- Planar models share the coplanar patch and hinge solver. Each sheet begins in the common XZ plane and moves as a rigid root with articulated children.
- Partial cylinders, elliptical cylinders and pipes use numerical arc lengths and interpolated tangents. Caps are separate polygonal pieces. Pipe end faces use even-odd SVG holes.
- Sphere, hemisphere and elliptical dome use meridian strips. Torus strips follow the minor circles. Horizontal segments set strip count. Areas and validation refer to the faceted mesh, not the ideal smooth surface. Unequal radial scales on cones and cylinders use panels.
- Boolean results use the active draw range. The solver splits unmatched edges at existing boundary vertices and separates smooth runs by dihedral angle. This is a heuristic on mesh data. Open or non-manifold edges trigger a warning.
- SVG dimensions are in centimeters. Packing separates sheet bounding boxes. Self-overlap inside a sheet is still possible.

Run node tests/surface-fold.mjs and node tests/surface-lab.mjs with three@0.166.1 installed or pass the local three.module.js path as the first argument to each test. On Windows, node tests/check-browser.cjs uses Chrome, a temporary browser profile and the application's CDN dependencies to exercise the UI and an actual Boolean subtraction.

## Current limits

- The editor supports Boolean Subtract. Group, Union, Intersection, and custom mesh editing are not available.
- Faceted curved surfaces may need separate sheets or manual layout adjustment.
- A valid closed mesh does not guarantee that the generated net is overlap-free.
- Changing cutter resolution is available only for supported sphere Boolean cutters.
