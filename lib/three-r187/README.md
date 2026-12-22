# Vendored Three.js r187 (experimental branch)

The local WebGL runtime and glTF loader are a subset of the
official MIT-licensed [three@0.187.0](https://www.npmjs.com/package/three/v/0.187.0)
release, corresponding to upstream [r187](https://github.com/mrdoob/three.js/releases/tag/r187).
The npm distribution no longer bundles minified WebGL builds; these are the
upstream ES modules minified separately with esbuild 0.28.2 (ES module format,
legal comments retained, no bundling), leaving the addon sources untouched.
The game's browser entry uses an import map
and a small local bootstrap, with no Three.js CDN or build step.

Tarball: https://registry.npmjs.org/three/-/three-0.187.0.tgz

Verified npm integrity:

- SHA-1: `face29ee2de9bcc31a1b573a76f224e35e0b2894`
- SHA-512 (base64): `Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==`

The vendored subset includes the WebGL renderer, core module, GLTFLoader,
BufferGeometryUtils, SkeletonUtils and the upstream MIT license. The local
package.json declares a self-referencing package scope for Node tests; the
bootstrap preserves the existing game's global THREE access pattern and
installs experimental lighting compatibility before game startup. No runtime
code is fetched from npm.

`UPSTREAM_SHA256SUMS` lists the upstream original file hashes.
`VENDORED_SHA256SUMS` lists the hashes of the actual committed files.
Reproduce the minified core and renderer by extracting the verified tarball and
running the following command for both `three.core.js` and `three.module.js`:

```sh
esbuild package/build/three.core.js --format=esm --minify --legal-comments=inline \
  --outfile=lib/three-r187/build/three.core.js
```
