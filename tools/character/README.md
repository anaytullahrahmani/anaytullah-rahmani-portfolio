# Character pipeline — `developer-character.glb`

Builds the rigged, stylised 3D character used by the cinematic intro.

## What it is
- **Base:** the MakeHuman `hm08` base mesh, skeleton (`default.mhskel`, 163 bones) and skin weights — all released by the MakeHuman project under **CC0**.
- **Likeness:** sculpted with MakeHuman shape targets (South Asian blend, oval face, nose, lips, eyes, jaw) toward the owner's two reference images. Settings live in `likeness.py`.
- **Dressed procedurally** (`build_character.py`): black button-up shirt with an open V-collar, placket, buttons and rolled sleeves; beige trousers; grey/white lofted sneakers; black wristwatch; black rectangular glasses; short hair with a swept-up quiff; thin moustache, chin beard and light jaw stubble; brows.
- **Output:** a skinned GLB with world-aligned bones (`upperarm01_L`, `lowerarm01_L`, `head`, `spine02`, …), compact `KHR_mesh_quantization` encoding (~1.5 MB, ~1.15 MB gzipped).

It is a stylised approximation driven by the references — not a photogrammetric scan, so it does not reproduce the owner's exact face.

## Rebuild
```bash
# one-time: fetch the CC0 MakeHuman data (only the folders needed)
git clone --depth 1 --filter=blob:none --sparse https://github.com/makehumancommunity/makehuman mh
cd mh && git sparse-checkout set makehuman/data/3dobjs makehuman/data/rigs makehuman/data/eyes makehuman/data/targets && cd ..

pip install numpy scipy pillow
python3 tools/character/build_character.py mh/makehuman/data public/models/character/developer-character.glb
```
Tweak `likeness.py` (shape targets and weights) or `COLORS` in `build_character.py`, then rebuild.
`DEBUG_MASKS=1` colours the beard/lip/brow masks on the skin for tuning.

## Replacing it with a professional model
Drop any rigged GLB at `public/models/character/developer-character.glb`. The scene:
- finds bones by MakeHuman names **or** Mixamo names (`LeftArm`, `LeftForeArm`, `Head`, `Spine1`, …, with or without the `mixamorig` prefix);
- plays an `Idle` clip through `AnimationMixer` if the file has one, driven by the master timeline time (stays in sync with `animationSpeed`);
- applies the procedural absorption / turn poses on top.

If a replacement uses non-identity bone rest rotations (most Mixamo exports), the pose angles in `hero-scene.ts → applyPose()` may need sign/axis adjustment.
