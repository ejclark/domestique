/** The parts of three.js the lifter uses. tools/lifter3d/vendor.mjs packs just these into vendor/three.js. */
export {
  WebGLRenderer, Scene, PerspectiveCamera, SkinnedMesh, Skeleton, Bone, Mesh, Group, BufferGeometry, BufferAttribute,
  MeshStandardMaterial, ShadowMaterial, MeshBasicMaterial, DirectionalLight, HemisphereLight, SpotLight, Color, Matrix4, Vector3, Quaternion, Shape, Path,
  ExtrudeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, LatheGeometry, PlaneGeometry, BoxGeometry, Vector2,
  PCFShadowMap, ACESFilmicToneMapping, NeutralToneMapping, SRGBColorSpace, DoubleSide, BackSide, LessEqualDepth, AdditiveBlending, PMREMGenerator, CanvasTexture, ShaderChunk,
} from 'three';
