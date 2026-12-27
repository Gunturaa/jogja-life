import * as THREE from 'three';

// Convert CUBICSPLINE quaternion tracks with sign flips into hemisphere-continuous SLERP tracks.
export function sanitizeAnimationClips(clips: THREE.AnimationClip[]): THREE.AnimationClip[] {
  return clips.map((clip) => {
    const cleanTracks = clip.tracks.map((track) => {
      const count = track.times.length;
      if (count === 0) return track;

      const stride = Math.round(track.values.length / count);

      if (track instanceof THREE.QuaternionKeyframeTrack && (stride === 4 || stride === 12)) {
        const offset = stride === 12 ? 4 : 0;
        const out = new Float32Array(count * 4);
        let prevX = 0;
        let prevY = 0;
        let prevZ = 0;
        let prevW = 1;

        for (let i = 0; i < count; i++) {
          const base = i * stride + offset;
          let x = track.values[base];
          let y = track.values[base + 1];
          let z = track.values[base + 2];
          let w = track.values[base + 3];

          const len = Math.hypot(x, y, z, w) || 1;
          x /= len;
          y /= len;
          z /= len;
          w /= len;

          if (i > 0 && prevX * x + prevY * y + prevZ * z + prevW * w < 0) {
            x = -x;
            y = -y;
            z = -z;
            w = -w;
          }

          prevX = x;
          prevY = y;
          prevZ = z;
          prevW = w;

          out[i * 4] = x;
          out[i * 4 + 1] = y;
          out[i * 4 + 2] = z;
          out[i * 4 + 3] = w;
        }

        return new THREE.QuaternionKeyframeTrack(track.name, track.times.slice(), out);
      }

      if (track instanceof THREE.VectorKeyframeTrack && stride === 9) {
        const out = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          const base = i * 9 + 3;
          out[i * 3] = track.values[base];
          out[i * 3 + 1] = track.values[base + 1];
          out[i * 3 + 2] = track.values[base + 2];
        }
        return new THREE.VectorKeyframeTrack(track.name, track.times.slice(), out);
      }

      return track.clone();
    });

    return new THREE.AnimationClip(clip.name, clip.duration, cleanTracks);
  });
}
