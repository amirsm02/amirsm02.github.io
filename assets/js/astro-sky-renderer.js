window.astroSkyRenderer = (() => {
  "use strict";

  const { createCamera, createPlateProjection, dot, project, skyCoordinates, skyDirection } = window.astroSkyProjection;

  const toDegrees = 180 / Math.PI;
  const detailTextureLimit = 2048;
  const detailCacheLimit = 2;
  const deepColors = ["#e5edff", "#b5d0ff", "#ffd2a5", "#edf0ef"];
  const deepMagnitudeOrigin = 6;
  const deepMagnitudeScale = 50;
  const deepMagnitudeBin = 10;
  const deepMagnitudeLimit = 11;
  const starSprites = new Map();
  const moonRadius = .25 / toDegrees;
  const moonSampleCount = 128;
  const moonSamples = Array.from({ length: moonSampleCount }, (_, index) => {
    const angle = index * 2 * Math.PI / moonSampleCount;
    return [Math.sin(moonRadius) * Math.cos(angle), Math.sin(moonRadius) * Math.sin(angle)];
  });

  function angleBetween(a, b) {
    return Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * toDegrees;
  }

  function positionInView(point, camera, padding = 0) {
    return point && point.x >= -padding && point.x <= camera.width + padding
      && point.y >= -padding && point.y <= camera.height + padding;
  }

  function segmentInView(a, b, { width, height }, padding) {
    let near = 0;
    let far = 1;
    for (const [start, delta, limit] of [[a.x, b.x - a.x, width], [a.y, b.y - a.y, height]]) {
      if (delta === 0) {
        if (start < -padding || start > limit + padding) return false;
        continue;
      }
      const first = (-padding - start) / delta;
      const last = (limit + padding - start) / delta;
      near = Math.max(near, Math.min(first, last));
      far = Math.min(far, Math.max(first, last));
      if (near > far) return false;
    }
    return true;
  }

  function drawMoonOutline(context, camera, direction) {
    if (!direction) return false;
    const lineWidth = 1;
    const viewRadius = Math.atan(Math.hypot(camera.width + lineWidth, camera.height + lineWidth) / (2 * camera.focalLength));
    if (dot(camera.forward, direction) < Math.cos(viewRadius + moonRadius)) return false;

    const { right, up } = createCamera({ ...skyCoordinates(direction), width: 2, height: 2, fov: 90 });
    const center = direction.map(value => value * Math.cos(moonRadius));
    // Each sample is a quarter degree from the target, even away from the center of the view.
    const outline = moonSamples.map(([horizontal, vertical]) => project(center.map((value, index) => (
      value + horizontal * right[index] + vertical * up[index]
    )), camera));
    if (!outline.some((point, index) => segmentInView(outline.at(index - 1), point, camera, lineWidth / 2))) return false;

    context.save();
    context.lineWidth = lineWidth;
    context.strokeStyle = "rgba(232, 232, 232, .56)";
    context.beginPath();
    for (const point of outline) context.lineTo(point.x, point.y);
    context.closePath();
    context.stroke();
    context.restore();
    return true;
  }

  function prepareCatalog({ stars = [], constellations = [] }) {
    return {
      stars: stars.map(([ra, dec, magnitude, color]) => ({
        direction: skyDirection(ra, dec),
        magnitude,
        color: color == null ? "#e5edff" : color < 0.35 ? "#b5d0ff" : color > 0.95 ? "#ffd2a5" : "#edf0ef"
      })),
      constellations: constellations.map(({ name, segments }) => {
        const indices = [...new Set(segments.flat())];
        const center = [0, 0, 0];
        for (const index of indices) {
          skyDirection(...stars[index]).forEach((component, axis) => { center[axis] += component; });
        }
        const length = Math.hypot(...center);
        return { name, segments, direction: center.map(component => component / length) };
      })
    };
  }

  function prepareDeepCatalog({ cells = [] } = {}) {
    return cells.map(([ra, dec, radius, records]) => ({
      ra, dec, radius: radius / toDegrees, records, center: skyDirection(ra, dec), stars: null
    }));
  }

  function decodeDeepCell(cell) {
    const bytes = atob(cell.records);
    const count = bytes.length / 7;
    const directions = new Float32Array(count * 3);
    const magnitudes = new Uint8Array(count);
    const colors = new Uint8Array(count);
    for (let index = 0; index < count; index += 1) {
      const offset = index * 7;
      const raOffset = bytes.charCodeAt(offset) + 256 * bytes.charCodeAt(offset + 1) + 65536 * bytes.charCodeAt(offset + 2);
      const decOffset = bytes.charCodeAt(offset + 3) + 256 * bytes.charCodeAt(offset + 4);
      const ra = cell.ra + (raOffset - 8388608) / 10000;
      const dec = cell.dec + (decOffset - 32768) / 10000;
      directions.set(skyDirection(ra, dec), index * 3);
      magnitudes[index] = bytes.charCodeAt(offset + 5);
      const encodedColor = bytes.charCodeAt(offset + 6);
      const color = encodedColor / 50 - .5;
      colors[index] = encodedColor === 255 ? 0 : color < .35 ? 1 : color > .95 ? 2 : 3;
    }
    return { directions, magnitudes, colors };
  }

  function starSprite(color) {
    if (starSprites.has(color)) return starSprites.get(color);
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const ctx = sprite.getContext("2d");
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, color);
    glow.addColorStop(.23, color + "f5");
    glow.addColorStop(.5, color + "80");
    glow.addColorStop(.75, color + "20");
    glow.addColorStop(1, color + "00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
    starSprites.set(color, sprite);
    return sprite;
  }

  function drawDeepStars(context, camera, cells, pixelRatio, { viewRadius, zoomStops, sizeGain, alphaGain }) {
    if (!cells?.length) return;

    const fullDepth = Math.min(deepMagnitudeLimit + .1, 8.05 + .95 * zoomStops);
    const fadeWidth = .4;
    const cutoff = Math.round((Math.min(deepMagnitudeLimit, fullDepth + fadeWidth) - deepMagnitudeOrigin) * deepMagnitudeScale);
    const direction = [0, 0, 0];
    const pointsByStyle = [];

    for (const cell of cells) {
      if (dot(camera.forward, cell.center) < Math.cos(viewRadius + cell.radius)) continue;
      const { directions, magnitudes, colors } = cell.stars ??= decodeDeepCell(cell);
      for (let index = 0; index < magnitudes.length; index += 1) {
        const magnitude = magnitudes[index];
        if (magnitude > cutoff) break;
        direction[0] = directions[index * 3];
        direction[1] = directions[index * 3 + 1];
        direction[2] = directions[index * 3 + 2];
        const point = project(direction, camera);
        if (!positionInView(point, camera, sizeGain)) continue;
        const style = Math.floor(magnitude / deepMagnitudeBin) * deepColors.length + colors[index];
        const points = pointsByStyle[style] ??= [];
        points.push(point.x, point.y);
      }
    }

    for (const [style, points] of pointsByStyle.entries()) {
      if (!points) continue;
      const magnitude = deepMagnitudeOrigin + (Math.floor(style / deepColors.length) + .5) * deepMagnitudeBin / deepMagnitudeScale;
      const fade = Math.min(1, Math.max(0, (fullDepth + fadeWidth - magnitude) / fadeWidth));
      if (!fade) continue;
      const color = deepColors[style % deepColors.length];
      context.globalAlpha = .38 * Math.pow(.80, magnitude - deepMagnitudeOrigin) * alphaGain * fade;
      const backingSize = Math.max(1, (.96 - .055 * (magnitude - deepMagnitudeOrigin)) * sizeGain * pixelRatio);
      const centerOffset = Math.round(backingSize) % 2 / 2;
      const size = backingSize / pixelRatio;
      if (size >= 1.4) {
        const sprite = starSprite(color);
        for (let index = 0; index < points.length; index += 2) {
          context.drawImage(sprite, points[index] - size, points[index + 1] - size, size * 2, size * 2);
        }
        continue;
      }
      // Keep the smallest marks aligned to backing pixels so they remain visible at wide angles.
      context.fillStyle = color;
      for (let index = 0; index < points.length; index += 2) {
        const x = (Math.round(points[index] * pixelRatio - centerOffset) + centerOffset - backingSize / 2) / pixelRatio;
        const y = (Math.round(points[index + 1] * pixelRatio - centerOffset) + centerOffset - backingSize / 2) / pixelRatio;
        context.fillRect(x, y, size, size);
      }
    }
    context.globalAlpha = 1;
  }

  function preparePlate(wcs) {
    const toSky = createPlateProjection(wcs);
    const { width, height } = wcs;
    const sample = (u, v) => toSky(width * u, height * v);
    const direction = toSky(width / 2, height / 2);
    const corners = [[0, 0], [width, 0], [width, height], [0, height]].map(([x, y]) => toSky(x, y));
    const radius = Math.max(...corners.map(corner => angleBetween(direction, corner)));
    const steps = radius > 9 ? 22 : 5;
    const mesh = Array.from({ length: steps + 1 }, (_, y) =>
      Array.from({ length: steps + 1 }, (_, x) => toSky(width * x / steps, height * y / steps))
    );
    const perimeter = [];
    for (let index = 0; index < steps; index += 1) perimeter.push(mesh[0][index]);
    for (let index = 0; index < steps; index += 1) perimeter.push(mesh[index][steps]);
    for (let index = steps; index > 0; index -= 1) perimeter.push(mesh[steps][index]);
    for (let index = steps; index > 0; index -= 1) perimeter.push(mesh[index][0]);
    return { direction, radius, steps, mesh, perimeter, sample, sourceSize: Math.max(width, height) };
  }

  function drawStars(context, camera, catalog, showLines, pixelRatio) {
    const { width, height, fov, focalLength } = camera;
    const viewRadius = Math.atan(Math.hypot(width, height) / (2 * focalLength));
    const zoomStops = Math.log2(34 / (viewRadius * toDegrees));
    const markZoom = Math.min(5, Math.max(0, zoomStops));
    const alphaGain = 1 + .09 * markZoom;
    // Increase the apparent width with each halving of the field, including at the deepest zoom.
    const sizeGain = 1 + .44 * Math.max(0, zoomStops);
    const deepCullRadius = Math.atan((Math.hypot(width, height) / 2 + 2 * sizeGain) / focalLength);
    drawDeepStars(context, camera, catalog.deepStars, pixelRatio, { viewRadius: deepCullRadius, zoomStops, sizeGain, alphaGain });

    const limit = fov > 62 && !catalog.deepStars?.length ? 5.25 : 6;
    const points = catalog.stars.map(star =>
      star.magnitude <= limit || showLines ? project(star.direction, camera) : null
    );

    if (showLines) {
      context.strokeStyle = "rgba(116, 154, 191, .27)";
      context.lineWidth = 1;
      context.beginPath();
      for (const { segments } of catalog.constellations) {
        for (const [a, b] of segments) {
          const p = points[a], q = points[b];
          if (!p || !q || !(positionInView(p, camera, 100) || positionInView(q, camera, 100))) continue;
          context.moveTo(p.x, p.y);
          context.lineTo(q.x, q.y);
        }
      }
      context.stroke();

      context.fillStyle = "#819ab2";
      context.font = "12px system-ui, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      const labels = [];
      for (const { name, direction } of catalog.constellations) {
        const point = project(direction, camera);
        if (!positionInView(point, camera, -18) || point.y < 48 || point.y > height - 65) continue;
        const halfWidth = context.measureText(name).width / 2 + 8;
        if (point.x - halfWidth < 0 || point.x + halfWidth > width) continue;
        if (labels.some(label => Math.abs(label.y - point.y) < 23 && Math.abs(label.x - point.x) < label.halfWidth + halfWidth)) continue;
        labels.push({ x: point.x, y: point.y, halfWidth });
        context.fillText(name, point.x, point.y);
      }
    }

    for (const [index, star] of catalog.stars.entries()) {
      if (star.magnitude > limit) break;
      const point = points[index];
      if (!positionInView(point, camera, 4.9 * sizeGain)) continue;
      const brightness = Math.max(0, 6 - star.magnitude);
      const diameter = 2 * Math.min(2.45, .54 + .12 * Math.pow(brightness, 1.46)) * sizeGain;
      context.globalAlpha = Math.min(1, (.46 + .145 * brightness) * alphaGain);
      context.drawImage(starSprite(star.color), point.x - diameter, point.y - diameter, diameter * 2, diameter * 2);
    }
    context.globalAlpha = 1;
  }

  function softenEdges(image, limit = Infinity, previewSize) {
    const scale = Math.min(1, limit / Math.max(image.naturalWidth, image.naturalHeight));
    const texture = document.createElement("canvas");
    texture.width = Math.max(1, Math.round(image.naturalWidth * scale));
    texture.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = texture.getContext("2d");
    const { width, height } = texture;
    if (!context) return null;
    context.drawImage(image, 0, 0, width, height);
    context.globalCompositeOperation = "destination-in";
    const featherRatio = previewSize ? Math.max(width, height) / previewSize : 1;
    const feather = Math.min(0.10 * Math.min(width, height), 70 * featherRatio);

    for (const [x, y, size] of [[width, 0, width], [0, height, height]]) {
      const fade = context.createLinearGradient(0, 0, x, y);
      fade.addColorStop(0, "transparent");
      fade.addColorStop(feather / size, "#fff");
      fade.addColorStop(1 - feather / size, "#fff");
      fade.addColorStop(1, "transparent");
      context.fillStyle = fade;
      context.fillRect(0, 0, width, height);
    }
    return texture;
  }

  function boundsOf(points) {
    const visible = points.filter(Boolean);
    if (!visible.length) return null;
    return {
      left: Math.min(...visible.map(point => point.x)),
      right: Math.max(...visible.map(point => point.x)),
      top: Math.min(...visible.map(point => point.y)),
      bottom: Math.max(...visible.map(point => point.y))
    };
  }

  function boundsInView(bounds, camera) {
    return bounds && bounds.right >= 0 && bounds.bottom >= 0 && bounds.left <= camera.width && bounds.top <= camera.height;
  }

  function projectPerimeter(perimeter, camera) {
    const near = .025;
    const outline = [];
    let previous = perimeter.at(-1);
    let previousDepth = dot(previous, camera.forward);
    for (const direction of perimeter) {
      const depth = dot(direction, camera.forward);
      if ((depth >= near) !== (previousDepth >= near)) {
        const fraction = (near - previousDepth) / (depth - previousDepth);
        const intersection = previous.map((component, index) => component + fraction * (direction[index] - component));
        outline.push(project(intersection, camera));
      }
      if (depth >= near) outline.push(project(direction, camera));
      previous = direction;
      previousDepth = depth;
    }
    return outline;
  }

  function clipTriangle(context, a, b, c) {
    const x = (a.x + b.x + c.x) / 3;
    const y = (a.y + b.y + c.y) / 3;
    context.beginPath();
    for (const point of [a, b, c]) {
      const scale = .7 / Math.max(.7, Math.hypot(point.x - x, point.y - y));
      context.lineTo(point.x + (point.x - x) * scale, point.y + (point.y - y) * scale);
    }
    context.closePath();
    context.clip();
  }

  function drawTriangle(context, texture, a, b, c, x, y, dx, dy) {
    context.save();
    // Slightly overlap neighboring triangles to avoid anti-aliased seams.
    clipTriangle(context, a, b, c);
    const xx = (b.x - a.x) / dx;
    const xy = (b.y - a.y) / dx;
    const yx = (c.x - a.x) / dy;
    const yy = (c.y - a.y) / dy;
    context.transform(xx, xy, yx, yy, a.x - xx * x - yx * y, a.y - xy * x - yy * y);
    context.drawImage(texture, 0, 0);
    context.restore();
  }

  function drawTexture(context, camera, { plate }, texture) {
    const { steps, mesh, sample } = plate;
    const points = mesh.map(row => row.map(direction => project(direction, camera)));
    const dx = texture.width / steps;
    const dy = texture.height / steps;

    function drawCell(a, b, c, d, x, y, w, h, levels) {
      if (![a, b, c, d].every(point => point && point.depth > .025)) return;
      const bounds = boundsOf([a, b, c, d]);
      if (!boundsInView(bounds, camera)) return;
      if (levels && Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top) > 155) {
        const halfWidth = w / 2, halfHeight = h / 2;
        const halfwayX = x + halfWidth, halfwayY = y + halfHeight;
        const midpoint = (px, py) => project(sample(px / texture.width, py / texture.height), camera);
        const top = midpoint(halfwayX, y), bottom = midpoint(halfwayX, y + h);
        const left = midpoint(x, halfwayY), right = midpoint(x + w, halfwayY);
        const center = midpoint(halfwayX, halfwayY);
        drawCell(a, top, left, center, x, y, halfWidth, halfHeight, levels - 1);
        drawCell(top, b, center, right, halfwayX, y, halfWidth, halfHeight, levels - 1);
        drawCell(left, center, c, bottom, x, halfwayY, halfWidth, halfHeight, levels - 1);
        drawCell(center, right, bottom, d, halfwayX, halfwayY, halfWidth, halfHeight, levels - 1);
        return;
      }
      drawTriangle(context, texture, a, b, c, x, y, w, h);
      drawTriangle(context, texture, d, c, b, x + w, y + h, -w, -h);
    }

    for (let y = 0; y < steps; y += 1) {
      for (let x = 0; x < steps; x += 1) {
        const a = points[y][x], b = points[y][x + 1];
        const c = points[y + 1][x], d = points[y + 1][x + 1];
        drawCell(a, b, c, d, x * dx, y * dy, dx, dy, 5);
      }
    }
  }

  function isInside(point, outline) {
    let inside = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
      const a = outline[i], b = outline[j];
      if ((a.y > point.y) !== (b.y > point.y)
        && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }

  function createSkyRenderer(canvas, requestRender) {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Canvas is unavailable");
    const scratch = document.createElement("canvas");
    const scratchContext = scratch.getContext("2d");
    const previews = new Map();
    const details = new Map();
    const unavailableDetails = new Set();
    let wantedDetail;
    let detailTimer;
    let loadingDetail = false;
    let footprints = [];

    function getPreview(entry) {
      if (previews.has(entry.id)) return previews.get(entry.id);
      previews.set(entry.id, null);
      const image = new Image();
      image.decoding = "async";
      image.onload = () => {
        previews.set(entry.id, softenEdges(image));
        requestRender();
      };
      image.src = entry.thumbnail;
      return null;
    }

    function getDetail(id) {
      const texture = details.get(id);
      if (texture) {
        details.delete(id);
        details.set(id, texture);
      }
      return texture;
    }

    function loadDetail() {
      detailTimer = undefined;
      const { entry, previewSize } = wantedDetail;
      const image = new Image();
      loadingDetail = true;
      image.decoding = "async";
      image.fetchPriority = "low";

      function finish() {
        loadingDetail = false;
        requestRender();
      }

      image.onload = () => {
        if (wantedDetail?.entry.id === entry.id) {
          const texture = softenEdges(image, detailTextureLimit, previewSize);
          if (texture && Math.max(texture.width, texture.height) > previewSize) {
            if (details.size >= detailCacheLimit) {
              const oldest = details.keys().next().value;
              const evicted = details.get(oldest);
              evicted.width = evicted.height = 0;
              details.delete(oldest);
            }
            details.set(entry.id, texture);
          } else {
            unavailableDetails.add(entry.id);
          }
        }
        finish();
      };
      image.onerror = () => {
        unavailableDetails.add(entry.id);
        finish();
      };
      image.src = entry.detailSrc;
    }

    function queueDetail(candidate) {
      if (candidate?.entry.id !== wantedDetail?.entry.id) {
        clearTimeout(detailTimer);
        detailTimer = undefined;
      }
      wantedDetail = candidate;
      if (!candidate || detailTimer !== undefined || loadingDetail) return;
      const { id } = candidate.entry;
      if (details.has(id) || unavailableDetails.has(id)) return;
      // Wait for the view to settle before loading a larger texture.
      detailTimer = setTimeout(loadDetail, 180);
    }

    function draw(camera, catalog, entries, { pixelRatio, showLines, showImages, highlighted, selected, moonCenter }) {
      const { width, height } = camera;
      if (scratch.width !== canvas.width || scratch.height !== canvas.height) {
        scratch.width = canvas.width;
        scratch.height = canvas.height;
      }
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      const backdrop = context.createRadialGradient(width * .46, height * .45, 0, width * .46, height * .45, Math.hypot(width, height) * .65);
      backdrop.addColorStop(0, "#101214");
      backdrop.addColorStop(.7, "#0b0c0e");
      backdrop.addColorStop(1, "#060708");
      context.fillStyle = backdrop;
      context.fillRect(0, 0, width, height);
      drawStars(context, camera, catalog, showLines, pixelRatio);

      footprints = [];
      if (!showImages) {
        queueDetail();
        return drawMoonOutline(context, camera, moonCenter);
      }
      const diagonalScale = Math.hypot(width, height) / (2 * camera.focalLength);
      const diagonalFov = Math.atan(diagonalScale) * toDegrees;

      for (const entry of entries) {
        const { plate } = entry;
        if (!plate || angleBetween(camera.forward, entry.direction) > diagonalFov + plate.radius + 3) continue;
        // A wide-field thumbnail becomes a blur when the view covers only a small part of it.
        const magnification = Math.tan(plate.radius / toDegrees) / diagonalScale;
        const opacity = plate.radius > 9 ? .82 * Math.max(0, Math.min(1, (7 - magnification) / 4)) : 1;
        if (!opacity) continue;
        const anchor = project(entry.direction, camera);
        const outline = projectPerimeter(plate.perimeter, camera);
        const bounds = boundsOf(outline);
        const size = bounds ? Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top) : 0;
        if (!positionInView(anchor, camera, 18) && !boundsInView(bounds, camera)) continue;
        footprints.push({ entry, anchor, outline, size, opacity, magnification });
      }
      footprints.sort((a, b) => b.size - a.size);

      // Draw detailed fields over wider ones. Feathered edges soften each boundary.
      const center = { x: width / 2, y: height / 2 };
      let detailCandidate;
      for (const { entry, outline, size, opacity, magnification } of footprints) {
        if (size < 10) continue;
        const preview = getPreview(entry);
        if (!preview) continue;
        const previewSize = Math.max(preview.width, preview.height);
        const needsDetail = entry.detailSrc && entry.plate.sourceSize > previewSize
          && size * pixelRatio > 1.15 * previewSize && (entry.plate.radius <= 9 || magnification > 2);
        const selectedCandidate = detailCandidate && detailCandidate.entry.id === selected;
        if (needsDetail && (entry.id === selected || (!selectedCandidate && isInside(center, outline)))) {
          detailCandidate = { entry, previewSize };
        }
        const texture = (needsDetail && getDetail(entry.id)) || preview;
        scratchContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        scratchContext.clearRect(0, 0, width, height);
        drawTexture(scratchContext, camera, entry, texture);
        context.globalAlpha = opacity;
        context.drawImage(scratch, 0, 0, width, height);
      }
      queueDetail(detailCandidate);
      context.globalAlpha = 1;

      for (const { entry, anchor, outline, size } of footprints) {
        if (size >= 18) {
          context.lineWidth = 1;
          context.strokeStyle = "#d6d6d6";
          context.globalAlpha = entry.id === highlighted ? .5 : .28;
          context.beginPath();
          for (const point of outline) context.lineTo(point.x, point.y);
          context.closePath();
          context.stroke();
        }
        if (positionInView(anchor, camera, 12) && size < 18) {
          const active = entry.id === highlighted || entry.id === selected;
          context.lineWidth = active ? 1.5 : 1;
          context.strokeStyle = active ? "#c3eeff" : "#76b9cf";
          context.globalAlpha = active ? 1 : .57;
          const radius = active ? 6 : 4;
          context.beginPath();
          context.moveTo(anchor.x, anchor.y - radius);
          context.lineTo(anchor.x + radius, anchor.y);
          context.lineTo(anchor.x, anchor.y + radius);
          context.lineTo(anchor.x - radius, anchor.y);
          context.closePath();
          context.fillStyle = "#101b28";
          context.fill();
          context.stroke();
        }
      }
      context.globalAlpha = 1;
      return drawMoonOutline(context, camera, moonCenter);
    }

    function hitTest(point, tolerance) {
      let nearestMarker = null;
      let distance = tolerance;
      for (const { entry, anchor, size } of footprints) {
        if (!anchor || size >= 18) continue;
        const nextDistance = Math.hypot(point.x - anchor.x, point.y - anchor.y);
        if (nextDistance < distance) {
          distance = nextDistance;
          nearestMarker = entry;
        }
      }
      if (nearestMarker) return nearestMarker;
      for (let index = footprints.length - 1; index >= 0; index -= 1) {
        const { entry, outline } = footprints[index];
        if (isInside(point, outline)) return entry;
      }
      return null;
    }

    return { draw, hitTest };
  }

  return { createSkyRenderer, prepareCatalog, prepareDeepCatalog, preparePlate };
})();
