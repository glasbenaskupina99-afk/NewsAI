# How the 3D maid was made

`public/game/maid.glb` is a skinned mesh (18 bones) rebuilt from the reference picture.
Set `MAID_WORK` to a working folder with `tsr_in/maid.jpg` (picture) and `mask_b.png` (BiRefNet matte), then run the scripts in order.

1-2: mesh from the picture with TripoSG (MIT, weights `VAST-AI/TripoSG`)
3-5: fit the camera, then warp the mesh until its outline matches the picture (IoU 0.99)
6-7: texture atlas: the picture itself, a painted back, and the parts the picture hides
8-9: decimate, skeleton, skin weights, texture sources per face, duster fibres, GLB
10: import into Blender, save `maid.blend`, render a check image

`maidRig.ts` animates the bones. The bind pose is the pose in the picture.
In the Grok project copy `LibraryGame.tsx` and `maidRig.ts` to `src/game/` and `public/game/maid.glb` to `public/game/`.
