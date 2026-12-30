# Canonical signature character render inputs

This offline Blender pipeline is intentionally not a gameplay engine. The approved
lean anatomical model and original Cygnus blue shirt, red scarf, worn trousers,
brown boots and backpack are supplied in `Drifter-Signature-Source.zip`. Do not
replace the original painted directional artworks with regenerated images.

To reproduce, extract the approved source into a staging root such that the four
outfit .blend files are in `weatherproof/clothingv4/` and `head/` in the bundle
is `weatherproof/head/`. Extract the older approved B8/V4 motion source zips under
`animation-sources/<zip basename>/`:

- Drifter-B8-Repair-Source.zip
- Drifter-Aligned-Sprint-Source.zip
- Drifter-B8-Actions-Source.zip
- Drifter-B8-Combat-Source.zip
- Drifter-Daily-Interaction-Source.zip
- Drifter-V4-Blender-Source.zip (including down/scalp art and exact roll/pickup)
- Companion-Affection-Source.zip

Set `DRIFTER_SOURCE_ROOT` to that staging root. Run each row in jobs.tsv:

```sh
while IFS="$(printf '\t')" read -r motion file count; do
  blender -b "$DRIFTER_SOURCE_ROOT/animation-sources/$file" -t 4 \
    -P tools/drifter_signature/render_signature.py -- "$motion" everyday "$count"
done < tools/drifter_signature/jobs.tsv
```

The renderer exports actual posed native transparent 128-pixel cells and projected
palm/ground sockets in `$DRIFTER_SOURCE_ROOT/signature-runtime/renders/everyday`.
Pack into a staging directory containing the pre-existing B8 manifest and socket
JSONs, not directly into the active directory:

```sh
DRIFTER_RENDER_ROOT="$DRIFTER_SOURCE_ROOT/signature-runtime" \
  python tools/drifter_signature/pack_signature.py /path/to/staging everyday
```

Inspect every packed action, compare composite companion contact, and test before
publishing. The runtime's versioned manifest keeps the older manifest intact for
rollback. Alternate outfit DCC sources are retained separately and are not enabled
as inventory/equipment states until their full animation, occlusion and weather
behavior are checked.
