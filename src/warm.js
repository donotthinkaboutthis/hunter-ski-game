// Everything the game can ever show goes through the graphics card once while the loading bar is still up: the shaders are built, shapes and pictures
// are handed over. Left to the moment when a thing first comes into sight, an animal, a house round the corner, the rocket, each of them stops the ride.
import * as THREE from '../vendor/three.module.js';

const rest = ms => new Promise(r => setTimeout(r, ms));

// tell(v): how far it has come, 0..1
export async function warm(g, tell) {
  const { r, film, tracks, shadow, scene, cast, cam } = g, gl = r.getContext(), post = new THREE.Scene(); for (const m of [film.down, film.blur, film.final, ...(g.fx ? [g.fx.veil, g.fx.soft] : [])]) post.add(new THREE.Mesh(film.mesh.geometry, m));
  for (const [rt, s, c] of [[film.hdr, scene, cam], [shadow.rt, cast, shadow.cam], [tracks.rt, tracks.scene, tracks.cam], [null, post, film.cam]]) { r.setRenderTarget(rt); r.compile(s, c); await rest(0); }
  // the browser builds them side by side in the background, and says which are done
  const P = r.info.programs, end = performance.now() + 9e4; for (;;) { const left = P.filter(p => !p.isReady()).length; tell(1 - left / P.length); if (!left || performance.now() > end) break; await rest(40); }
  // the first picture as it will be, then one with every single thing in it, whether it can be seen from here or not
  g.advance(1 / 60); tracks.add(g.ride.x, g.ride.z, g.ride.x + .2, g.ride.z, .1, 0, 0); g.draw(); await rest(0);
  const back = [], set = (o, k, v) => { if (o[k] !== v) { const was = o[k]; back.push(() => { o[k] = was; }); o[k] = v; } };
  for (const root of [scene, cast]) root.traverse(o => { set(o, 'visible', true); if (!o.isMesh) return; set(o, 'frustumCulled', false); if (o.geometry.isInstancedBufferGeometry && !(o.geometry.instanceCount > 0)) set(o.geometry, 'instanceCount', 1); });
  r.setRenderTarget(shadow.rt); r.render(cast, shadow.cam); await rest(0); r.setRenderTarget(film.hdr); r.render(scene, cam); r.setRenderTarget(null); for (const f of back.reverse()) f();
  // and wait until the card has really done all of it
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; s && i < 600; i++) { await rest(20); if (gl.clientWaitSync(s, 0, 0) !== gl.TIMEOUT_EXPIRED) break; } if (s) gl.deleteSync(s); g.draw();
}

// what only the graphics card needs from now on does not have to lie in the browser's memory a second time
export function lighten(meshes, textures) {
  for (const m of meshes) for (const a of Object.values(m.geometry.attributes)) if (a.usage === THREE.StaticDrawUsage) a.array = null; for (const t of textures) if (t?.image?.data) t.image.data = null;
}
