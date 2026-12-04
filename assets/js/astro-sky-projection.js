window.astroSkyProjection = (() => {
  "use strict";

  const radians = Math.PI / 180;

  function dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function normalized(vector) {
    const length = Math.hypot(...vector);
    return vector.map(value => value / length);
  }

  function equatorialBasis(ra, dec) {
    const longitude = ra * radians;
    const latitude = dec * radians;
    const sinLongitude = Math.sin(longitude);
    const cosLongitude = Math.cos(longitude);
    const sinLatitude = Math.sin(latitude);
    const cosLatitude = Math.cos(latitude);
    return {
      center: [cosLatitude * cosLongitude, cosLatitude * sinLongitude, sinLatitude],
      east: [-sinLongitude, cosLongitude, 0],
      north: [-sinLatitude * cosLongitude, -sinLatitude * sinLongitude, cosLatitude]
    };
  }

  function skyDirection(ra, dec) {
    const longitude = ra * radians;
    const latitude = dec * radians;
    const cosLatitude = Math.cos(latitude);
    return [cosLatitude * Math.cos(longitude), cosLatitude * Math.sin(longitude), Math.sin(latitude)];
  }

  function skyCoordinates(direction) {
    const [x, y, z] = direction;
    const longitude = Math.atan2(y, x) / radians;
    return {
      ra: (longitude + 360) % 360,
      dec: Math.atan2(z, Math.hypot(x, y)) / radians
    };
  }

  // The observer looks out from the center of the celestial sphere, with east to the left.
  function createCamera({ ra, dec, fov, width, height, roll = 0 }) {
    const { center, east, north } = equatorialBasis(ra, dec);
    const cosRoll = Math.cos(roll * radians);
    const sinRoll = Math.sin(roll * radians);
    const focalLength = height / (2 * Math.tan(fov * radians / 2));
    return {
      ra, dec, fov, width, height, roll, focalLength,
      horizontalFov: 2 * Math.atan(width / (2 * focalLength)) / radians,
      forward: center,
      right: east.map((value, index) => -cosRoll * value + sinRoll * north[index]),
      up: north.map((value, index) => cosRoll * value + sinRoll * east[index])
    };
  }

  function project(direction, camera) {
    const depth = dot(direction, camera.forward);
    if (depth <= 1e-6) return null;

    const scale = camera.focalLength / depth;
    return {
      x: camera.width / 2 + scale * dot(direction, camera.right),
      y: camera.height / 2 - scale * dot(direction, camera.up),
      depth
    };
  }

  function unproject(x, y, camera) {
    const horizontal = (x - camera.width / 2) / camera.focalLength;
    const vertical = (camera.height / 2 - y) / camera.focalLength;
    return normalized(camera.forward.map((value, index) => (
      value + horizontal * camera.right[index] + vertical * camera.up[index]
    )));
  }

  // Rotate the full viewing frame so a dragged sky point stays under the pointer, even at the poles.
  function panCamera(camera, anchorDirection, x, y) {
    const from = unproject(x, y, camera);
    const rotation = cross(from, anchorDirection);
    const sine = Math.hypot(...rotation);
    const cosine = Math.max(-1, Math.min(1, dot(from, anchorDirection)));
    if (sine < 1e-12 && cosine > 0) return camera;

    const axis = sine >= 1e-12
      ? rotation.map(value => value / sine)
      : normalized(cross(from, Math.abs(from[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
    const rotate = vector => {
      const perpendicular = cross(axis, vector);
      const axial = dot(axis, vector) * (1 - cosine);
      return vector.map((value, index) => (
        value * cosine + perpendicular[index] * sine + axis[index] * axial
      ));
    };

    const { ra, dec } = skyCoordinates(rotate(camera.forward));
    const { east, north } = equatorialBasis(ra, dec);
    const right = rotate(camera.right);
    const roll = Math.atan2(dot(right, north), -dot(right, east)) / radians;
    return createCamera({ ...camera, ra, dec, roll });
  }

  function evaluateSip(terms, x, y) {
    let correction = 0;
    for (const [xExponent, yExponent, coefficient] of terms) {
      correction += coefficient * x ** xExponent * y ** yExponent;
    }
    return correction;
  }

  // Convert a position measured from the top-left image edge to an equatorial unit direction.
  function createPlateProjection({ height, crval, crpix, cd, sip }) {
    const { center, east, north } = equatorialBasis(...crval);
    const [referenceX, referenceY] = crpix;
    const [[cd11, cd12], [cd21, cd22]] = cd;
    const { a = [], b = [] } = sip ?? {};

    return (x, y) => {
      // FITS gives the first pixel's center the coordinate (1, 1) and counts rows upward.
      const offsetX = x + 0.5 - referenceX;
      const offsetY = height - y + 0.5 - referenceY;
      const correctedX = offsetX + evaluateSip(a, offsetX, offsetY);
      const correctedY = offsetY + evaluateSip(b, offsetX, offsetY);
      const xi = (cd11 * correctedX + cd12 * correctedY) * radians;
      const eta = (cd21 * correctedX + cd22 * correctedY) * radians;

      // TAN plane offsets in radians are lengths on the unit tangent plane.
      return normalized(center.map((value, index) => value + xi * east[index] + eta * north[index]));
    };
  }

  return { dot, skyDirection, skyCoordinates, createCamera, project, unproject, panCamera, createPlateProjection };
})();
