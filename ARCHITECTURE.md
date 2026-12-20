# Draw It Geometry Architecture

Draw It tetap dijalankan sebagai aplikasi client-side di GitHub Pages. `index.html` mengatur layout, state aplikasi, object manager, dan alur interaksi; pembuatan model dan perhitungan geometri berada di modul ES terpisah.

## Struktur

```text
index.html
ARCHITECTURE.md
mathematics/
  trigonometry.js             # sudut, koordinat polar, arc, dan generator koordinat
  polygons.js                 # perimeter, luas, dan API geometri poligon
models/
  parametric-models.js        # API bersama, validasi, label, dan dispatcher model
  polygonal-solids.js         # prisma, limas, dan ekstrusi poligonal
  curved-solids.js            # tabung, kerucut, bola, kubah elips, torus, dan varian lengkung
  regular-polyhedra.js        # tetrahedron sampai icosahedron
geometry/
  surface-analysis.js         # coplanarity, luas segitiga, dan validasi incidence rusuk
folding/
  hinge-math.js               # rotasi engsel dan sudut bertanda
unfolding/
  surface-policy.js           # memilih planar, exact-development, atau facet approximation
```

## Kontrak model parametrik

`createParametricGeometry(THREE, kind, parameters)` membuat mesh dari parameter aktual. `ParametricModel` menyediakan validasi, pembuatan geometri, label, dan serialisasi. Dispatcher memilih keluarga polygonal, curved, atau regular-polyhedron. Model poligon memakai satu implementasi bersama dengan parameter `n`; prisma dan limas tidak memiliki generator terpisah untuk setiap jumlah sisi. Koordinat poligon memakai modul trigonometri bersama, bukan rumus yang disalin pada setiap model.

Model library saat ini menyediakan kubus/balok, tabung, kerucut, bola, setengah bola, kubah elips parametrik, prisma dan limas poligon sampai 32 sisi, kerucut terpancung, setengah/seperempat tabung, tabung elips, pipa, baji, torus, tetrahedron, octahedron, dodecahedron, dan icosahedron. Kubah memakai dua radius alas, tinggi, serta resolusi horizontal dan vertikal; permukaan dome difaset dan alasnya ditutup. Field parameter hanya ditampilkan sesuai keluarga model yang dipilih. Model lanjutan seperti antiprisma, Boolean gabungan, sweep, dan loft belum disediakan dan tidak ditampilkan sebagai pilihan aktif.

## Unfolding dan folding

- Kubus/balok memakai muka planar dan rotasi pada rusuk engsel.
- Prisma/limas/polihedron diekstrak dari mesh aktual; segitiga coplanar yang tersambung digabung menjadi satu patch bidang.
- Tabung dan kerucut menggunakan jaring hasil pengembangan matematis. Preview menekuk permukaan developable secara parametrik kembali ke bentuk 3D.
- Bola dan permukaan non-developable memakai jaring facet aproksimasi. Hasil Boolean Subtract menyimpan ID sumber Solid dan Hole agar resolusi cutter bola bisa diubah lalu Boolean dibangun ulang.
- Topologi mesh diperiksa melalui incidence rusuk. Bidang dengan lubang mempertahankan loop batas dalam dan luar pada SVG.

## Batasan yang diketahui

- Editor yang ada baru menyediakan Boolean Subtract. Group, Union, Intersection, nested groups, dan custom mesh editor belum tersedia, jadi belum ada alur final geometry untuk operasi tersebut.
- Surface development eksak saat ini disediakan untuk tabung dan kerucut penuh. Permukaan developable hasil Boolean, seperti silinder yang terpotong tidak rata, masih mengikuti facet mesh Boolean dan ditandai aproksimasi.
- Packing lembar otomatis dan pencarian layout alternatif bebas-overlap belum lengkap. Mesh yang melewati validasi rusuk tetap dapat menghasilkan net yang memerlukan pemisahan manual.
- Net Boolean lama yang tidak menyimpan source IDs masih dapat di-unfold dari final geometry, tetapi resolusi Boolean-nya tidak dapat dibangun ulang dari slider.
- Resolusi facet dapat diubah pada bola dan Boolean Subtract dengan sphere. Facet torus/ellipsoid dan Boolean cutter lainnya memakai resolusi mesh sumber.
- Dome, bola, dan mesh lengkung lain memakai jaring facet aproksimasi, bukan gore segmentation non-overlap yang dijamin. Group, Union, Intersection, dan seleksi multi-objek belum tersedia.

Perluas setiap keluarga melalui modul model, bukan dengan menambahkan cabang geometri hardcoded di UI. Semua fitur yang belum didukung harus tetap diberi status aproksimasi atau unsupported.
