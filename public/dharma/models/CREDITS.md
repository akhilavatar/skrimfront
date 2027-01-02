# Gita cast: where it comes from

`gita-cast.glb` (Krishna, Arjuna and the horse) is made from nothing by the
script `tools/gita-models/build_cast.py` in Blender 4.0 (free software; what
it makes belongs to whoever makes it), then compressed with gltfpack
(meshoptimizer, MIT). No base meshes, scans, textures, motion capture or
other people's art went into it, so it is Skrim's own work with no outside
licence to follow.

The chariot, armies, sky, earth, wood, gold and silk are built in code at
run time (`src/lib/dharma/chariot3d.ts`, `src/lib/dharma/kuru/`), using only
three.js (MIT).

To rebuild after changing the script:

    blender -b --python tools/gita-models/build_cast.py -- /tmp/gita-cast-raw.glb
    npx gltfpack -i /tmp/gita-cast-raw.glb -o public/dharma/models/gita-cast.glb -cc -kn -km

then raise `CAST_VERSION` in `src/lib/dharma/kuru/loader.ts`.

Look: calm, idealised figures in the manner of temple painting. Before
launch, someone who knows the tradition (a priest or scholar) should look at
Krishna's and Arjuna's appearance.
