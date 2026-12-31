import type { PropObject } from '../shared/types';

/**
 * Hand-crafted 32-bit 2.5D Pixel Environment Props with real ground shadows,
 * wind sway, multi-layer leaf canopies, flickering campfires/braziers, and carved stonework!
 */
export function drawPixelProp(
  ctx: CanvasRenderingContext2D,
  p: PropObject,
  time: number,
  brambleImg?: HTMLImageElement,
  princessFreed = false,
  vaneImg?: HTMLImageElement
): void {
  ctx.save();
  ctx.translate(p.x, p.y);

  const isFloatingPrincess = p.kind === 'npc_princess' && p.id === 'princess_captive' && !princessFreed;

  // Soft elliptical contact shadow (tiny & faint far below when Princess is suspended high in the air!)
  ctx.fillStyle = isFloatingPrincess ? 'rgba(0, 0, 0, 0.22)' : 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(
    0,
    p.radius * 0.48,
    p.radius * (isFloatingPrincess ? 0.65 : 1.05),
    p.radius * (isFloatingPrincess ? 0.28 : 0.48),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const sway = Math.sin(time * 2.1 + p.x * 0.015 + p.y * 0.01) * 2.2;

  switch (p.kind) {
    case 'tent': {
      // Detailed 2.5D Adventurer Canvas Tent with wooden poles, guy-ropes & rolled doorway!
      ctx.fillStyle = '#4a301e';
      ctx.fillRect(-52, 6, 104, 10); // ground stakes bar
      // Main tent back slope
      ctx.fillStyle = '#c8b38a';
      ctx.beginPath();
      ctx.moveTo(0, -68);
      ctx.lineTo(54, 12);
      ctx.lineTo(-54, 12);
      ctx.closePath();
      ctx.fill();
      // Lit left canvas slope
      ctx.fillStyle = '#e5d4b0';
      ctx.beginPath();
      ctx.moveTo(0, -68);
      ctx.lineTo(-4, 12);
      ctx.lineTo(-54, 12);
      ctx.closePath();
      ctx.fill();
      // Shaded right slope stripes
      ctx.fillStyle = '#a68f67';
      ctx.beginPath();
      ctx.moveTo(0, -68);
      ctx.lineTo(54, 12);
      ctx.lineTo(14, 12);
      ctx.closePath();
      ctx.fill();
      // Dark interior doorway
      ctx.fillStyle = '#241812';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(18, 12);
      ctx.lineTo(-18, 12);
      ctx.closePath();
      ctx.fill();
      // Wooden ridge pole & crimson pennant flag!
      ctx.fillStyle = '#6d4426';
      ctx.fillRect(-3, -76, 6, 14);
      ctx.fillStyle = '#d32f2f';
      ctx.fillRect(3, -76, 14 + Math.sin(time * 6) * 2, 7);
      // Crisp pixel outline
      ctx.strokeStyle = '#2d1c12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -68);
      ctx.lineTo(54, 12);
      ctx.lineTo(-54, 12);
      ctx.closePath();
      ctx.stroke();
      // Map 3 Desert Tents house the Mystery Woman Riddle Event — subtle warm lantern + indicator!
      if (p.id === 'm3_tent' || p.id === 'm3_tent_oasis') {
        const glow = 0.65 + Math.sin(time * 4.2) * 0.3;
        ctx.fillStyle = `rgba(234, 128, 252, ${(0.22 * glow).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, -6, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(20, 12, 34, 0.88)';
        ctx.fillRect(-38, -94, 76, 17);
        ctx.strokeStyle = '#e040fb';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-38, -94, 76, 17);
        ctx.font = 'bold 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f3e5f5';
        ctx.fillText('⛺ 神秘旅人', 0, -82);
      }
      break;
    }

    case 'campfire': {
      // Stone ring + crossed burning logs + 3-layer animated roaring pixel flame!
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const sx = Math.cos(a) * 18;
        const sy = Math.sin(a) * 11;
        ctx.fillStyle = '#5c5552';
        ctx.fillRect(sx - 5, sy - 3, 10, 7);
        ctx.fillStyle = '#8b837e';
        ctx.fillRect(sx - 4, sy - 3, 8, 2);
      }
      ctx.fillStyle = '#4e2c18';
      ctx.fillRect(-13, -3, 26, 6);
      ctx.fillRect(-5, -8, 10, 14);

      const f1 = Math.sin(time * 16) * 4;
      const f2 = Math.cos(time * 21) * 3;
      ctx.fillStyle = '#e65100';
      ctx.fillRect(-11, -18 - f1 * 0.4, 22, 18 + f1 * 0.4);
      ctx.fillStyle = '#ff9800';
      ctx.fillRect(-8, -24 - f1 * 0.6, 16, 18 + f1 * 0.6);
      ctx.fillStyle = '#ffee58';
      ctx.fillRect(-4 + f2 * 0.4, -20 - f1 * 0.3, 8, 12);
      // Rising sparks
      const sy1 = -26 - ((time * 28) % 24);
      ctx.fillStyle = '#fff59d';
      ctx.fillRect(-5 + Math.sin(time * 7) * 4, sy1, 3, 3);
      ctx.fillRect(4 + Math.cos(time * 6) * 4, sy1 - 8, 2, 2);
      break;
    }

    case 'bounty_board': {
      // Wooden posts + roof plank + pinned parchment wanted posters!
      ctx.fillStyle = '#4e2f1a';
      ctx.fillRect(-26, -42, 7, 54);
      ctx.fillRect(19, -42, 7, 54);
      ctx.fillStyle = '#7b4d2b';
      ctx.fillRect(-30, -44, 60, 34);
      ctx.strokeStyle = '#2e1a0d';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-30, -44, 60, 34);
      // Pinned wanted notices
      ctx.fillStyle = '#f5e4bc';
      ctx.fillRect(-22, -38, 14, 18);
      ctx.fillRect(-3, -36, 14, 16);
      ctx.fillRect(14, -39, 11, 14);
      ctx.fillStyle = '#c62828';
      ctx.fillRect(-17, -34, 4, 4);
      ctx.fillRect(2, -32, 4, 4);
      break;
    }

    case 'forge_anvil': {
      // Glowing blacksmith stump + forged steel anvil + glowing coals!
      ctx.fillStyle = '#5d3a22';
      ctx.fillRect(-16, -4, 32, 18);
      ctx.fillStyle = '#455a64';
      ctx.fillRect(-14, -14, 28, 12);
      ctx.fillStyle = '#78909c';
      ctx.fillRect(-22, -22, 44, 10);
      ctx.fillStyle = '#cfd8dc';
      ctx.fillRect(-20, -22, 40, 3);
      ctx.strokeStyle = '#1c2429';
      ctx.lineWidth = 2;
      ctx.strokeRect(-22, -22, 44, 10);
      break;
    }

    case 'npc_bramble': {
      if (brambleImg && brambleImg.complete && brambleImg.naturalWidth > 0) {
        const bob = Math.sin(time * 3.5) * 1.5;
        ctx.drawImage(brambleImg, -26, -46 + bob, 52, 56);
      } else {
        ctx.fillStyle = '#2e7d32';
        ctx.fillRect(-12, -24, 24, 28);
        ctx.fillStyle = '#8d6e63';
        ctx.fillRect(-14, -36, 28, 12);
      }
      break;
    }

    case 'npc_king': {
      // Spectral King Aldric with crimson royal mantle, golden 3-point crown & scepter!
      const bob = Math.sin(time * 3.0) * 2.2;
      const aura = ctx.createRadialGradient(0, -16 + bob, 4, 0, -16 + bob, 36);
      aura.addColorStop(0, 'rgba(255, 213, 79, 0.34)');
      aura.addColorStop(0.6, 'rgba(128, 216, 255, 0.16)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -16 + bob, 36, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, bob);
      // Crimson velvet cape & white ermine trim
      ctx.fillStyle = '#8e1b26';
      ctx.fillRect(-15, -24, 30, 32);
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(-15, -24, 30, 5);
      // Royal navy-gold tunic
      ctx.fillStyle = '#283593';
      ctx.fillRect(-10, -20, 20, 26);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-3, -20, 6, 24);
      // Face & regal white beard
      ctx.fillStyle = '#ffe0b2';
      ctx.fillRect(-8, -36, 16, 14);
      ctx.fillStyle = '#eceff1';
      ctx.fillRect(-8, -26, 16, 9);
      ctx.fillStyle = '#1b1420';
      ctx.fillRect(-5, -32, 3, 3);
      ctx.fillRect(2, -32, 3, 3);
      // Gleaming 3-point Golden Crown!
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-9, -43, 18, 7);
      ctx.fillRect(-9, -47, 4, 4);
      ctx.fillRect(-2, -49, 4, 6);
      ctx.fillRect(5, -47, 4, 4);
      ctx.fillStyle = '#ff1744';
      ctx.fillRect(-1, -41, 2, 3);
      // Golden Royal Scepter
      ctx.fillStyle = '#ffb300';
      ctx.fillRect(14, -36, 3, 38);
      ctx.fillStyle = '#80d8ff';
      ctx.fillRect(12, -41, 7, 7);
      ctx.restore();
      break;
    }

    case 'npc_princess': {
      // 1) Blood Evergaol Sacrifice Altar Princess Suli!
      const isBloodAltar = p.id === 'princess_suli_altar';
      const altarSealed = isBloodAltar && !princessFreed;
      // 2) Fire Temple Sky-Chain Prison Princess Elia
      const captive = p.id === 'princess_captive' && !princessFreed;
      const liftY = captive ? -108 : isBloodAltar ? -14 : 0;
      const swayX = captive ? Math.sin(time * 2.1) * 5.5 : 0;
      const bob = Math.sin(time * (captive ? 3.2 : 3.8)) * (captive ? 3.2 : 2);

      if (isBloodAltar) {
        // Ornate Stepped Obsidian & Crimson Sacrifice Altar underneath Princess Suli!
        const pulse = 0.65 + Math.sin(time * 4.2) * 0.3;
        ctx.fillStyle = altarSealed
          ? `rgba(213, 0, 0, ${(0.24 * pulse).toFixed(2)})`
          : `rgba(255, 213, 79, ${(0.28 * pulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(0, 6, 62, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        // Stepped stone dais
        ctx.fillStyle = '#2d1a24';
        ctx.beginPath();
        ctx.ellipse(0, 6, 48, 25, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = altarSealed ? '#ff1744' : '#ffd54f';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = '#4a2535';
        ctx.beginPath();
        ctx.ellipse(0, -4, 34, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        // 4 Ritual Candles around the Sacrifice Altar
        for (const [cx, cy] of [[-38, -2], [38, -2], [-28, 16], [28, 16]]) {
          ctx.fillStyle = '#e0d6c8';
          ctx.fillRect(cx - 2, cy - 10, 4, 10);
          ctx.fillStyle = altarSealed ? '#ff1744' : '#ffea00';
          ctx.beginPath();
          ctx.arc(cx, cy - 13, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.save();
      ctx.translate(swayX, liftY + bob);

      if (captive) {
        // Heavy glowing obsidian-gold suspension chains rising straight up to the Fire Temple vault!
        ctx.strokeStyle = '#455a64';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -56);
        ctx.lineTo(-swayX * 0.6, -240);
        ctx.stroke();
        // Chain links & golden lock ring
        for (let cy = -64; cy >= -230; cy -= 14) {
          const frac = (-64 - cy) / 170;
          const lx = -swayX * 0.6 * frac;
          ctx.fillStyle = cy % 28 === 0 ? '#ffd54f' : '#78909c';
          ctx.fillRect(lx - 3, cy - 4, 6, 8);
        }
        // Top hanging ring & cage roof cap
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -52, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#37474f';
        ctx.beginPath();
        ctx.moveTo(-24, -42);
        ctx.lineTo(0, -54);
        ctx.lineTo(24, -42);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#90a4ae';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      const aura = ctx.createRadialGradient(0, -14, 4, 0, -14, captive ? 40 : 32);
      aura.addColorStop(0, captive ? 'rgba(128, 216, 255, 0.34)' : 'rgba(244, 143, 177, 0.38)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -14, captive ? 40 : 32, 0, Math.PI * 2);
      ctx.fill();

      // Flowing golden hair back
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-11, -34, 22, 22);
      // Royal sky-blue & white ballgown
      ctx.fillStyle = '#29b6f6';
      ctx.fillRect(-12, -16, 24, 24);
      ctx.fillStyle = '#e1f5fe';
      ctx.fillRect(-5, -16, 10, 22);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-12, -16, 24, 3);
      // Face & blush
      ctx.fillStyle = '#ffe0b2';
      ctx.fillRect(-7, -33, 14, 13);
      ctx.fillStyle = '#1b1420';
      ctx.fillRect(-4, -29, 2, 3);
      ctx.fillRect(2, -29, 2, 3);
      ctx.fillStyle = '#ff8a80';
      ctx.fillRect(-6, -25, 2, 2);
      ctx.fillRect(4, -25, 2, 2);
      // Princess Golden Tiara!
      ctx.fillStyle = '#ffea00';
      ctx.fillRect(-7, -38, 14, 5);
      ctx.fillRect(-2, -41, 4, 3);
      ctx.fillStyle = '#f48fb1';
      ctx.fillRect(-1, -37, 2, 2);

      if (captive) {
        // Hanging iron sky-cage platform & bars + shimmering cyan arcane protection dome!
        ctx.fillStyle = '#263238';
        ctx.fillRect(-23, 8, 46, 7);
        ctx.strokeStyle = '#b0bec5';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(-21, -42, 42, 50);
        for (const bx of [-11, 0, 11]) {
          ctx.beginPath();
          ctx.moveTo(bx, -42);
          ctx.lineTo(bx, 8);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(128, 216, 255, 0.14)';
        ctx.beginPath();
        ctx.arc(0, -17, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(128, 216, 255, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, -17, 38, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (isBloodAltar) {
        if (altarSealed) {
          // Crimson Blood-Ritual Barrier sealing Princess Suli on the altar until Blood Lord Moghr falls!
          ctx.fillStyle = 'rgba(229, 57, 53, 0.16)';
          ctx.beginPath();
          ctx.arc(0, -14, 34, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 23, 68, 0.88)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, -14, 34, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Crisp label above Princess Suli
        ctx.fillStyle = 'rgba(18, 10, 24, 0.88)';
        ctx.fillRect(-52, -62, 104, 17);
        ctx.strokeStyle = altarSealed ? '#ff5252' : '#ffd54f';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-52, -62, 104, 17);
        ctx.font = 'bold 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = altarSealed ? '#ff8a80' : '#ffd54f';
        ctx.fillText(altarSealed ? '🩸 獻祭台・公主雪莉' : '👸 公主雪莉（可解救）', 0, -50);
      }
      ctx.restore();
      break;
    }

    case 'npc_vane': {
      // Flagship 32-bit Broken-Plume Knight Sir Vane sprite with noble knight aura & breathing animation!
      const bob = Math.sin(time * 3.0) * 1.6;
      const aura = ctx.createRadialGradient(0, -28 + bob, 4, 0, -28 + bob, 38);
      aura.addColorStop(0, 'rgba(100, 181, 246, 0.34)');
      aura.addColorStop(0.65, 'rgba(255, 213, 79, 0.14)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -28 + bob, 38, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, bob);
      if (vaneImg && vaneImg.complete && vaneImg.naturalWidth > 0) {
        const h = 84;
        const w = h * (vaneImg.naturalWidth / vaneImg.naturalHeight);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(vaneImg, -w / 2, -h + 14, w, h);
      } else {
        ctx.fillStyle = '#455a64';
        ctx.fillRect(-13, -24, 26, 30);
        ctx.fillStyle = '#cfd8dc';
        ctx.fillRect(-8, -37, 16, 14);
        ctx.fillStyle = '#d32f2f';
        ctx.fillRect(-3, -44, 9, 7);
      }
      ctx.restore();
      break;
    }

    case 'npc_luna': {
      // Blindfolded Starlight Seeress Luna: midnight robe, silver blindfold & glowing starlight staff!
      const bob = Math.sin(time * 3.6) * 2.0;
      const aura = ctx.createRadialGradient(0, -16 + bob, 4, 0, -16 + bob, 32);
      aura.addColorStop(0, 'rgba(179, 136, 255, 0.36)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -16 + bob, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, bob);
      ctx.fillStyle = '#281d48';
      ctx.fillRect(-13, -24, 26, 32);
      ctx.fillStyle = '#5c469c';
      ctx.fillRect(-9, -22, 18, 26);
      ctx.fillStyle = '#ffe0b2';
      ctx.fillRect(-7, -36, 14, 13);
      // Silvery seeress blindfold & starlight hood
      ctx.fillStyle = '#eceff1';
      ctx.fillRect(-8, -32, 16, 4);
      ctx.fillStyle = '#311b92';
      ctx.fillRect(-10, -40, 20, 7);
      // Floating moon-orb staff
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(-16, -34, 3, 38);
      ctx.fillStyle = '#80d8ff';
      ctx.beginPath();
      ctx.arc(-14.5, -39, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'npc_bal': {
      // Scarred Iron Veteran Bal: heavy bronze-iron desert plate & massive warhammer!
      const bob = Math.sin(time * 2.8) * 1.4;
      ctx.save();
      ctx.translate(0, bob);
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(-15, -24, 30, 32);
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(-12, -22, 24, 18);
      ctx.fillStyle = '#d7ccc8';
      ctx.fillRect(-8, -36, 16, 13);
      ctx.fillStyle = '#4e342e';
      ctx.fillRect(-8, -28, 16, 7); // grizzled beard
      ctx.fillStyle = '#ffab40';
      ctx.fillRect(-11, -24, 22, 4); // bronze pauldrons
      // Heavy warhammer
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(14, -30, 4, 36);
      ctx.fillStyle = '#78909c';
      ctx.fillRect(10, -38, 13, 10);
      ctx.restore();
      break;
    }

    case 'tree_pine': {
      // Multi-tiered crisp 32-bit conifer pine tree with wind sway!
      ctx.fillStyle = '#5c3822';
      ctx.fillRect(-7, -14, 14, 28);
      ctx.fillStyle = '#3d2213';
      ctx.fillRect(2, -14, 5, 28);

      const tiers = [
        { y: -18, hw: 34, h: 24, c1: '#1d4724', c2: '#2d6332', hi: '#458742' },
        { y: -38, hw: 28, h: 24, c1: '#215229', c2: '#357339', hi: '#529c4a' },
        { y: -56, hw: 20, h: 22, c1: '#285e2f', c2: '#3e8240', hi: '#64b256' },
      ];
      for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i];
        const sx = sway * (0.4 + i * 0.35);
        ctx.fillStyle = t.c1;
        ctx.beginPath();
        ctx.moveTo(sx, t.y - t.h);
        ctx.lineTo(sx + t.hw, t.y + 4);
        ctx.lineTo(sx - t.hw, t.y + 4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = t.c2;
        ctx.beginPath();
        ctx.moveTo(sx, t.y - t.h);
        ctx.lineTo(sx + t.hw * 0.45, t.y);
        ctx.lineTo(sx - t.hw * 0.85, t.y + 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = t.hi;
        ctx.fillRect(sx - 6, t.y - t.h + 5, 8, 4);
      }
      break;
    }

    case 'tree_autumn':
    case 'tree_cherry': {
      const isCherry = p.kind === 'tree_cherry';
      const sx = Math.round(sway * 0.65);
      // Bark-shaded knotted pixel trunk
      ctx.fillStyle = isCherry ? '#4a2832' : '#593620';
      ctx.fillRect(-8, -16, 16, 30);
      ctx.fillStyle = isCherry ? '#693c49' : '#7a4d2f';
      ctx.fillRect(-6, -16, 5, 28);
      ctx.fillStyle = isCherry ? '#2b141c' : '#331c0f';
      ctx.fillRect(3, -16, 5, 30);

      // Authentic pixel-clustered foliage (no smooth vector balloons!)
      const out = isCherry ? '#6b1236' : '#5e1d08';
      const dark = isCherry ? '#ad1457' : '#b8370b';
      const mid = isCherry ? '#ec407a' : '#e66b14';
      const hi = isCherry ? '#f8bbd0' : '#ffb74d';

      const blocks: Array<[number, number, number, number, string]> = [
        [-30, -38, 60, 22, out],
        [-24, -52, 48, 38, out],
        [-28, -36, 56, 18, dark],
        [-22, -48, 44, 32, dark],
        [-22, -42, 42, 20, mid],
        [-14, -54, 28, 16, mid],
        [-18, -46, 14, 10, hi],
        [4, -44, 12, 8, hi],
        [-6, -54, 12, 6, hi],
      ];
      for (const [bx, by, bw, bh, col] of blocks) {
        ctx.fillStyle = col;
        ctx.fillRect(bx + sx, by, bw, bh);
      }
      break;
    }

    case 'bush': {
      ctx.fillStyle = '#183b1b';
      ctx.fillRect(-20, -14, 40, 18);
      ctx.fillRect(-14, -20, 28, 22);
      ctx.fillStyle = '#2d6330';
      ctx.fillRect(-17, -12, 34, 14);
      ctx.fillRect(-12, -18, 24, 16);
      ctx.fillStyle = '#4c9442';
      ctx.fillRect(-12, -16, 14, 8);
      ctx.fillRect(2, -12, 10, 6);
      // Red pixel berries
      ctx.fillStyle = '#ff5252';
      ctx.fillRect(-8, -11, 3, 3);
      ctx.fillRect(5, -7, 3, 3);
      ctx.fillRect(0, -15, 3, 3);
      break;
    }

    case 'mushroom': {
      // Glowing giant bioluminescent forest mushroom!
      ctx.fillStyle = '#d7ccc8';
      ctx.fillRect(-6, -12, 12, 20);
      ctx.fillStyle = '#0097a7';
      ctx.beginPath();
      ctx.ellipse(0, -14, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#26c6da';
      ctx.beginPath();
      ctx.ellipse(-3, -17, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f7fa';
      ctx.fillRect(-10, -18, 5, 4);
      ctx.fillRect(4, -14, 6, 4);
      ctx.fillRect(-1, -22, 4, 3);
      break;
    }

    case 'pillar_earth':
    case 'pillar_water': {
      const isWater = p.kind === 'pillar_water';
      const base = isWater ? '#4a8e99' : '#9c6e44';
      const hi = isWater ? '#9ce0e6' : '#c99b6a';
      const lo = isWater ? '#26535e' : '#5e3c20';
      // 2.5D column base
      ctx.fillStyle = lo;
      ctx.fillRect(-20, -4, 40, 16);
      // Fluted shaft
      ctx.fillStyle = base;
      ctx.fillRect(-16, -56, 32, 56);
      ctx.fillStyle = hi;
      ctx.fillRect(-14, -56, 8, 54);
      ctx.fillStyle = lo;
      ctx.fillRect(8, -56, 8, 54);
      // Capital top cap
      ctx.fillStyle = hi;
      ctx.fillRect(-21, -64, 42, 11);
      ctx.strokeStyle = '#241812';
      ctx.lineWidth = 2;
      ctx.strokeRect(-21, -64, 42, 11);
      break;
    }

    case 'scarab_statue': {
      ctx.fillStyle = '#5e3d21';
      ctx.fillRect(-22, -8, 44, 20);
      ctx.fillStyle = '#b48746';
      ctx.fillRect(-18, -36, 36, 30);
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(0, -24, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#00e5ff';
      ctx.fillRect(-4, -27, 8, 6);
      break;
    }

    case 'brazier': {
      // Forged obsidian fire brazier with live 3-frame flames!
      ctx.fillStyle = '#262030';
      ctx.fillRect(-12, -12, 24, 22);
      ctx.fillStyle = '#4a3d5c';
      ctx.fillRect(-18, -22, 36, 12);
      ctx.fillStyle = '#ff6d00';
      const fl = Math.sin(time * 15 + p.x) * 4;
      ctx.fillRect(-12, -34 - fl * 0.5, 24, 14 + fl * 0.5);
      ctx.fillStyle = '#ffee58';
      ctx.fillRect(-6, -32 - fl * 0.3, 12, 10);
      break;
    }

    case 'pot_of_gold': {
      ctx.fillStyle = '#212121';
      ctx.beginPath();
      ctx.arc(0, -4, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.ellipse(0, -14, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9c4';
      ctx.fillRect(-6, -17, 5, 4);
      ctx.fillRect(3, -15, 4, 4);
      break;
    }

    case 'tree_dead': {
      // Gnarled bleached frost-withered dead tree (parched East Ashwood & Pale Ash Caldera!)
      ctx.fillStyle = '#4e4644';
      ctx.fillRect(-9, -36, 18, 46);
      ctx.fillStyle = '#6d625f';
      ctx.fillRect(-7, -36, 7, 44);
      ctx.fillStyle = '#332d2c';
      ctx.fillRect(3, -34, 5, 42);
      // Twisted bare skeletal branches
      ctx.strokeStyle = '#5c524f';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, -30);
      ctx.lineTo(-26, -56);
      ctx.lineTo(-34, -68);
      ctx.moveTo(-14, -44);
      ctx.lineTo(-4, -66);
      ctx.moveTo(2, -32);
      ctx.lineTo(24, -54);
      ctx.lineTo(32, -64);
      ctx.moveTo(14, -42);
      ctx.lineTo(26, -40);
      ctx.stroke();
      ctx.strokeStyle = '#8d817d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -32);
      ctx.lineTo(-26, -56);
      ctx.moveTo(2, -34);
      ctx.lineTo(24, -54);
      ctx.stroke();
      break;
    }

    case 'cracked_boulder': {
      // Parched dry clay / frost-bleached cracked boulder
      ctx.fillStyle = '#5c5450';
      ctx.beginPath();
      ctx.ellipse(0, -10, 28, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#877d76';
      ctx.beginPath();
      ctx.ellipse(-5, -16, 20, 12, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2b2523';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, -24);
      ctx.lineTo(-2, -10);
      ctx.lineTo(10, -4);
      ctx.moveTo(-2, -10);
      ctx.lineTo(-12, 2);
      ctx.stroke();
      break;
    }

    case 'desert_treasure_rock': {
      // Glowing Amethyst-Veined Breakable Desert Treasure Rock (shatters -> guaranteed random A-Rank gear!)
      const pulse = 0.6 + Math.sin(time * 4.5 + p.x) * 0.35;
      // Soft violet crystal glow halo
      ctx.fillStyle = `rgba(224, 64, 251, ${(0.18 + pulse * 0.14).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(0, -12, 42, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      // Jagged desert sandstone body
      ctx.fillStyle = '#5d473a';
      ctx.beginPath();
      ctx.moveTo(-30, 12);
      ctx.lineTo(-34, -14);
      ctx.lineTo(-14, -36);
      ctx.lineTo(12, -38);
      ctx.lineTo(32, -16);
      ctx.lineTo(28, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8d6e53';
      ctx.beginPath();
      ctx.moveTo(-24, 6);
      ctx.lineTo(-26, -14);
      ctx.lineTo(-10, -32);
      ctx.lineTo(10, -33);
      ctx.lineTo(18, -12);
      ctx.lineTo(8, 6);
      ctx.closePath();
      ctx.fill();
      // Glowing A-Rank Amethyst & Gold Crystal Veins protruding out of the rock!
      ctx.fillStyle = '#e040fb';
      ctx.beginPath();
      ctx.moveTo(-12, -22);
      ctx.lineTo(-18, -44);
      ctx.lineTo(-5, -30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(4, -24);
      ctx.lineTo(12, -48);
      ctx.lineTo(18, -24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(234, 128, 252, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-14, -24);
      ctx.lineTo(-2, -10);
      ctx.lineTo(14, -16);
      ctx.moveTo(-2, -10);
      ctx.lineTo(4, 6);
      ctx.stroke();
      // Show crisp crack HP bar once player starts hitting it!
      if (p.hp !== undefined && p.maxHp && p.hp < p.maxHp) {
        const pct = Math.max(0, p.hp / p.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(-26, -56, 52, 7);
        ctx.fillStyle = '#e040fb';
        ctx.fillRect(-25, -55, 50 * pct, 5);
      }
      break;
    }

    case 'auction_house': {
      // Ornate Sakura Pavilion Auction House + Golden Roof + Counter + Live Auctioneer NPC inside!
      const lanternPulse = 0.72 + Math.sin(time * 4.5) * 0.25;
      // Stone courtyard platform
      ctx.fillStyle = '#3e3546';
      ctx.fillRect(-62, -10, 124, 34);
      ctx.fillStyle = '#5a4e66';
      ctx.fillRect(-58, -6, 116, 26);
      // Red lacquered timber pillars
      ctx.fillStyle = '#8e1b22';
      ctx.fillRect(-52, -58, 10, 62);
      ctx.fillRect(42, -58, 10, 62);
      // Warm glowing interior back wall
      ctx.fillStyle = '#261830';
      ctx.fillRect(-42, -54, 84, 48);
      // Auctioneer NPC standing behind the gold-trimmed counter!
      ctx.fillStyle = '#6a1b9a'; // Royal merchant cloak
      ctx.fillRect(-10, -34, 20, 18);
      ctx.fillStyle = '#ffd54f'; // Gold merchant sash
      ctx.fillRect(-3, -34, 6, 16);
      ctx.fillStyle = '#f5cba7'; // Head
      ctx.beginPath();
      ctx.arc(0, -40, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b71c1c'; // Ornate auctioneer hat with gold plume
      ctx.fillRect(-9, -49, 18, 6);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-4, -52, 8, 4);
      // Dark walnut auction counter with golden scales
      ctx.fillStyle = '#5d3a1a';
      ctx.fillRect(-44, -18, 88, 16);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-44, -20, 88, 3);
      // Swept crimson & gold pavilion roof!
      ctx.fillStyle = '#6b1222';
      ctx.beginPath();
      ctx.moveTo(-68, -52);
      ctx.lineTo(0, -90);
      ctx.lineTo(68, -52);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Hanging warm lanterns
      for (const lx of [-50, 50]) {
        ctx.fillStyle = `rgba(255, 213, 79, ${(0.25 * lanternPulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(lx, -38, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff6f00';
        ctx.fillRect(lx - 5, -45, 10, 13);
        ctx.fillStyle = '#fff59d';
        ctx.fillRect(lx - 3, -43, 6, 9);
      }
      // Crisp floating golden sign above roof
      ctx.fillStyle = 'rgba(18, 12, 28, 0.88)';
      ctx.fillRect(-38, -108, 76, 18);
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-38, -108, 76, 18);
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd54f';
      ctx.fillText('🏛️ 拍賣行', 0, -95);
      break;
    }

    case 'saintess_church': {
      // Sacred White-Marble Cathedral with Stained Glass Rose Window, Golden Cross & Saintess Seraphina at the steps!
      const haloPulse = 0.72 + Math.sin(time * 3.8) * 0.25;
      // Warm sanctuary stone courtyard
      ctx.fillStyle = '#cfd8dc';
      ctx.fillRect(-72, -8, 144, 34);
      ctx.fillStyle = '#eceff1';
      ctx.fillRect(-66, -4, 132, 26);
      // Cathedral white marble walls
      ctx.fillStyle = '#e0e7ec';
      ctx.fillRect(-58, -74, 116, 72);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-54, -70, 36, 66);
      // Tall twin cathedral buttress pillars
      ctx.fillStyle = '#b0bec5';
      ctx.fillRect(-62, -80, 12, 82);
      ctx.fillRect(50, -80, 12, 82);
      // Royal sapphire-gold cathedral roof & central bell spire!
      ctx.fillStyle = '#1e3a5f';
      ctx.beginPath();
      ctx.moveTo(-68, -72);
      ctx.lineTo(0, -124);
      ctx.lineTo(68, -72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Gleaming Golden Cross atop the spire
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-3, -148, 6, 26);
      ctx.fillRect(-11, -140, 22, 5);
      // Glowing Stained-Glass Rose Window!
      ctx.fillStyle = `rgba(255, 245, 157, ${(0.35 + haloPulse * 0.25).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, -68, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#29b6f6';
      ctx.beginPath();
      ctx.arc(0, -68, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff59d';
      ctx.beginPath();
      ctx.arc(0, -68, 6, 0, Math.PI * 2);
      ctx.fill();
      // Arched dark-oak sanctuary doorway
      ctx.fillStyle = '#3e2723';
      ctx.beginPath();
      ctx.arc(0, -24, 18, Math.PI, 0);
      ctx.lineTo(18, -2);
      ctx.lineTo(-18, -2);
      ctx.closePath();
      ctx.fill();
      // Saintess Seraphina standing gracefully on the cathedral steps!
      const sbob = Math.sin(time * 3.4) * 1.6;
      ctx.fillStyle = `rgba(255, 249, 196, ${(0.34 * haloPulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, -6 + sbob, 24, 0, Math.PI * 2);
      ctx.fill();
      // White & gold sanctuary robe
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-9, -12 + sbob, 18, 22);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-3, -12 + sbob, 6, 20);
      // Saintess face & flowing pale gold hair
      ctx.fillStyle = '#fff59d';
      ctx.fillRect(-8, -26 + sbob, 16, 14);
      ctx.fillStyle = '#ffe0b2';
      ctx.fillRect(-5, -24 + sbob, 10, 10);
      ctx.fillStyle = '#1b1420';
      ctx.fillRect(-3, -21 + sbob, 2, 2);
      ctx.fillRect(1, -21 + sbob, 2, 2);
      // Glowing Angelic Halo above Saintess!
      ctx.strokeStyle = '#ffea00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -30 + sbob, 9, 3, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Crisp floating sign above church
      ctx.fillStyle = 'rgba(18, 16, 32, 0.9)';
      ctx.fillRect(-52, -168, 104, 18);
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-52, -168, 104, 18);
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff9c4';
      ctx.fillText('⛪ 聖女教堂', 0, -155);
      break;
    }

    case 'blood_cult_sanctum': {
      // Gothic Obsidian & Crimson Blood Cult Stronghold in Map 4 (焦土煉獄原野) + Blood Priest NPC!
      const bPulse = 0.68 + Math.sin(time * 4.4) * 0.28;
      // Dark obsidian ritual courtyard with blood rune circle
      ctx.fillStyle = '#1f121b';
      ctx.fillRect(-74, -8, 148, 36);
      ctx.strokeStyle = `rgba(255, 23, 68, ${(0.55 * bPulse).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 10, 62, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Jagged dark obsidian gothic shrine walls
      ctx.fillStyle = '#241422';
      ctx.fillRect(-58, -76, 116, 74);
      ctx.fillStyle = '#381a2e';
      ctx.fillRect(-52, -70, 32, 66);
      // Crimson-iron spiked cathedral towers
      ctx.fillStyle = '#160b14';
      ctx.fillRect(-64, -92, 14, 94);
      ctx.fillRect(50, -92, 14, 94);
      // Twin spiked spires
      ctx.fillStyle = '#b71c1c';
      ctx.beginPath();
      ctx.moveTo(-66, -92);
      ctx.lineTo(-57, -124);
      ctx.lineTo(-48, -92);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(48, -92);
      ctx.lineTo(57, -124);
      ctx.lineTo(66, -92);
      ctx.closePath();
      ctx.fill();
      // Steep dark crimson central roof
      ctx.fillStyle = '#4a0e1b';
      ctx.beginPath();
      ctx.moveTo(-64, -74);
      ctx.lineTo(0, -132);
      ctx.lineTo(64, -74);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ff1744';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // Inverted Blood-Moon Sigil atop the spire
      ctx.fillStyle = '#ff1744';
      ctx.beginPath();
      ctx.arc(0, -144, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a0a12';
      ctx.beginPath();
      ctx.arc(4, -146, 8, 0, Math.PI * 2);
      ctx.fill();
      // Glowing Crimson Blood-Rose Window!
      ctx.fillStyle = `rgba(255, 23, 68, ${(0.38 + bPulse * 0.25).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, -68, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b71c1c';
      ctx.beginPath();
      ctx.arc(0, -68, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff8a80';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Arched Blood-Cult Portal Doorway
      ctx.fillStyle = '#12060c';
      ctx.beginPath();
      ctx.arc(0, -24, 19, Math.PI, 0);
      ctx.lineTo(19, -2);
      ctx.lineTo(-19, -2);
      ctx.closePath();
      ctx.fill();
      // Hooded Crimson Blood Priest standing at the threshold!
      const pbob = Math.sin(time * 3.1) * 1.4;
      ctx.fillStyle = `rgba(255, 23, 68, ${(0.32 * bPulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, -6 + pbob, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#880e24';
      ctx.fillRect(-10, -14 + pbob, 20, 24);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-2, -12 + pbob, 4, 20);
      // Crimson cult hood & glowing red eyes
      ctx.fillStyle = '#4a0714';
      ctx.beginPath();
      ctx.arc(0, -20 + pbob, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff1744';
      ctx.fillRect(-4, -21 + pbob, 2, 2);
      ctx.fillRect(2, -21 + pbob, 2, 2);
      // Crisp floating sign above Blood Cult Stronghold
      ctx.fillStyle = 'rgba(24, 6, 14, 0.92)';
      ctx.fillRect(-58, -172, 116, 18);
      ctx.strokeStyle = '#ff1744';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-58, -172, 116, 18);
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff8a80';
      ctx.fillText('🩸 血教赤月聖殿', 0, -159);
      break;
    }

    case 'runestone': {
      // Ancient mossy standing monolith with glowing emerald-gold runes (Map 1 South Wildflower Glade!)
      const pulse = 0.65 + Math.sin(time * 3.5 + p.x) * 0.3;
      ctx.fillStyle = '#455a64';
      ctx.beginPath();
      ctx.moveTo(-16, 12);
      ctx.lineTo(-19, -42);
      ctx.lineTo(0, -64);
      ctx.lineTo(18, -40);
      ctx.lineTo(15, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#607d8b';
      ctx.fillRect(-14, -40, 10, 48);
      // Moss cap
      ctx.fillStyle = '#4caf50';
      ctx.fillRect(-12, -48, 22, 7);
      // Glowing rune sigil
      ctx.fillStyle = `rgba(128, 216, 255, ${pulse})`;
      ctx.fillRect(-3, -36, 6, 24);
      ctx.fillRect(-9, -28, 18, 4);
      ctx.fillRect(-6, -18, 12, 3);
      break;
    }

    case 'torii_gate': {
      // Iconic Crimson Japanese Shrine Torii Gate (Map 2 North Sacred Sakura Approach!)
      ctx.fillStyle = '#4a1212';
      ctx.fillRect(-46, -68, 12, 82);
      ctx.fillRect(34, -68, 12, 82);
      ctx.fillStyle = '#c62828';
      ctx.fillRect(-44, -68, 9, 80);
      ctx.fillRect(36, -68, 9, 80);
      // Lower tie beam (nuki)
      ctx.fillStyle = '#b71c1c';
      ctx.fillRect(-52, -52, 104, 10);
      // Sweeping top lintel (kasagi) with dark slate cap
      ctx.fillStyle = '#d32f2f';
      ctx.fillRect(-60, -72, 120, 12);
      ctx.fillStyle = '#1c1824';
      ctx.fillRect(-64, -77, 128, 7);
      // Gold center plaque
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-8, -62, 16, 14);
      ctx.fillStyle = '#261815';
      ctx.fillRect(-5, -59, 10, 8);
      break;
    }

    case 'bamboo_clump': {
      // Swaying Jade-Green Bamboo Stalks (Map 2 West Sakura Outpost!)
      const stalks = [-14, -4, 6, 15];
      for (let i = 0; i < stalks.length; i++) {
        const sx = stalks[i];
        const h = 58 + (i % 2) * 14;
        const sw = sway * (0.8 + i * 0.15);
        ctx.strokeStyle = i % 2 === 0 ? '#2e7d32' : '#43a047';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(sx, 10);
        ctx.quadraticCurveTo(sx + sw * 0.5, -h * 0.5, sx + sw, -h);
        ctx.stroke();
        // Bamboo segment rings
        ctx.fillStyle = '#a5d6a7';
        for (let y = -10; y > -h + 8; y -= 16) {
          ctx.fillRect(sx + sw * (-y / h) - 3, y, 6, 2);
        }
        // Leaf tufts at top
        ctx.fillStyle = '#66bb6a';
        ctx.fillRect(sx + sw - 12, -h - 6, 24, 10);
        ctx.fillStyle = '#81c784';
        ctx.fillRect(sx + sw - 8, -h - 10, 16, 6);
      }
      break;
    }

    case 'stone_lantern': {
      // Mossy Japanese Stone Lantern (Tōrō) with warm glowing paper core
      ctx.fillStyle = '#546e7a';
      ctx.fillRect(-12, 0, 24, 10);
      ctx.fillRect(-7, -24, 14, 24);
      ctx.fillStyle = '#78909c';
      ctx.fillRect(-14, -40, 28, 16);
      const glow = 0.78 + Math.sin(time * 9 + p.x) * 0.2;
      ctx.fillStyle = `rgba(255, 224, 130, ${glow})`;
      ctx.fillRect(-8, -36, 16, 10);
      ctx.fillStyle = '#455a64';
      ctx.beginPath();
      ctx.moveTo(-20, -40);
      ctx.lineTo(0, -54);
      ctx.lineTo(20, -40);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'giant_bones': {
      // Colossal Curved Leviathan Ribcage jutting from the desert sand (Map 3 South Bone Graveyard!)
      ctx.strokeStyle = '#d7ccc8';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      for (const ox of [-22, 0, 22]) {
        ctx.beginPath();
        ctx.moveTo(ox - 10, 10);
        ctx.quadraticCurveTo(ox - 20, -34, ox + 12, -52);
        ctx.stroke();
      }
      ctx.strokeStyle = '#fff8e1';
      ctx.lineWidth = 4;
      for (const ox of [-22, 0, 22]) {
        ctx.beginPath();
        ctx.moveTo(ox - 12, 6);
        ctx.quadraticCurveTo(ox - 21, -34, ox + 10, -50);
        ctx.stroke();
      }
      break;
    }

    case 'palm_tree': {
      // Sunlit Oasis Palm Tree with curved trunk & swaying emerald fronds (Map 3 NE Hidden Oasis!)
      ctx.strokeStyle = '#795548';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.quadraticCurveTo(-12, -26, 6 + sway, -64);
      ctx.stroke();
      ctx.strokeStyle = '#a1887f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-2, 8);
      ctx.quadraticCurveTo(-13, -26, 4 + sway, -64);
      ctx.stroke();
      // Fronds radiating from crown
      const cx = 6 + sway;
      const cy = -66;
      const angles = [-2.7, -2.1, -1.2, -0.4, 0.3, 0.9];
      for (const a of angles) {
        ctx.strokeStyle = '#2e7d32';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 18 - 10, cx + Math.cos(a) * 40, cy + Math.sin(a) * 28 + 10);
        ctx.stroke();
        ctx.strokeStyle = '#66bb6a';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      // Golden coconuts
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(cx - 6, cy + 2, 6, 6);
      ctx.fillRect(cx + 2, cy + 3, 6, 6);
      break;
    }

    case 'crystal_spire': {
      // Glowing jagged crystal cluster (Amber-Cyan in Map 3 SE Scorched Dunes; Toxic Gold-Green in Map 4 South Sulfur!)
      const isSulfur = p.id.startsWith('m4_');
      const mainCol = isSulfur ? '#9ccc65' : '#ffab00';
      const hiCol = isSulfur ? '#eeff41' : '#ffe57f';
      const darkCol = isSulfur ? '#558b2f' : '#e65100';
      const glow = 0.25 + Math.sin(time * 4 + p.x) * 0.12;
      ctx.fillStyle = isSulfur ? `rgba(198, 255, 0, ${glow})` : `rgba(255, 196, 0, ${glow})`;
      ctx.beginPath();
      ctx.arc(0, -18, 34, 0, Math.PI * 2);
      ctx.fill();
      // 3 faceted crystal shards
      const drawShard = (ox: number, h: number, w: number) => {
        ctx.fillStyle = mainCol;
        ctx.beginPath();
        ctx.moveTo(ox - w, 8);
        ctx.lineTo(ox - w * 0.4, -h);
        ctx.lineTo(ox, -h - 10);
        ctx.lineTo(ox + w * 0.7, -h * 0.7);
        ctx.lineTo(ox + w, 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = hiCol;
        ctx.beginPath();
        ctx.moveTo(ox - w * 0.4, -h);
        ctx.lineTo(ox, -h - 10);
        ctx.lineTo(ox, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = darkCol;
        ctx.fillRect(ox + 2, -h * 0.6, w * 0.5, h * 0.6 + 6);
      };
      drawShard(-13, 30, 8);
      drawShard(13, 26, 8);
      drawShard(0, 48, 11);
      break;
    }

    case 'sword_grave': {
      // Skewered Ancient Greatsword Monument in Pale Volcanic Ash (Map 4 North Ashen Cliffs!)
      ctx.fillStyle = '#455a64';
      ctx.beginPath();
      ctx.ellipse(0, 4, 20, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(-0.14);
      // Weathered steel greatsword blade plunged into earth
      ctx.fillStyle = '#78909c';
      ctx.fillRect(-5, -52, 10, 56);
      ctx.fillStyle = '#cfd8dc';
      ctx.fillRect(-4, -52, 4, 52);
      // Crossguard & pommel
      ctx.fillStyle = '#37474f';
      ctx.fillRect(-18, -54, 36, 7);
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(-3, -68, 6, 15);
      ctx.fillStyle = '#b0bec5';
      ctx.fillRect(-5, -72, 10, 5);
      // Tattered crimson war banner fluttering in ash wind
      ctx.fillStyle = '#b71c1c';
      ctx.beginPath();
      ctx.moveTo(4, -46);
      ctx.lineTo(24 + sway * 1.4, -40);
      ctx.lineTo(18 + sway, -24);
      ctx.lineTo(4, -32);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
  }

  ctx.restore();
}
