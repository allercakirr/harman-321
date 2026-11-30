import { CastAssets, RoundRecord } from '../types/game';

function loadImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  posXPercent = 50,
  posYPercent = 20
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = x;
  let offsetY = y;

  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = x - (drawW - w) * (posXPercent / 100);
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetY = y - (drawH - h) * (posYPercent / 100);
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

export async function generateTwitterShareCard(
  ermanScore: number,
  htalksScore: number,
  rounds: RoundRecord[],
  assets: CastAssets
): Promise<string> {
  const width = 1200;
  const height = 675;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Exact Harman 118 / Mantra Midnight-Navy Grunge Background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#071832');
  bgGrad.addColorStop(0.5, '#0b2246');
  bgGrad.addColorStop(1, '#040d1b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(600, 200, 30, 600, 200, 560);
  glow.addColorStop(0, 'rgba(38, 108, 198, 0.3)');
  glow.addColorStop(1, 'rgba(4, 13, 27, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Load portraits (defaulting to bundled Harman 118 + Higgsfield reaction frames)
  const ermanImg = await loadImage(
    ermanScore > htalksScore
      ? assets.ermanCelebrate || './assets/cast/erman-celebrate.png'
      : ermanScore < htalksScore
      ? assets.ermanShocked || './assets/cast/erman-shocked.png'
      : assets.ermanIdle || './assets/cast/erman-idle.png'
  );
  const htalksImg = await loadImage(
    htalksScore > ermanScore
      ? assets.htalksCelebrate || './assets/cast/htalks-celebrate.png'
      : htalksScore < ermanScore
      ? assets.htalksShocked || './assets/cast/htalks-shocked.png'
      : assets.htalksIdle || './assets/cast/htalks-idle.png'
  );

  // Twin Harman 118 Cream-Bordered Split Panels
  const panelY = 26;
  const panelH = 345;
  const panelW = 556;

  const drawHostPanel = (
    x: number,
    img: HTMLImageElement | null,
    posX: number,
    posY: number,
    score: number,
    isLeft: boolean
  ) => {
    ctx.save();
    drawRoundedRect(ctx, x, panelY, panelW, panelH, 16);
    ctx.fillStyle = '#080808';
    ctx.fill();
    ctx.clip();

    if (img) {
      drawCoverImage(ctx, img, x, panelY, panelW, panelH, posX, posY);
    }

    const vig = ctx.createLinearGradient(x, panelY + panelH - 110, x, panelY + panelH);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.82)');
    ctx.fillStyle = vig;
    ctx.fillRect(x, panelY + panelH - 110, panelW, 110);

    // Top corner brand
    if (isLeft) {
      ctx.fillStyle = '#FFE600';
      drawRoundedRect(ctx, x + 16, panelY + 16, 178, 36, 8);
      ctx.fill();
      ctx.fillStyle = '#080D14';
      ctx.font = '900 20px Inter, system-ui, sans-serif';
      ctx.fillText('HARMAN 3-2-1', x + 30, panelY + 41);
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 22px Inter, system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('HTALKS', x + panelW - 18, panelY + 40);
      ctx.textAlign = 'left';
    }

    // Score counter (bold yellow)
    ctx.fillStyle = '#FFE600';
    ctx.font = '900 72px Inter, system-ui, sans-serif';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 6;
    const scoreX = isLeft ? x + 22 : x + panelW - 22;
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.strokeText(String(score), scoreX, panelY + panelH - 22);
    ctx.fillText(String(score), scoreX, panelY + panelH - 22);
    ctx.textAlign = 'left';

    ctx.restore();

    // Exact 3px warm cream border
    drawRoundedRect(ctx, x, panelY, panelW, panelH, 16);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#EFE8D8';
    ctx.stroke();
  };

  drawHostPanel(36, ermanImg, assets.framing.ermanPosX, assets.framing.ermanPosY, ermanScore, true);
  drawHostPanel(
    width - 36 - panelW,
    htalksImg,
    assets.framing.htalksPosX,
    assets.framing.htalksPosY,
    htalksScore,
    false
  );

  // Spanning Yellow Mantra Verdict Subtitle
  const verdict =
    ermanScore > htalksScore
      ? `ERMAN YAŞAR KAZANDI! (${ermanScore} - ${htalksScore})`
      : htalksScore > ermanScore
      ? `HTALKS KAZANDI! (${htalksScore} - ${ermanScore})`
      : `BERABERE BİTTİ! (${ermanScore} - ${htalksScore})`;

  ctx.textAlign = 'center';
  ctx.font = '900 30px Inter, system-ui, sans-serif';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 6;
  ctx.strokeText(verdict, width / 2, 355);
  ctx.fillStyle = '#FFE600';
  ctx.fillText(verdict, width / 2, 355);
  ctx.textAlign = 'left';

  // Rounds Recap Rows
  const listTop = 396;
  const visibleRounds = rounds.slice(0, 5);
  const rowH = 44;

  visibleRounds.forEach((r, idx) => {
    const ry = listTop + idx * (rowH + 6);
    drawRoundedRect(ctx, 36, ry, width - 72, rowH, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(239, 232, 216, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#FFE600';
    ctx.font = '800 16px monospace';
    ctx.fillText(`T${r.roundNumber}`, 54, ry + 28);

    ctx.fillStyle = '#F8F7F3';
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.fillText(`${r.ermanClub.name}  ×  ${r.htalksClub.name}`, 106, ry + 28);

    ctx.textAlign = 'right';
    if (r.winner === 'draw') {
      ctx.fillStyle = 'rgba(248, 247, 243, 0.52)';
      ctx.font = '700 17px Inter, system-ui, sans-serif';
      ctx.fillText('PAS / BULUNAMADI', width - 54, ry + 28);
    } else {
      const sideLabel = r.winner === 'erman' ? 'ERMAN' : 'HTALKS';
      ctx.fillStyle = r.winner === 'erman' ? '#FFE600' : '#FF6B78';
      ctx.font = '800 18px Inter, system-ui, sans-serif';
      ctx.fillText(`${r.winningPlayerName || 'Onaylandı'}  (${sideLabel})`, width - 54, ry + 28);
    }
    ctx.textAlign = 'left';
  });

  ctx.fillStyle = 'rgba(248,247,243,0.48)';
  ctx.font = '700 15px Inter, system-ui, sans-serif';
  ctx.fillText('#Harman  #321Oyunu  #ErmanYaşar  #HTalks', 36, height - 16);

  return canvas.toDataURL('image/png');
}

export function buildTwitterShareText(
  ermanScore: number,
  htalksScore: number,
  rounds: RoundRecord[]
): string {
  const headline =
    ermanScore > htalksScore
      ? `🎙️ HARMAN 3-2-1 bitti! Erman Yaşar ${ermanScore}-${htalksScore} HTalks`
      : htalksScore > ermanScore
      ? `🎙️ HARMAN 3-2-1 bitti! HTalks ${htalksScore}-${ermanScore} Erman Yaşar`
      : `🎙️ HARMAN 3-2-1 berabere bitti! (${ermanScore}-${htalksScore})`;

  const lines = rounds.slice(0, 5).map((r) => {
    const badge = r.winner === 'erman' ? '🟡' : r.winner === 'htalks' ? '🔴' : '⚪';
    const ans = r.winningPlayerName ? `→ ${r.winningPlayerName}` : '→ Pas';
    return `${badge} ${r.ermanClub.shortName} × ${r.htalksClub.shortName} ${ans}`;
  });

  return `${headline}\n\n${lines.join('\n')}\n\nSen de dene! #Harman #321 #ErmanYaşar #HTalks`;
}
