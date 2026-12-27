// Rich layered 2D Canvas renderer for Kar Bahçesi.
// Features perspective parallax, aurora twilight & sunlit summer transitions,
// cozy snow-buried cottage (no path in front!), lush pines, sculpted snowman
// with glowing lights & water puddle melting, detailed birds, and clean VFX.

import {
  getCameraParams,
  getHouseMetrics,
  getTreeMetrics,
  project,
  BIRD_MIN_SHOOT_DIST,
  distanceToBird,
} from "./world.js";

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRGB(c1, c2, t) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r},${g},${b})`;
}

function lerpRGBA(c1, c2, t, a1, a2) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  const a = lerp(a1, a2, t);
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

export class GardenRenderer {
  constructor() {
    this.stars = Array.from({ length: 64 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.44,
      r: 0.7 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 2.2,
    }));
    this.clouds = Array.from({ length: 6 }, (_, i) => ({
      x: i * 0.21 - 0.1,
      y: 0.08 + (i % 3) * 0.075,
      scale: 0.8 + (i % 3) * 0.28,
      speed: 0.004 + (i % 2) * 0.003,
    }));
    this.glints = Array.from({ length: 34 }, () => ({
      x: (Math.random() * 2 - 1) * 1.15,
      z: 0.18 + Math.random() * 0.78,
      phase: Math.random() * Math.PI * 2,
    }));
    this.grassBlades = Array.from({ length: 70 }, () => ({
      x: (Math.random() * 2 - 1) * 1.2,
      z: 0.18 + Math.random() * 0.79,
      h: 6 + Math.random() * 9,
      lean: (Math.random() - 0.5) * 6,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  render(ctx, width, height, scene) {
    const {
      time,
      seasonMix, // 0 winter .. 1 summer
      camera,
      world,
      state,
      clearMarks,
      snowflakes,
      pollen,
      particles,
      snowballs,
      smoke,
      fallenOrnaments,
      shovelAnim,
      airSweep,
      hoverPointer,
      activeTool,
      selectedSnowmanId,
      snowmanFx,
      draggingOrnament,
      tooCloseBirdId,
    } = scene;

    const cam = getCameraParams(width, height, camera);
    const snowCover = 1 - seasonMix;

    ctx.save();
    // 1. Sky backdrop
    this.drawSky(ctx, width, height, cam, seasonMix, time);

    // 2. Stars & aurora (winter) / sun rays (summer)
    this.drawCelestial(ctx, width, height, cam, seasonMix, time);

    // 3. Soft drifting clouds
    this.drawClouds(ctx, width, height, cam, seasonMix, time);

    // 4. Layered parallax mountain ridges
    this.drawMountains(ctx, width, height, cam, seasonMix);

    // 5. Rolling ground snow / meadow (NO path in front of the house!)
    this.drawGround(ctx, width, height, cam, seasonMix, snowCover, time, world, clearMarks);

    // 6. Shimmering water puddles where snowmen melted in summer
    for (const pd of state.puddles || []) {
      if (pd.alpha > 0.01) {
        this.drawPuddle(ctx, width, height, camera, pd, time, seasonMix);
      }
    }

    // 7. Depth-sorted world drawables (house, trees, snowmen, fallen ornaments, birds)
    const drawList = [];

    // Chimney smoke slightly behind roof front
    drawList.push({
      z: world.house.z - 0.01,
      draw: () => this.drawSmoke(ctx, width, height, camera, world.house, smoke, seasonMix),
    });

    // House (buried in snowdrifts at base, NO path in front!)
    drawList.push({
      z: world.house.z,
      draw: () => this.drawHouse(ctx, width, height, camera, world.house, snowCover, time, seasonMix),
    });

    // Trees
    for (const tree of world.trees) {
      drawList.push({
        z: tree.z,
        draw: () => this.drawTree(ctx, width, height, camera, tree, snowCover, time, seasonMix),
      });
    }

    // Fast running deer right in front of the house!
    if (world.deer && (world.deer.active || world.deer.hitFade > 0.02)) {
      drawList.push({
        z: world.deer.z,
        draw: () => this.drawDeer(ctx, width, height, camera, world.deer, seasonMix),
      });
    }

    // Multiple Snowmen
    for (const sm of state.snowmen || []) {
      const fx = snowmanFx?.get(sm.id) || { flash: 0, wobble: 0 };
      const isSelected = activeTool === "decorate" && sm.id === selectedSnowmanId;
      drawList.push({
        z: sm.z,
        draw: () =>
          this.drawSnowman(ctx, width, height, camera, sm, time, seasonMix, fx.flash, fx.wobble, isSelected),
      });
    }

    // Multiple Stone Towers (built in Summer!)
    for (const tw of state.stoneTowers || []) {
      const fx = snowmanFx?.get(`t${tw.id}`) || { flash: 0, wobble: 0 };
      drawList.push({
        z: tw.z,
        draw: () => this.drawStoneTower(ctx, width, height, camera, tw, seasonMix, fx.flash, fx.wobble),
      });
    }

    // Fallen ornaments on snow ground
    for (const orn of fallenOrnaments) {
      drawList.push({
        z: orn.z,
        draw: () => this.drawFallenOrnament(ctx, width, height, camera, orn, draggingOrnament === orn, time),
      });
    }

    // Birds (perched/flying/fallen) — always drawn slightly in front of their roof/tree perch!
    for (const bird of world.birds) {
      if (bird.state === "gone") continue;
      const sortZ = bird.state === "flying" || bird.state === "swooping" ? Math.max(bird.z, 0.92) : bird.z + 0.015;
      drawList.push({
        z: sortZ,
        draw: () => this.drawBird(ctx, width, height, camera, bird, time, tooCloseBirdId === bird.id, activeTool),
      });
    }

    // Sort far -> near
    drawList.sort((a, b) => a.z - b.z);
    for (const item of drawList) item.draw();

    // 8. Projectiles in flight (snowballs in Winter, stones in Summer)
    for (const sb of snowballs) {
      this.drawProjectile(ctx, sb);
    }

    // 9. Particles (snow scoops, clumps from trees, feathers, sparks)
    this.drawParticles(ctx, particles);

    // 10. Falling snow (winter) / floating pollen & butterflies (summer)
    if (snowCover > 0.03) {
      this.drawSnowflakes(ctx, width, height, snowflakes, snowCover);
    }
    if (seasonMix > 0.15) {
      this.drawPollen(ctx, width, height, pollen, seasonMix, time);
      this.drawButterflies(ctx, width, height, camera, world.butterflies, seasonMix, time);
    }

    // 11. Active air-sweep visual effect ("Kar temizle")
    if (airSweep && airSweep.alpha > 0.02) {
      this.drawAirSweep(ctx, airSweep, time);
    }

    // 12. Animated shovel scoop feedback near pointer
    if (shovelAnim && shovelAnim.alpha > 0.02) {
      this.drawShovelSwing(ctx, shovelAnim);
    }

    // 13. Subtle aiming cue when hovering with Snowman placement or Snowball
    if (hoverPointer && !draggingOrnament) {
      this.drawHoverHint(ctx, width, height, camera, hoverPointer, activeTool, state, world);
    }

    // 14. Soft cinematic vignette framing
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.32,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, seasonMix > 0.5 ? "rgba(18, 42, 40, 0.22)" : "rgba(4, 15, 30, 0.34)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    ctx.restore();
  }

  drawSky(ctx, width, height, cam, seasonMix, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, cam.horizonY + height * 0.18);
    grad.addColorStop(0, lerpRGB([11, 29, 58], [46, 134, 214], seasonMix));
    grad.addColorStop(0.45, lerpRGB([28, 66, 112], [96, 184, 240], seasonMix));
    grad.addColorStop(0.82, lerpRGB([120, 166, 206], [190, 229, 248], seasonMix));
    grad.addColorStop(1, lerpRGB([224, 218, 228], [255, 244, 210], seasonMix));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle aurora borealis ribbon during winter
    if (seasonMix < 0.85) {
      const auroraAlpha = (1 - seasonMix) * 0.22;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        const baseY = cam.horizonY * (0.28 + i * 0.14);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= width; x += 36) {
          const wave =
            Math.sin(x * 0.0045 + time * 0.28 + i * 2.1) * 24 +
            Math.cos(x * 0.009 - time * 0.18 + i) * 12;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(width, baseY - 70);
        ctx.lineTo(0, baseY - 70);
        ctx.closePath();

        const ag = ctx.createLinearGradient(0, baseY - 60, 0, baseY + 35);
        ag.addColorStop(0, "rgba(70, 225, 195, 0)");
        ag.addColorStop(0.55, i === 0 ? `rgba(76, 232, 200, ${auroraAlpha})` : `rgba(128, 175, 255, ${auroraAlpha * 0.8})`);
        ag.addColorStop(1, "rgba(70, 225, 195, 0)");
        ctx.fillStyle = ag;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawCelestial(ctx, width, height, cam, seasonMix, time) {
    // Twinkling stars fade out in summer
    if (seasonMix < 0.9) {
      const starFade = Math.max(0, 1 - seasonMix * 1.25);
      for (const s of this.stars) {
        const sx = ((s.x - cam.yawNorm * 0.04) + 1) % 1 * width;
        const sy = s.y * (cam.horizonY * 1.12);
        const tw = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
        ctx.fillStyle = `rgba(240, 248, 255, ${(tw * starFade * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Moon (winter) & Sun (summer) arc
    const cx = width * 0.78 - cam.yawNorm * width * 0.08;
    const cy = cam.horizonY * 0.42;

    if (seasonMix < 0.98) {
      const mAlpha = 1 - seasonMix;
      const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 115);
      halo.addColorStop(0, `rgba(232, 244, 255, ${(0.45 * mAlpha).toFixed(3)})`);
      halo.addColorStop(0.4, `rgba(165, 210, 255, ${(0.16 * mAlpha).toFixed(3)})`);
      halo.addColorStop(1, "rgba(165, 210, 255, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, 115, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(248, 252, 255, ${mAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 24 * cam.baseScale, 0, Math.PI * 2);
      ctx.fill();
      // Subtle lunar craters
      ctx.fillStyle = `rgba(204, 222, 240, ${(0.45 * mAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx - 7 * cam.baseScale, cy - 5 * cam.baseScale, 5.2 * cam.baseScale, 0, Math.PI * 2);
      ctx.arc(cx + 8 * cam.baseScale, cy + 6 * cam.baseScale, 4 * cam.baseScale, 0, Math.PI * 2);
      ctx.fill();
    }

    if (seasonMix > 0.02) {
      const sAlpha = seasonMix;
      const sunHalo = ctx.createRadialGradient(cx, cy, 12, cx, cy, 165);
      sunHalo.addColorStop(0, `rgba(255, 248, 196, ${(0.72 * sAlpha).toFixed(3)})`);
      sunHalo.addColorStop(0.32, `rgba(255, 216, 102, ${(0.28 * sAlpha).toFixed(3)})`);
      sunHalo.addColorStop(1, "rgba(255, 216, 102, 0)");
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(cx, cy, 165, 0, Math.PI * 2);
      ctx.fill();

      // Gentle sun rays
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.06);
      ctx.strokeStyle = `rgba(255, 244, 178, ${(0.22 * sAlpha).toFixed(3)})`;
      ctx.lineWidth = 4;
      for (let i = 0; i < 10; i++) {
        ctx.rotate((Math.PI * 2) / 10);
        ctx.beginPath();
        ctx.moveTo(34 * cam.baseScale, 0);
        ctx.lineTo(74 * cam.baseScale, 0);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = `rgba(255, 245, 185, ${sAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 29 * cam.baseScale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawClouds(ctx, width, height, cam, seasonMix, time) {
    for (const cl of this.clouds) {
      const driftX = ((cl.x + time * cl.speed - cam.yawNorm * 0.05) % 1.3 + 1.3) % 1.3 - 0.15;
      const x = driftX * width;
      const y = cl.y * cam.horizonY * 1.15;
      const s = cl.scale * cam.baseScale * 34;

      ctx.fillStyle = lerpRGBA([205, 224, 245], [255, 255, 255], seasonMix, 0.24, 0.72);
      ctx.beginPath();
      ctx.ellipse(x, y, s * 1.5, s * 0.56, 0, 0, Math.PI * 2);
      ctx.ellipse(x - s * 0.7, y + s * 0.12, s * 0.9, s * 0.44, 0, 0, Math.PI * 2);
      ctx.ellipse(x + s * 0.85, y + s * 0.08, s * 1.05, s * 0.48, 0, 0, Math.PI * 2);
      ctx.ellipse(x + s * 0.15, y - s * 0.22, s * 0.85, s * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawMountains(ctx, width, height, cam, seasonMix) {
    const drawRidge = (offsetY, amp, freq, shift, winterCol, summerCol, snowCap) => {
      ctx.beginPath();
      ctx.moveTo(0, height);
      const baseY = cam.horizonY + offsetY;
      for (let x = -20; x <= width + 20; x += 28) {
        const nx = x / width + cam.yawNorm * shift;
        const h =
          Math.abs(Math.sin(nx * freq + shift * 8)) * amp +
          Math.sin(nx * freq * 2.1 + 1.4) * (amp * 0.28);
        ctx.lineTo(x, baseY - h);
      }
      ctx.lineTo(width + 20, height);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, baseY - amp * 1.2, 0, baseY + 26);
      if (snowCap) {
        grad.addColorStop(0, lerpRGB([236, 245, 255], [148, 184, 178], seasonMix));
        grad.addColorStop(0.32, lerpRGB(winterCol, summerCol, seasonMix));
      } else {
        grad.addColorStop(0, lerpRGB(winterCol, summerCol, seasonMix));
      }
      grad.addColorStop(1, lerpRGB(winterCol, summerCol, seasonMix));
      ctx.fillStyle = grad;
      ctx.fill();
    };

    // Far alpine range
    drawRidge(6, height * 0.16, 4.1, 0.08, [70, 102, 140], [82, 134, 128], true);
    // Mid forested hills
    drawRidge(22, height * 0.095, 5.4, 0.15, [48, 82, 118], [58, 124, 90], false);
    // Near gentle rolling berm right behind cottage
    drawRidge(34, height * 0.045, 3.6, 0.22, [198, 224, 244], [84, 152, 92], false);
  }

  drawGround(ctx, width, height, cam, seasonMix, snowCover, time, world, clearMarks) {
    // Base meadow / snow plane (completely clean in front of house — no path!)
    const g = ctx.createLinearGradient(0, cam.horizonY, 0, height);
    g.addColorStop(0, lerpRGB([206, 229, 248], [108, 174, 88], seasonMix));
    g.addColorStop(0.28, lerpRGB([228, 242, 252], [94, 166, 78], seasonMix));
    g.addColorStop(0.68, lerpRGB([212, 232, 248], [72, 142, 62], seasonMix));
    g.addColorStop(1, lerpRGB([184, 212, 238], [52, 116, 48], seasonMix));
    ctx.fillStyle = g;
    ctx.fillRect(0, cam.horizonY - 2, width, height - cam.horizonY + 4);

    // Curved sculpted snow undulations (fade smoothly in summer)
    if (snowCover > 0.04) {
      ctx.save();
      ctx.globalAlpha = snowCover;
      const drawHillBand = (z, yAmp, color) => {
        ctx.beginPath();
        const baseY = cam.horizonY + Math.pow(z, 1.15) * cam.groundSpan * cam.zoom;
        ctx.moveTo(0, height);
        for (let x = 0; x <= width + 32; x += 32) {
          const nx = x / width + cam.yawNorm * (0.2 + z * 0.45);
          const wave = Math.sin(nx * 5.2 + z * 7) * yAmp + Math.cos(nx * 9.5 + z * 3) * (yAmp * 0.35);
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      };
      drawHillBand(0.22, 12, "rgba(182, 212, 238, 0.35)");
      drawHillBand(0.45, 16, "rgba(255, 255, 255, 0.28)");
      drawHillBand(0.72, 20, "rgba(164, 198, 228, 0.22)");
      ctx.restore();
    }

    // Cleared ground marks from "Kar küre", "Yer temizle", and "Kazma"
    for (const m of clearMarks) {
      const p = project(m.x, 0, m.z, width, height, camToRaw(cam));
      const rx = m.radius * (m.kind === "stone" ? 42 : 72) * p.scale;
      const ry = rx * (0.28 + cam.pitchNorm * 0.24);
      const mg = ctx.createRadialGradient(p.x, p.y, rx * 0.12, p.x, p.y, rx);
      const earthCol = m.kind === "stone" ? [84, 72, 58] : seasonMix > 0.5 ? [66, 128, 56] : [136, 164, 190];
      const rimCol = m.kind === "stone" ? [120, 108, 92] : seasonMix > 0.5 ? [88, 152, 72] : [192, 218, 240];
      mg.addColorStop(0, `rgba(${earthCol[0]},${earthCol[1]},${earthCol[2]},${(m.alpha * 0.68).toFixed(3)})`);
      mg.addColorStop(0.72, `rgba(${rimCol[0]},${rimCol[1]},${rimCol[2]},${(m.alpha * 0.35).toFixed(3)})`);
      mg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, m.angle || 0, 0, Math.PI * 2);
      ctx.fill();
      if (m.kind === "stone") {
        ctx.fillStyle = `rgba(176, 186, 198, ${(m.alpha * 0.72).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x - rx * 0.25, p.y, Math.max(1.5, 2.8 * p.scale), 0, Math.PI * 2);
        ctx.arc(p.x + rx * 0.3, p.y + ry * 0.15, Math.max(1.2, 2.2 * p.scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Summer swaying grass blades & wildflowers
    if (seasonMix > 0.12) {
      const ga = Math.min(1, (seasonMix - 0.1) * 1.15);
      ctx.save();
      ctx.globalAlpha = ga;
      ctx.strokeStyle = "rgba(44, 108, 42, 0.62)";
      ctx.lineCap = "round";
      for (const bl of this.grassBlades) {
        const p = project(bl.x, 0, bl.z, width, height, camToRaw(cam));
        if (p.x < -30 || p.x > width + 30) continue;
        const sway = Math.sin(time * 2.1 + bl.phase) * 3 * p.scale;
        const h = bl.h * p.scale;
        ctx.lineWidth = Math.max(1, 1.5 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(p.x + bl.lean * p.scale * 0.5 + sway * 0.4, p.y - h * 0.6, p.x + bl.lean * p.scale + sway, p.y - h);
        ctx.stroke();
      }
      for (const fl of world.flowers) {
        const p = project(fl.x, 0, fl.z, width, height, camToRaw(cam));
        if (p.x < -20 || p.x > width + 20) continue;
        const r = fl.size * p.scale;
        const sway = Math.sin(time * 2.4 + fl.swayOffset) * 2 * p.scale;
        ctx.fillStyle = fl.color;
        ctx.beginPath();
        ctx.arc(p.x + sway, p.y - 3 * p.scale, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(p.x + sway, p.y - 3 * p.scale, r * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Crisp winter snow sparkle glints
    if (snowCover > 0.25) {
      for (const gl of this.glints) {
        const tw = Math.sin(time * 2.8 + gl.phase);
        if (tw < 0.62) continue;
        const p = project(gl.x, 0, gl.z, width, height, camToRaw(cam));
        const alpha = (tw - 0.62) / 0.38 * snowCover * 0.9;
        const sz = (2.2 + tw * 1.4) * p.scale;
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - sz);
        ctx.lineTo(p.x + sz * 0.32, p.y - sz * 0.32);
        ctx.lineTo(p.x + sz, p.y);
        ctx.lineTo(p.x + sz * 0.32, p.y + sz * 0.32);
        ctx.lineTo(p.x, p.y + sz);
        ctx.lineTo(p.x - sz * 0.32, p.y + sz * 0.32);
        ctx.lineTo(p.x - sz, p.y);
        ctx.lineTo(p.x - sz * 0.32, p.y - sz * 0.32);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  drawHouse(ctx, width, height, camera, house, snowCover, time, seasonMix) {
    const { s, hw, wallH, roofH, sideW, bx, by } = getHouseMetrics(house, width, height, camera);

    ctx.save();

    // Soft ambient shadow cast onto ground around cabin
    ctx.fillStyle = seasonMix > 0.5 ? "rgba(26, 68, 34, 0.24)" : "rgba(74, 110, 152, 0.26)";
    ctx.beginPath();
    ctx.ellipse(bx + 18 * s, by + 6 * s, hw * 1.38, 22 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm window glow onto snowfield (winter cozy ambience)
    const winGlowAlpha = lerp(0.28, 0.08, seasonMix);
    const glow = ctx.createRadialGradient(bx - hw * 0.1, by + 6 * s, 8 * s, bx - hw * 0.1, by + 6 * s, hw * 1.15);
    glow.addColorStop(0, `rgba(255, 198, 92, ${winGlowAlpha})`);
    glow.addColorStop(1, "rgba(255, 198, 92, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(bx - hw * 0.1, by + 8 * s, hw * 1.15, 34 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone chimney (behind left slope)
    const chX = bx + hw * 0.58;
    const chTopY = by - wallH - roofH * 0.92;
    ctx.fillStyle = "#5c6773";
    ctx.strokeStyle = "#3c4550";
    ctx.lineWidth = Math.max(1, 1.4 * s);
    ctx.fillRect(chX - 18 * s, chTopY, 36 * s, 80 * s);
    ctx.strokeRect(chX - 18 * s, chTopY, 36 * s, 80 * s);
    // Chimney cap
    ctx.fillStyle = "#48525e";
    ctx.fillRect(chX - 23 * s, chTopY - 8 * s, 46 * s, 10 * s);
    if (snowCover > 0.08) {
      ctx.fillStyle = `rgba(244, 250, 255, ${snowCover.toFixed(3)})`;
      ctx.beginPath();
      ctx.roundRect(chX - 24 * s, chTopY - 14 * s, 48 * s, 11 * s, 5 * s);
      ctx.fill();
    }

    // Side wall (3D perspective)
    ctx.beginPath();
    ctx.moveTo(bx + hw * 0.85, by + 6 * s);
    ctx.lineTo(bx + hw * 0.85 + sideW, by - 14 * s);
    ctx.lineTo(bx + hw * 0.85 + sideW, by - wallH - 12 * s);
    ctx.lineTo(bx + hw * 0.85, by - wallH);
    ctx.closePath();
    ctx.fillStyle = "#5a3925";
    ctx.fill();
    ctx.strokeStyle = "#3e2618";
    ctx.stroke();

    // Horizontal log lines on side wall
    ctx.strokeStyle = "rgba(42, 24, 14, 0.45)";
    for (let i = 1; i < 6; i++) {
      const ly = by - (wallH * i) / 6;
      ctx.beginPath();
      ctx.moveTo(bx + hw * 0.85, ly);
      ctx.lineTo(bx + hw * 0.85 + sideW, ly - 14 * s);
      ctx.stroke();
    }

    // Main front wall (gable)
    const wallGrad = ctx.createLinearGradient(bx - hw, by - wallH, bx + hw, by);
    wallGrad.addColorStop(0, "#855436");
    wallGrad.addColorStop(1, "#6b4128");
    ctx.beginPath();
    ctx.moveTo(bx - hw * 0.85, by + 10 * s);
    ctx.lineTo(bx + hw * 0.85, by + 10 * s);
    ctx.lineTo(bx + hw * 0.85, by - wallH);
    ctx.lineTo(bx, by - wallH - roofH * 0.86);
    ctx.lineTo(bx - hw * 0.85, by - wallH);
    ctx.closePath();
    ctx.fillStyle = wallGrad;
    ctx.fill();
    ctx.strokeStyle = "#482a18";
    ctx.lineWidth = Math.max(1, 1.5 * s);
    ctx.stroke();

    // Subtle wooden plank lines on front wall
    ctx.strokeStyle = "rgba(50, 26, 14, 0.34)";
    ctx.lineWidth = Math.max(0.8, 1.1 * s);
    for (let i = 1; i < 7; i++) {
      const y = by - wallH * (i / 7);
      ctx.beginPath();
      ctx.moveTo(bx - hw * 0.84, y);
      ctx.lineTo(bx + hw * 0.84, y);
      ctx.stroke();
    }

    // Cozy timber door (lower portion buried behind snowbank — NO path in front!)
    const doorW = 42 * s;
    const doorH = 74 * s;
    const doorX = bx + 20 * s;
    const doorY = by - doorH + 10 * s;
    ctx.fillStyle = "#4a2c1b";
    ctx.beginPath();
    ctx.roundRect(doorX - doorW / 2, doorY, doorW, doorH, [18 * s, 18 * s, 0, 0]);
    ctx.fill();
    ctx.strokeStyle = "#2d1a0f";
    ctx.lineWidth = Math.max(1, 1.8 * s);
    ctx.stroke();
    // Brass knob
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(doorX + 12 * s, doorY + 42 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();

    // Warm glowing front windows
    const flicker = 0.94 + 0.06 * Math.sin(time * 3.4);
    const drawWindow = (wx, wy, ww, wh) => {
      const wg = ctx.createRadialGradient(wx, wy, 2 * s, wx, wy, ww * 0.95);
      wg.addColorStop(0, `rgba(255, 236, 158, ${flicker})`);
      wg.addColorStop(0.7, `rgba(255, 184, 70, ${flicker})`);
      wg.addColorStop(1, "rgba(218, 128, 30, 0.95)");
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.roundRect(wx - ww / 2, wy - wh / 2, ww, wh, 4 * s);
      ctx.fill();

      // Frame & mullions
      ctx.strokeStyle = "#3f2415";
      ctx.lineWidth = Math.max(1.2, 2.8 * s);
      ctx.strokeRect(wx - ww / 2, wy - wh / 2, ww, wh);
      ctx.beginPath();
      ctx.moveTo(wx, wy - wh / 2);
      ctx.lineTo(wx, wy + wh / 2);
      ctx.moveTo(wx - ww / 2, wy);
      ctx.lineTo(wx + ww / 2, wy);
      ctx.stroke();

      // Snow sill
      if (snowCover > 0.1) {
        ctx.fillStyle = `rgba(245, 250, 255, ${snowCover.toFixed(3)})`;
        ctx.beginPath();
        ctx.roundRect(wx - ww / 2 - 4 * s, wy + wh / 2 - 2 * s, ww + 8 * s, 7 * s, 3.5 * s);
        ctx.fill();
      }
    };

    drawWindow(bx - 64 * s, by - 48 * s, 46 * s, 42 * s);
    drawWindow(bx + 88 * s, by - 50 * s, 36 * s, 38 * s);
    // Upper attic window
    ctx.beginPath();
    ctx.arc(bx, by - wallH - roofH * 0.34, 18 * s, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 214, 112, ${flicker})`;
    ctx.fill();
    ctx.strokeStyle = "#3f2415";
    ctx.lineWidth = Math.max(1.2, 2.6 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx, by - wallH - roofH * 0.34 - 18 * s);
    ctx.lineTo(bx, by - wallH - roofH * 0.34 + 18 * s);
    ctx.moveTo(bx - 18 * s, by - wallH - roofH * 0.34);
    ctx.lineTo(bx + 18 * s, by - wallH - roofH * 0.34);
    ctx.stroke();

    // Side roof plane (wood shingles + snow)
    ctx.beginPath();
    ctx.moveTo(bx, by - wallH - roofH);
    ctx.lineTo(bx + sideW * 0.92, by - wallH - roofH - 12 * s);
    ctx.lineTo(bx + hw + sideW * 0.98, by - wallH + 6 * s);
    ctx.lineTo(bx + hw * 1.04, by - wallH + 22 * s);
    ctx.closePath();
    ctx.fillStyle = "#3d2f2e";
    ctx.fill();

    // Snow blanket on roof side
    if (snowCover > 0.04) {
      ctx.save();
      ctx.globalAlpha = snowCover;
      const sg = ctx.createLinearGradient(bx, by - wallH - roofH, bx + hw + sideW, by - wallH + 18 * s);
      sg.addColorStop(0, "#ffffff");
      sg.addColorStop(0.6, "#e3f0fc");
      sg.addColorStop(1, "#bdd7ee");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(bx - 8 * s, by - wallH - roofH - 6 * s);
      ctx.lineTo(bx + sideW * 0.96, by - wallH - roofH - 18 * s);
      ctx.quadraticCurveTo(bx + hw * 0.9 + sideW * 0.95, by - wallH - 36 * s, bx + hw * 1.02 + sideW * 0.98, by - wallH + 8 * s);
      ctx.quadraticCurveTo(bx + hw * 1.04 + sideW * 0.45, by - wallH + 24 * s, bx + hw * 1.05, by - wallH + 22 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Thick front gable fascia / roof overhang
    ctx.beginPath();
    ctx.moveTo(bx - hw * 1.08, by - wallH + 22 * s);
    ctx.lineTo(bx, by - wallH - roofH);
    ctx.lineTo(bx + hw * 1.08, by - wallH + 22 * s);
    ctx.strokeStyle = "#362015";
    ctx.lineWidth = Math.max(4, 15 * s);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    // Front gable thick snow cap
    if (snowCover > 0.04) {
      ctx.save();
      ctx.globalAlpha = snowCover;
      ctx.beginPath();
      ctx.moveTo(bx - hw * 1.12, by - wallH + 18 * s);
      ctx.quadraticCurveTo(bx - hw * 0.56, by - wallH - roofH * 0.62, bx, by - wallH - roofH - 8 * s);
      ctx.quadraticCurveTo(bx + hw * 0.56, by - wallH - roofH * 0.62, bx + hw * 1.12, by - wallH + 18 * s);
      ctx.strokeStyle = "#f7fbff";
      ctx.lineWidth = Math.max(3, 14 * s);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();

      // Hanging delicate icicles aligned cleanly under eaves
      ctx.fillStyle = "rgba(210, 240, 255, 0.85)";
      for (let i = -4; i <= 4; i++) {
        if (Math.abs(i) < 1) continue;
        const ix = bx + i * (hw * 0.24);
        const frac = Math.abs(i * 0.24) / 1.08;
        const iy = lerp(by - wallH - roofH, by - wallH + 22 * s, frac) + 6 * s;
        const ih = (9 + (Math.abs(i * 3) % 7)) * s;
        ctx.beginPath();
        ctx.moveTo(ix - 2.4 * s, iy);
        ctx.lineTo(ix + 2.4 * s, iy);
        ctx.lineTo(ix, iy + ih);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // === Snowbanks deeply burying the LOWER portion of the house (NO path in front!) ===
    const bankAlpha = lerp(0.99, 0.0, seasonMix);
    if (bankAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = bankAlpha;
      const bankGrad = ctx.createLinearGradient(bx, by - 36 * s, bx, by + 28 * s);
      bankGrad.addColorStop(0, "#f5faff");
      bankGrad.addColorStop(0.55, "#d9ecfa");
      bankGrad.addColorStop(1, "rgba(214, 234, 250, 0)");
      ctx.fillStyle = bankGrad;
      ctx.beginPath();
      ctx.moveTo(bx - hw * 1.28, by + 18 * s);
      ctx.quadraticCurveTo(bx - hw * 0.82, by - 28 * s, bx - hw * 0.34, by - 12 * s);
      ctx.quadraticCurveTo(bx + hw * 0.08, by - 26 * s, bx + hw * 0.52, by - 10 * s);
      ctx.quadraticCurveTo(bx + hw * 1.02, by - 32 * s, bx + hw * 1.56, by + 12 * s);
      ctx.lineTo(bx + hw * 1.56, by + 34 * s);
      ctx.lineTo(bx - hw * 1.28, by + 34 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  drawSmoke(ctx, width, height, camera, house, smoke, seasonMix) {
    const m = getHouseMetrics(house, width, height, camera);
    const chX = m.bx + m.hw * 0.58;
    const chTopY = m.by - m.wallH - m.roofH * 0.92 - 14 * m.s;
    for (const puff of smoke) {
      // Map puff drift relative to the exact chimney cap
      const dx = (puff.x - (house.x + 0.145)) * 420 * m.s;
      const dy = (puff.y - 0.455) * 420 * m.s;
      const px = chX + dx;
      const py = chTopY - dy;
      const r = puff.radius * m.p.scale * 1.2;
      const alpha = puff.alpha * lerp(0.55, 0.2, seasonMix);
      ctx.fillStyle = `rgba(232, 240, 248, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawTree(ctx, width, height, camera, tree, snowCover, time, seasonMix) {
    const { p, s, h, w } = getTreeMetrics(tree, width, height, camera);
    const sway = Math.sin(time * 0.9 + tree.seed) * 0.015 + tree.shakeAngle;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Contact shadow on snow/grass
    ctx.fillStyle = seasonMix > 0.5 ? "rgba(24, 62, 30, 0.26)" : "rgba(68, 102, 144, 0.24)";
    ctx.beginPath();
    ctx.ellipse(10 * s, 2 * s, w * 0.42, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(sway);

    // Trunk
    const tw = Math.max(8 * s, w * 0.14);
    ctx.fillStyle = "#543624";
    ctx.beginPath();
    ctx.moveTo(-tw * 0.55, 4 * s);
    ctx.lineTo(tw * 0.55, 4 * s);
    ctx.lineTo(tw * 0.34, -h * 0.24);
    ctx.lineTo(-tw * 0.34, -h * 0.24);
    ctx.closePath();
    ctx.fill();

    // 5 lush overlapping evergreen tiers
    const tiers = 5;
    const effSnow = Math.max(0, snowCover * tree.snowLoad);
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1); // 0 bottom .. 1 top
      const tierBaseY = -h * (0.14 + t * 0.63);
      const tierTopY = tierBaseY - h * (0.31 - t * 0.05);
      const halfW = w * (0.58 - t * 0.36);

      // Needle gradient
      const ng = ctx.createLinearGradient(-halfW, tierTopY, halfW, tierBaseY);
      ng.addColorStop(0, lerpRGB([34, 88, 76], [42, 118, 56], seasonMix));
      ng.addColorStop(0.55, lerpRGB([20, 62, 56], [28, 88, 42], seasonMix));
      ng.addColorStop(1, lerpRGB([12, 42, 40], [18, 64, 30], seasonMix));
      ctx.fillStyle = ng;

      // Scalloped natural pine silhouette
      ctx.beginPath();
      ctx.moveTo(0, tierTopY);
      ctx.quadraticCurveTo(halfW * 0.45, lerp(tierTopY, tierBaseY, 0.58), halfW, tierBaseY);
      ctx.quadraticCurveTo(halfW * 0.52, tierBaseY + 12 * s, halfW * 0.28, tierBaseY + 4 * s);
      ctx.quadraticCurveTo(0, tierBaseY + 15 * s, -halfW * 0.28, tierBaseY + 4 * s);
      ctx.quadraticCurveTo(-halfW * 0.52, tierBaseY + 12 * s, -halfW, tierBaseY);
      ctx.quadraticCurveTo(-halfW * 0.45, lerp(tierTopY, tierBaseY, 0.58), 0, tierTopY);
      ctx.closePath();
      ctx.fill();

      // Thick snow pillows resting on branches (reduced when knocked off by snowball!)
      if (effSnow > 0.06) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, effSnow * 1.15);
        const sg = ctx.createLinearGradient(0, tierTopY, 0, tierBaseY);
        sg.addColorStop(0, "#ffffff");
        sg.addColorStop(0.75, "#e2f1fc");
        sg.addColorStop(1, "#bdd7ed");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(0, tierTopY - 2 * s);
        ctx.quadraticCurveTo(halfW * 0.4, lerp(tierTopY, tierBaseY, 0.48), halfW * 0.94, lerp(tierTopY, tierBaseY, 0.86));
        ctx.quadraticCurveTo(halfW * 0.48, lerp(tierTopY, tierBaseY, 0.65), halfW * 0.22, lerp(tierTopY, tierBaseY, 0.78));
        ctx.quadraticCurveTo(0, lerp(tierTopY, tierBaseY, 0.56), -halfW * 0.24, lerp(tierTopY, tierBaseY, 0.78));
        ctx.quadraticCurveTo(-halfW * 0.5, lerp(tierTopY, tierBaseY, 0.65), -halfW * 0.94, lerp(tierTopY, tierBaseY, 0.86));
        ctx.quadraticCurveTo(-halfW * 0.4, lerp(tierTopY, tierBaseY, 0.48), 0, tierTopY - 2 * s);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  drawDeer(ctx, width, height, camera, deer, seasonMix) {
    const p = project(deer.x, 0, deer.z, width, height, camera);
    const s = p.scale * 1.12;
    deer.screenX = p.x;
    deer.screenY = p.y;
    deer.screenScale = s;

    const alpha = deer.active ? 1 : Math.max(0, deer.hitFade);
    const stride = Math.sin(deer.gallopPhase);
    const strideOpp = Math.sin(deer.gallopPhase + Math.PI);
    const bounce = Math.abs(Math.sin(deer.gallopPhase)) * 12 * s;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);

    // Contact shadow on snow/grass
    ctx.fillStyle = seasonMix > 0.5 ? "rgba(20, 56, 26, 0.28)" : "rgba(56, 88, 128, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 3 * s, 44 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bounce - 36 * s);
    ctx.scale(deer.dir, 1);
    ctx.rotate(Math.sin(deer.gallopPhase) * 0.06);

    // Back legs (darker shade for depth)
    ctx.strokeStyle = "#5d3a24";
    ctx.lineWidth = Math.max(2.6, 5.8 * s);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Rear back leg
    ctx.beginPath();
    ctx.moveTo(-24 * s, 6 * s);
    ctx.lineTo((-30 - stride * 18) * s, 22 * s);
    ctx.lineTo((-36 - stride * 24) * s, 36 * s);
    ctx.stroke();
    // Front back leg
    ctx.beginPath();
    ctx.moveTo(20 * s, 6 * s);
    ctx.lineTo((26 + stride * 17) * s, 21 * s);
    ctx.lineTo((33 + stride * 25) * s, 36 * s);
    ctx.stroke();

    // Muscular chestnut body
    const bg = ctx.createLinearGradient(-34 * s, -16 * s, 30 * s, 18 * s);
    bg.addColorStop(0, "#8f5b3a");
    bg.addColorStop(0.65, "#744528");
    bg.addColorStop(1, "#5c361e");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 32 * s, 15 * s, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Cream underbelly patch
    ctx.fillStyle = "rgba(244, 228, 204, 0.72)";
    ctx.beginPath();
    ctx.ellipse(2 * s, 10 * s, 19 * s, 5.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy white tail
    ctx.fillStyle = "#f4efe6";
    ctx.beginPath();
    ctx.ellipse(-33 * s, -6 * s, 6.5 * s, 4.8 * s, -0.6, 0, Math.PI * 2);
    ctx.fill();

    // Front foreground legs
    ctx.strokeStyle = "#7a492b";
    ctx.lineWidth = Math.max(2.6, 6 * s);
    // Rear foreground leg
    ctx.beginPath();
    ctx.moveTo(-20 * s, 8 * s);
    ctx.lineTo((-24 - strideOpp * 19) * s, 23 * s);
    ctx.lineTo((-32 - strideOpp * 24) * s, 37 * s);
    ctx.stroke();
    // Front foreground leg
    ctx.beginPath();
    ctx.moveTo(22 * s, 7 * s);
    ctx.lineTo((28 + strideOpp * 19) * s, 22 * s);
    ctx.lineTo((36 + strideOpp * 26) * s, 36 * s);
    ctx.stroke();

    // Graceful neck
    ctx.fillStyle = "#7a492b";
    ctx.beginPath();
    ctx.moveTo(18 * s, -2 * s);
    ctx.lineTo(31 * s, -30 * s);
    ctx.lineTo(42 * s, -26 * s);
    ctx.lineTo(30 * s, 8 * s);
    ctx.closePath();
    ctx.fill();

    // Soft pale chest ruff
    ctx.fillStyle = "#ede0cc";
    ctx.beginPath();
    ctx.ellipse(30 * s, -8 * s, 6.5 * s, 11 * s, 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = "#875333";
    ctx.beginPath();
    ctx.ellipse(42 * s, -30 * s, 13 * s, 7.6 * s, 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Ear
    ctx.fillStyle = "#6c3f24";
    ctx.beginPath();
    ctx.ellipse(31 * s, -38 * s, 4 * s, 7.5 * s, -0.55, 0, Math.PI * 2);
    ctx.fill();

    // Dark branching antlers
    ctx.strokeStyle = "#d9c6a5";
    ctx.lineWidth = Math.max(1.5, 2.8 * s);
    ctx.lineCap = "round";
    // Main antler beam 1
    ctx.beginPath();
    ctx.moveTo(35 * s, -36 * s);
    ctx.quadraticCurveTo(28 * s, -54 * s, 16 * s, -64 * s);
    ctx.moveTo(27 * s, -50 * s);
    ctx.lineTo(29 * s, -62 * s);
    ctx.moveTo(22 * s, -58 * s);
    ctx.lineTo(14 * s, -54 * s);
    ctx.stroke();
    // Main antler beam 2
    ctx.beginPath();
    ctx.moveTo(39 * s, -36 * s);
    ctx.quadraticCurveTo(38 * s, -56 * s, 28 * s, -67 * s);
    ctx.moveTo(35 * s, -51 * s);
    ctx.lineTo(42 * s, -60 * s);
    ctx.stroke();

    // Eye & nose
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(44 * s, -32 * s, 2.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#dc2626"; // subtle festive red reindeer nose glint in winter!
    if (seasonMix < 0.5) {
      ctx.beginPath();
      ctx.arc(54 * s, -29 * s, 3.2 * s, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#1f2937";
      ctx.beginPath();
      ctx.arc(54 * s, -29 * s, 2.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawSnowman(ctx, width, height, camera, sm, time, seasonMix, hitFlash, wobble, isSelected = false) {
    // Snowman is ALWAYS smaller than the house and NEVER shrinks on damage or summer melting!
    const p = project(sm.x, 0, sm.z, width, height, camera);
    const s = p.scale * 0.82; // keeps snowman proportional & clearly shorter than house
    const hpRatio = Math.max(0, Math.min(1, sm.hp / (sm.maxHp || 100)));
    const damageTilt = (1 - hpRatio) * 0.14 * Math.sin(wobble * 0.5 + 1.2) + wobble;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Subtle selection ring when decorating multiple snowmen
    if (isSelected) {
      ctx.strokeStyle = "rgba(125, 211, 252, 0.88)";
      ctx.lineWidth = Math.max(2, 2.6 * s);
      ctx.setLineDash([7 * s, 5 * s]);
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, 58 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Contact shadow
    ctx.fillStyle = seasonMix > 0.5 ? "rgba(22, 62, 32, 0.28)" : "rgba(68, 102, 144, 0.28)";
    ctx.beginPath();
    ctx.ellipse(8 * s, 2 * s, 48 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft melt ring in summer (snowman itself stays FULL size!)
    if (seasonMix > 0.35 && hpRatio < 0.98) {
      const mAlpha = (1 - hpRatio) * 0.42 * seasonMix;
      ctx.fillStyle = `rgba(98, 178, 232, ${mAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, (46 + (1 - hpRatio) * 28) * s, (13 + (1 - hpRatio) * 9) * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(damageTilt);

    // 3D-shaded snowball helper
    const drawTier = (cx, cy, r) => {
      const grad = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.32, r * 0.12, cx, cy, r);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.58, "#e6f3fd");
      grad.addColorStop(1, "#a7cce8");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(180, 212, 238, 0.55)";
      ctx.lineWidth = Math.max(0.8, 1.2 * s);
      ctx.stroke();

      if (hitFlash > 0.01) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(hitFlash * 0.55).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const rBase = 44 * s;
    const rMid = 32 * s;
    const rHead = 23 * s;

    const baseY = -rBase * 0.86;
    const midY = baseY - rBase * 0.72 - rMid * 0.58;
    const headY = midY - rMid * 0.68 - rHead * 0.64;

    // Slight horizontal offset as damaged (never shrinking!)
    const dmgShiftMid = (1 - hpRatio) * 4.5 * s;
    const dmgShiftHead = (1 - hpRatio) * -5.2 * s;

    // Twig arms
    ctx.strokeStyle = "#5b3b24";
    ctx.lineWidth = Math.max(2, 4.2 * s);
    ctx.lineCap = "round";
    // Left arm
    ctx.beginPath();
    ctx.moveTo(dmgShiftMid - rMid * 0.88, midY - 4 * s);
    ctx.lineTo(dmgShiftMid - rMid * 1.9, midY - 26 * s);
    ctx.moveTo(dmgShiftMid - rMid * 1.56, midY - 19 * s);
    ctx.lineTo(dmgShiftMid - rMid * 1.75, midY - 34 * s);
    ctx.moveTo(dmgShiftMid - rMid * 1.56, midY - 19 * s);
    ctx.lineTo(dmgShiftMid - rMid * 2.02, midY - 14 * s);
    ctx.stroke();
    // Right arm
    ctx.beginPath();
    ctx.moveTo(dmgShiftMid + rMid * 0.88, midY - 4 * s);
    ctx.lineTo(dmgShiftMid + rMid * 1.9, midY - 24 * s);
    ctx.moveTo(dmgShiftMid + rMid * 1.55, midY - 17 * s);
    ctx.lineTo(dmgShiftMid + rMid * 1.78, midY - 31 * s);
    ctx.moveTo(dmgShiftMid + rMid * 1.55, midY - 17 * s);
    ctx.lineTo(dmgShiftMid + rMid * 2.04, midY - 13 * s);
    ctx.stroke();

    // Base, mid, head tiers
    drawTier(0, baseY, rBase);
    drawTier(dmgShiftMid, midY, rMid);
    drawTier(dmgShiftHead, headY, rHead);

    // Subtle snow cracks/scuffs when damaged
    if (hpRatio < 0.8) {
      ctx.strokeStyle = "rgba(104, 146, 184, 0.55)";
      ctx.lineWidth = Math.max(1, 1.5 * s);
      ctx.beginPath();
      ctx.moveTo(-14 * s, baseY - 6 * s);
      ctx.lineTo(-4 * s, baseY + 4 * s);
      ctx.lineTo(6 * s, baseY - 2 * s);
      ctx.stroke();
    }
    if (hpRatio < 0.5) {
      ctx.beginPath();
      ctx.moveTo(dmgShiftMid + 6 * s, midY - 10 * s);
      ctx.lineTo(dmgShiftMid - 3 * s, midY + 4 * s);
      ctx.lineTo(dmgShiftMid + 10 * s, midY + 12 * s);
      ctx.stroke();
    }

    // Coal buttons
    ctx.fillStyle = "#1f2937";
    for (const [bx, by, br] of [
      [dmgShiftMid, midY - 6 * s, 3.6 * s],
      [dmgShiftMid, midY + 9 * s, 3.8 * s],
      [0, baseY - 12 * s, 4.1 * s],
      [0, baseY + 6 * s, 4.1 * s],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Coal eyes & smile
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(dmgShiftHead - 7.5 * s, headY - 5 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.arc(dmgShiftHead + 7.5 * s, headY - 5 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.fill();
    // Rosy cheeks
    ctx.fillStyle = "rgba(255, 130, 140, 0.42)";
    ctx.beginPath();
    ctx.ellipse(dmgShiftHead - 12 * s, headY + 2 * s, 4 * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(dmgShiftHead + 12 * s, headY + 2 * s, 4 * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Smile dots
    ctx.fillStyle = "#1f2937";
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(dmgShiftHead + i * 4.2 * s, headY + 8 * s - Math.abs(i) * 1.1 * s, 1.45 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ornament 1: Atkı (Knit Scarf)
    if (sm.scarf) {
      const sy = headY + rHead * 0.78;
      const sx = dmgShiftHead * 0.55;
      const wave = Math.sin(time * 2.5) * 4 * s;
      // Hanging tail
      ctx.beginPath();
      ctx.moveTo(sx + 10 * s, sy + 2 * s);
      ctx.quadraticCurveTo(sx + 18 * s + wave, sy + 22 * s, sx + 22 * s + wave * 1.3, sy + 42 * s);
      ctx.lineTo(sx + 10 * s + wave * 1.2, sy + 44 * s);
      ctx.quadraticCurveTo(sx + 7 * s + wave * 0.6, sy + 22 * s, sx + 1 * s, sy + 4 * s);
      ctx.closePath();
      ctx.fillStyle = "#dc2626";
      ctx.fill();
      // Gold stripes on tail
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      ctx.beginPath();
      ctx.moveTo(sx + 9 * s + wave * 0.85, sy + 30 * s);
      ctx.lineTo(sx + 19.5 * s + wave, sy + 28 * s);
      ctx.moveTo(sx + 10.5 * s + wave * 1.1, sy + 39 * s);
      ctx.lineTo(sx + 21 * s + wave * 1.2, sy + 37 * s);
      ctx.stroke();

      // Neck wrap
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.roundRect(sx - 23 * s, sy - 6 * s, 46 * s, 13 * s, 6 * s);
      ctx.fill();
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = Math.max(1.2, 2.5 * s);
      ctx.setLineDash([4 * s, 5 * s]);
      ctx.beginPath();
      ctx.moveTo(sx - 18 * s, sy + 0.5 * s);
      ctx.lineTo(sx + 18 * s, sy + 0.5 * s);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Ornament 2: Havuç (Carrot Nose)
    if (sm.carrot) {
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(dmgShiftHead, headY - 2 * s);
      ctx.lineTo(dmgShiftHead + 27 * s, headY + 4 * s);
      ctx.lineTo(dmgShiftHead, headY + 6.5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#c2410c";
      ctx.lineWidth = Math.max(0.8, 1.1 * s);
      ctx.beginPath();
      ctx.moveTo(dmgShiftHead + 9 * s, headY + 0.5 * s);
      ctx.lineTo(dmgShiftHead + 9 * s, headY + 5 * s);
      ctx.moveTo(dmgShiftHead + 17 * s, headY + 2.2 * s);
      ctx.lineTo(dmgShiftHead + 17 * s, headY + 4.4 * s);
      ctx.stroke();
    }

    // Ornament 3: Işıklar (Twinkling Fairy String Lights)
    if (sm.lights) {
      const colors = ["#fde047", "#fb7185", "#34d399", "#38bdf8", "#c084fc"];
      const bulbs = [
        [dmgShiftMid - 28 * s, midY - 6 * s],
        [dmgShiftMid - 12 * s, midY + 4 * s],
        [dmgShiftMid + 6 * s, midY + 6 * s],
        [dmgShiftMid + 24 * s, midY - 2 * s],
        [-34 * s, baseY - 12 * s],
        [-14 * s, baseY - 2 * s],
        [8 * s, baseY + 1 * s],
        [28 * s, baseY - 9 * s],
      ];

      ctx.strokeStyle = "#334155";
      ctx.lineWidth = Math.max(1, 1.8 * s);
      ctx.beginPath();
      ctx.moveTo(bulbs[0][0], bulbs[0][1]);
      for (let i = 1; i < 4; i++) ctx.lineTo(bulbs[i][0], bulbs[i][1]);
      ctx.moveTo(bulbs[4][0], bulbs[4][1]);
      for (let i = 5; i < 8; i++) ctx.lineTo(bulbs[i][0], bulbs[i][1]);
      ctx.stroke();

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      bulbs.forEach(([bx, by], i) => {
        const col = colors[i % colors.length];
        const pulse = 0.65 + 0.35 * Math.sin(time * 4.2 + i * 1.4);
        const halo = ctx.createRadialGradient(bx, by, 1 * s, bx, by, 16 * s * pulse);
        halo.addColorStop(0, col);
        halo.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(bx, by, 16 * s * pulse, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      bulbs.forEach(([bx, by], i) => {
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.arc(bx, by, 3.6 * s, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();

    // Clean visual health bar above snowman (no text/numbers!)
    const barW = 76 * s;
    const barH = Math.max(6, 7.5 * s);
    const barX = p.x - barW / 2;
    const barY = p.y - 196 * s;
    ctx.fillStyle = "rgba(10, 22, 38, 0.58)";
    ctx.beginPath();
    ctx.roundRect(barX - 2, barY - 2, barW + 4, barH + 4, 99);
    ctx.fill();
    ctx.fillStyle = hpRatio > 0.5 ? "#5cd6ff" : hpRatio > 0.25 ? "#fbbf24" : "#ff6b6b";
    if (hpRatio > 0) {
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW * hpRatio, barH, 99);
      ctx.fill();
    }
  }

  drawStoneTower(ctx, width, height, camera, tw, seasonMix, hitFlash, wobble) {
    const p = project(tw.x, 0, tw.z, width, height, camera);
    const s = p.scale * 0.88; // shorter than the house!
    const hpRatio = Math.max(0, Math.min(1, tw.hp / (tw.maxHp || 100)));

    ctx.save();
    ctx.translate(p.x, p.y);

    // Contact shadow on grass/snow
    ctx.fillStyle = seasonMix > 0.5 ? "rgba(22, 58, 28, 0.34)" : "rgba(56, 86, 126, 0.3)";
    ctx.beginPath();
    ctx.ellipse(9 * s, 3 * s, 54 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(wobble * 0.7);

    // 3D-shaded stone wall helper
    const drawBlock = (topW, botW, yTop, yBot, cLight, cDark) => {
      const grad = ctx.createLinearGradient(-botW / 2, yTop, botW / 2, yBot);
      grad.addColorStop(0, cLight);
      grad.addColorStop(0.65, cDark);
      grad.addColorStop(1, "#3e4a59");
      ctx.fillStyle = grad;
      ctx.strokeStyle = "#2b3542";
      ctx.lineWidth = Math.max(1, 1.3 * s);
      ctx.beginPath();
      ctx.moveTo(-topW / 2, yTop);
      ctx.lineTo(topW / 2, yTop);
      ctx.lineTo(botW / 2, yBot);
      ctx.lineTo(-botW / 2, yBot);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (hitFlash > 0.01) {
        ctx.fillStyle = `rgba(255, 245, 210, ${(hitFlash * 0.48).toFixed(3)})`;
        ctx.fill();
      }
    };

    // Base wide masonry tier
    drawBlock(86 * s, 102 * s, -58 * s, 0, "#9aa8b8", "#64748b");
    // Mid tapering tier
    drawBlock(74 * s, 86 * s, -112 * s, -58 * s, "#a8b6c6", "#6c7b8d");
    // Upper tier
    drawBlock(64 * s, 74 * s, -156 * s, -112 * s, "#b2c0cf", "#768598");

    // Stone brick mortar lines
    ctx.strokeStyle = "rgba(32, 42, 54, 0.5)";
    ctx.lineWidth = Math.max(0.8, 1.15 * s);
    for (const [y, w] of [[-20, 96], [-40, 90], [-76, 82], [-94, 78], [-128, 70], [-144, 67]]) {
      ctx.beginPath();
      ctx.moveTo(-(w * 0.49) * s, y * s);
      ctx.lineTo((w * 0.49) * s, y * s);
      ctx.stroke();
    }
    // Vertical stone joints
    ctx.beginPath();
    ctx.moveTo(-18 * s, -58 * s); ctx.lineTo(-18 * s, -40 * s);
    ctx.moveTo(20 * s, -58 * s);  ctx.lineTo(20 * s, -40 * s);
    ctx.moveTo(0 * s, -40 * s);   ctx.lineTo(0 * s, -20 * s);
    ctx.moveTo(-28 * s, -20 * s); ctx.lineTo(-28 * s, 0);
    ctx.moveTo(24 * s, -20 * s);  ctx.lineTo(24 * s, 0);
    ctx.moveTo(-14 * s, -112 * s); ctx.lineTo(-14 * s, -94 * s);
    ctx.moveTo(16 * s, -94 * s);  ctx.lineTo(16 * s, -76 * s);
    ctx.moveTo(-8 * s, -144 * s); ctx.lineTo(-8 * s, -128 * s);
    ctx.moveTo(12 * s, -128 * s); ctx.lineTo(12 * s, -112 * s);
    ctx.stroke();

    // Crenellated battlement crown (merlons)
    const merlonW = 16 * s;
    const merlonH = 18 * s;
    ctx.fillStyle = "#b8c6d4";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = Math.max(1, 1.2 * s);
    for (const mx of [-28, -8, 12]) {
      ctx.beginPath();
      ctx.roundRect(mx * s, -156 * s - merlonH, merlonW, merlonH + 3 * s, 2.5 * s);
      ctx.fill();
      ctx.stroke();
    }

    // Arched dark doorway / window slots
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(-12 * s, -34 * s, 24 * s, 34 * s, [12 * s, 12 * s, 0, 0]);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-8 * s, -104 * s, 16 * s, 22 * s, [8 * s, 8 * s, 2 * s, 2 * s]);
    ctx.fill();

    // Subtle moss tuft on base in summer (or snow cap on battlements in winter)
    if (seasonMix > 0.45) {
      ctx.fillStyle = `rgba(74, 158, 72, ${(seasonMix * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(-36 * s, -2 * s, 12 * s, 5 * s, -0.1, 0, Math.PI * 2);
      ctx.ellipse(38 * s, -1 * s, 10 * s, 4.5 * s, 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(244, 250, 255, ${((1 - seasonMix) * 0.92).toFixed(3)})`;
      for (const mx of [-28, -8, 12]) {
        ctx.beginPath();
        ctx.roundRect((mx - 1) * s, -156 * s - merlonH - 4 * s, merlonW + 2 * s, 7 * s, 3.5 * s);
        ctx.fill();
      }
    }

    // Cracks when damaged
    if (hpRatio < 0.78) {
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = Math.max(1.2, 1.8 * s);
      ctx.beginPath();
      ctx.moveTo(-22 * s, -120 * s);
      ctx.lineTo(-10 * s, -102 * s);
      ctx.lineTo(-18 * s, -86 * s);
      ctx.stroke();
    }
    if (hpRatio < 0.48) {
      ctx.beginPath();
      ctx.moveTo(20 * s, -72 * s);
      ctx.lineTo(8 * s, -54 * s);
      ctx.lineTo(18 * s, -32 * s);
      ctx.stroke();
    }

    ctx.restore();

    // Clean visual health bar above stone tower
    const barW = 76 * s;
    const barH = Math.max(6, 7.5 * s);
    const barX = p.x - barW / 2;
    const barY = p.y - 196 * s;
    ctx.fillStyle = "rgba(10, 22, 38, 0.58)";
    ctx.beginPath();
    ctx.roundRect(barX - 2, barY - 2, barW + 4, barH + 4, 99);
    ctx.fill();
    ctx.fillStyle = hpRatio > 0.5 ? "#cbd5e1" : hpRatio > 0.25 ? "#fbbf24" : "#ff6b6b";
    if (hpRatio > 0) {
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW * hpRatio, barH, 99);
      ctx.fill();
    }
  }

  // Shimmering reflective water puddle where snowman melted in summer!
  drawPuddle(ctx, width, height, camera, pd, time, seasonMix) {
    const p = project(pd.x, 0, pd.z, width, height, camera);
    const s = p.scale * 0.92;
    const a = pd.alpha;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = a;

    // Wet darker ground rim
    ctx.fillStyle = seasonMix > 0.4 ? "rgba(32, 76, 38, 0.48)" : "rgba(116, 152, 186, 0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 74 * s, 24 * s, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Translucent water body reflecting sky
    const wg = ctx.createRadialGradient(-14 * s, -4 * s, 4 * s, 0, 0, 68 * s);
    wg.addColorStop(0, "rgba(186, 232, 255, 0.92)");
    wg.addColorStop(0.55, "rgba(88, 174, 228, 0.85)");
    wg.addColorStop(1, "rgba(42, 118, 178, 0.72)");
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(-64 * s, 2 * s);
    ctx.bezierCurveTo(-60 * s, -22 * s, -10 * s, -24 * s, 26 * s, -16 * s);
    ctx.bezierCurveTo(64 * s, -8 * s, 72 * s, 12 * s, 32 * s, 18 * s);
    ctx.bezierCurveTo(-6 * s, 24 * s, -68 * s, 20 * s, -64 * s, 2 * s);
    ctx.closePath();
    ctx.fill();

    // Subtle specular reflection sheen
    ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
    ctx.beginPath();
    ctx.ellipse(-18 * s, -6 * s, 22 * s, 5.5 * s, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Animated concentric ripples
    for (let i = 0; i < 2; i++) {
      const rp = ((time * 0.45 + i * 0.5) % 1);
      ctx.strokeStyle = `rgba(255, 255, 255, ${((1 - rp) * 0.5).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.8, 1.3 * s);
      ctx.beginPath();
      ctx.ellipse(6 * s, 1 * s, (10 + rp * 42) * s, (3.5 + rp * 12) * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawFallenOrnament(ctx, width, height, camera, orn, isDragging, time) {
    const p = project(orn.x, orn.y, orn.z, width, height, camera);
    const s = p.scale * 0.95;

    ctx.save();
    ctx.globalAlpha = Math.max(0, orn.alpha);

    // Shadow on snow
    if (orn.y < 0.08) {
      ctx.fillStyle = "rgba(40, 74, 112, 0.28)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.groundY + 2 * s, 18 * s, 5.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(p.x, p.y - 6 * s);
    ctx.rotate(orn.angle);
    if (isDragging) ctx.scale(1.18, 1.18);

    // Subtle interactive pulse glow when resting
    if (orn.grounded && !isDragging) {
      const glow = 0.22 + 0.14 * Math.sin(time * 3.8 + orn.id);
      ctx.fillStyle = `rgba(255, 232, 145, ${glow.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 22 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    if (orn.kind === "scarf") {
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.roundRect(-22 * s, -6 * s, 44 * s, 12 * s, 5 * s);
      ctx.fill();
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      ctx.setLineDash([4 * s, 5 * s]);
      ctx.beginPath();
      ctx.moveTo(-17 * s, 0);
      ctx.lineTo(17 * s, 0);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (orn.kind === "carrot") {
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(-18 * s, 2 * s);
      ctx.lineTo(18 * s, -5 * s);
      ctx.lineTo(18 * s, 6 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = Math.max(1.4, 2.2 * s);
      ctx.beginPath();
      ctx.moveTo(17 * s, 0);
      ctx.lineTo(24 * s, -5 * s);
      ctx.moveTo(17 * s, 1 * s);
      ctx.lineTo(25 * s, 2 * s);
      ctx.stroke();
    } else if (orn.kind === "lights") {
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = Math.max(1.2, 2 * s);
      ctx.beginPath();
      ctx.moveTo(-22 * s, -2 * s);
      ctx.quadraticCurveTo(0, 10 * s, 22 * s, -3 * s);
      ctx.stroke();
      const cols = ["#fde047", "#fb7185", "#34d399", "#38bdf8"];
      [-15, -5, 5, 15].forEach((ox, i) => {
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.arc(ox * s, (i === 1 || i === 2 ? 4 : 0) * s, 3.8 * s, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();
  }

  drawBird(ctx, width, height, camera, bird, time, showCloseRing, activeTool) {
    const sx = bird.screenX;
    const sy = bird.screenY;
    // Larger, more visible birds — still strictly smaller than every tree and the house
    const s = Math.max(0.32, Math.min(0.76, bird.screenScale * 0.98 * bird.scale));

    ctx.save();

    // Subtle collectible glow when bird has fallen on the snow/grass
    if (bird.state === "fallen") {
      const pulse = 0.55 + 0.45 * Math.sin(time * 4.5);
      const gg = ctx.createRadialGradient(sx, sy - 6 * s, 3 * s, sx, sy - 6 * s, 34 * s);
      gg.addColorStop(0, `rgba(255, 226, 118, ${(0.48 * pulse).toFixed(3)})`);
      gg.addColorStop(1, "rgba(255, 226, 118, 0)");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(sx, sy - 6 * s, 34 * s, 0, Math.PI * 2);
      ctx.fill();

      // Contact shadow
      ctx.fillStyle = "rgba(40, 74, 112, 0.28)";
      ctx.beginPath();
      ctx.ellipse(sx, sy + 5 * s, 18 * s, 5.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle dashed safe-zone ring if throw tool is aimed too close to this bird
    if (showCloseRing && activeTool === "snowball") {
      ctx.strokeStyle = "rgba(255, 118, 118, 0.82)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(sx, sy - 8 * s, 28 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Position feet right on the perch anchor when perched!
    ctx.translate(sx, sy - (bird.state === "perched" ? 13 * s : 6 * s));
    if (bird.state === "perched") {
      ctx.translate(0, Math.sin(time * 3.5 + bird.bobPhase) * 1.1 * s);
    }
    ctx.rotate(bird.state === "fallen" ? Math.PI * 0.52 : bird.state === "falling" ? bird.spin : 0);
    ctx.scale(bird.facing, 1);

    // Legs when perched
    if (bird.state === "perched") {
      ctx.strokeStyle = "#2b2b36";
      ctx.lineWidth = Math.max(1, 1.8 * s);
      ctx.beginPath();
      ctx.moveTo(-2 * s, 8 * s);
      ctx.lineTo(-3 * s, 15 * s);
      ctx.moveTo(4 * s, 8 * s);
      ctx.lineTo(5 * s, 15 * s);
      ctx.stroke();
    }

    // Tail feathers
    ctx.fillStyle = "#24303e";
    ctx.beginPath();
    ctx.moveTo(-10 * s, 0);
    ctx.lineTo(-24 * s, -6 * s);
    ctx.lineTo(-22 * s, 2 * s);
    ctx.closePath();
    ctx.fill();

    // Plump robin body
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 * s, 10.5 * s, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // Warm red-amber breast
    ctx.fillStyle = "#e05a42";
    ctx.beginPath();
    ctx.ellipse(4 * s, 2.5 * s, 9.2 * s, 7.6 * s, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Wing (flaps when flying/swooping)
    const flap = bird.state === "flying" || bird.state === "swooping" ? Math.sin(bird.wingPhase) : -0.15;
    ctx.save();
    ctx.translate(-2 * s, -1 * s);
    ctx.rotate(flap * 0.85);
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.ellipse(-2 * s, -4 * s - flap * 9 * s, 10.5 * s, 5.2 * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Head
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(10 * s, -6.5 * s, 7.6 * s, 0, Math.PI * 2);
    ctx.fill();

    // Crisp eye
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(12.2 * s, -7.8 * s, 2.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#090d16";
    ctx.beginPath();
    ctx.arc(12.6 * s, -7.8 * s, 1.15 * s, 0, Math.PI * 2);
    ctx.fill();

    // Beak
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.moveTo(16.6 * s, -7 * s);
    ctx.lineTo(23 * s, -5.2 * s);
    ctx.lineTo(16.4 * s, -4 * s);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  drawProjectile(ctx, sb) {
    // Soft shadow on ground underneath arc
    ctx.fillStyle = `rgba(38, 62, 86, ${(0.26 * (1 - sb.progress * 0.45)).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(sb.x, sb.shadowY, sb.r * 0.9, sb.r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle motion trail
    for (let i = 0; i < sb.trail.length; i++) {
      const tp = sb.trail[i];
      const frac = (i + 1) / (sb.trail.length + 1);
      ctx.fillStyle =
        sb.kind === "stone"
          ? `rgba(255, 240, 200, ${(frac * 0.28).toFixed(3)})`
          : `rgba(240, 249, 255, ${(frac * 0.32).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, tp.r * frac * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    if (sb.kind === "stone") {
      // Crisp faceted spinning stone (Yaz modu)
      ctx.save();
      ctx.translate(sb.x, sb.y);
      ctx.rotate(sb.progress * 11);
      const r = sb.r;
      const sg = ctx.createLinearGradient(-r, -r, r, r);
      sg.addColorStop(0, "#cbd5e1");
      sg.addColorStop(0.5, "#64748b");
      sg.addColorStop(1, "#334155");
      ctx.fillStyle = sg;
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, -r * 0.42);
      ctx.lineTo(r * 0.12, -r * 0.92);
      ctx.lineTo(r * 0.88, -r * 0.32);
      ctx.lineTo(r * 0.72, r * 0.62);
      ctx.lineTo(-r * 0.18, r * 0.88);
      ctx.lineTo(-r * 0.9, r * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // 3D-shaded crisp snowball (fixed slightly-above-standard size scaled purely by travel depth)
    const sg = ctx.createRadialGradient(sb.x - sb.r * 0.34, sb.y - sb.r * 0.34, sb.r * 0.1, sb.x, sb.y, sb.r);
    sg.addColorStop(0, "#ffffff");
    sg.addColorStop(0.55, "#e6f4ff");
    sg.addColorStop(1, "#8fc0e6");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sb.x, sb.y, sb.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.68)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  drawParticles(ctx, particles) {
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.alpha));
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawSnowflakes(ctx, width, height, snowflakes, snowCover) {
    ctx.save();
    for (const f of snowflakes) {
      if (f.alpha <= 0.02) continue;
      ctx.globalAlpha = Math.min(1, f.alpha * snowCover);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawPollen(ctx, width, height, pollen, seasonMix, time) {
    ctx.save();
    for (const m of pollen) {
      const a = m.alpha * seasonMix * (0.55 + 0.45 * Math.sin(time * 2.1 + m.phase));
      ctx.fillStyle = `rgba(255, 248, 198, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawButterflies(ctx, width, height, camera, butterflies, seasonMix, time) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, seasonMix * 1.1);
    for (const bf of butterflies) {
      const p = project(bf.x, bf.y + Math.sin(time * 2.5 + bf.phase) * 0.025, bf.z, width, height, camera);
      const wing = Math.abs(Math.sin(time * 12 + bf.phase));
      const s = p.scale * 0.75;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = bf.color;
      ctx.beginPath();
      ctx.ellipse(-4 * s, -2 * s, 6 * s * wing + 1.5, 4.4 * s, -0.4, 0, Math.PI * 2);
      ctx.ellipse(4 * s, -2 * s, 6 * s * wing + 1.5, 4.4 * s, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  drawAirSweep(ctx, sweep, time) {
    ctx.save();
    const r = sweep.radius;
    const g = ctx.createRadialGradient(sweep.x, sweep.y, r * 0.1, sweep.x, sweep.y, r);
    g.addColorStop(0, `rgba(186, 238, 255, ${(sweep.alpha * 0.28).toFixed(3)})`);
    g.addColorStop(0.7, `rgba(125, 211, 252, ${(sweep.alpha * 0.18).toFixed(3)})`);
    g.addColorStop(1, "rgba(125, 211, 252, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sweep.x, sweep.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(224, 246, 255, ${(sweep.alpha * 0.65).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sweep.x, sweep.y, r * 0.85, time * 5, time * 5 + Math.PI * 1.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sweep.x, sweep.y, r * 0.62, -time * 4, -time * 4 + Math.PI * 0.9);
    ctx.stroke();
    ctx.restore();
  }

  drawShovelSwing(ctx, anim) {
    ctx.save();
    ctx.translate(anim.x, anim.y);
    ctx.globalAlpha = anim.alpha;

    if (anim.kind === "pickaxe") {
      const strike = Math.sin(anim.progress * Math.PI) * 1.15 - 0.65;
      ctx.rotate(strike);
      // Wooden handle
      ctx.strokeStyle = "#c8925c";
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(24, 18);
      ctx.lineTo(-2, -12);
      ctx.stroke();
      // Forged steel pickaxe arc head
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, -10, 14, -Math.PI * 0.92, -Math.PI * 0.14);
      ctx.stroke();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -10, 14, -Math.PI * 0.85, -Math.PI * 0.25);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const swing = (1 - anim.progress) * -0.75 + 0.25;
    ctx.rotate(swing);
    ctx.translate(0, -anim.progress * 18);

    // Quick crisp stylized shovel blade scoop animation
    ctx.strokeStyle = "#e2b98a";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(22, -26);
    ctx.lineTo(2, -6);
    ctx.stroke();

    ctx.fillStyle = "#0ea5e9";
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, -8);
    ctx.lineTo(11, 1);
    ctx.quadraticCurveTo(3, 14, -10, 14);
    ctx.lineTo(-16, 8);
    ctx.quadraticCurveTo(-12, -5, 2, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  drawHoverHint(ctx, width, height, camera, hover, activeTool, state, world) {
    if (activeTool === "snowball") {
      // Check if cursor is directly over a bird that is too close
      for (const b of world.birds) {
        if (b.state !== "perched" && b.state !== "flying" && b.state !== "swooping") continue;
        const distPx = Math.hypot(hover.x - b.screenX, hover.y - (b.screenY - 6 * b.screenScale));
        if (distPx < 36 * Math.max(0.75, b.screenScale) && distanceToBird(b, camera) < BIRD_MIN_SHOOT_DIST) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 112, 112, 0.85)";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(b.screenX, b.screenY - 6 * b.screenScale, 30 * Math.max(0.75, b.screenScale), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          break;
        }
      }
    }
  }
}

// Helper to keep camera object shape consistent for project()
function camToRaw(cam) {
  return {
    pitch: 15 + cam.pitchNorm * 75,
    yaw: cam.yawNorm * 30,
    zoom: cam.zoom * 100,
  };
}
