# Offline materials

Poly Haven CC0 assets, acquired as 1K OpenGL normal, roughness and diffuse JPEGs or 1K Radiance HDR. Files were compared with the checksums from the Poly Haven asset API at download. The CC0 public domain dedication is at https://creativecommons.org/publicdomain/zero/1.0/

- https://polyhaven.com/a/kloppenheim_06_puresky
- https://polyhaven.com/a/asphalt_02
- https://polyhaven.com/a/bark_brown_02
- https://polyhaven.com/a/coast_sand_01
- https://polyhaven.com/a/concrete_floor_worn_001
- https://polyhaven.com/a/concrete_wall_008
- https://polyhaven.com/a/denim_fabric
- https://polyhaven.com/a/leafy_grass

The game uses all seven diffuse textures and uses the normal and roughness channels for the street, pavement, masonry and clothing. The build includes all downloaded channels so they remain available locally. The city retains its existing world scale, camera controls and collision dimensions.

### Cropped face and hand surfaces

MakeHuman community hm08 base mesh, explicitly CC0 in the OBJ header since September 2020. Source https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj (SHA-256 8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c). Only cropped head and hand data are quantized in src/anatomy.js. Hair, shading, clothing, gait and attachment points are procedural.
- https://polyhaven.com/a/rock_face_03 (diffuse and roughness only)
