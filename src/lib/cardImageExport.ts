import { REACTION_OPTIONS, type CardColor, type Confession } from '../types';

const COLOR_GRADIENTS: Record<CardColor, [string, string]> = {
  tangerine: ['#EA580C', '#B83D00'],
  cobalt: ['#2563EB', '#1E3A8A'],
  emerald: ['#059669', '#065F46'],
  crimson: ['#E11D48', '#881337'],
  ochre: ['#CA8A04', '#854D0E'],
  slate: ['#2E2E2E', '#121212'],
};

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

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export async function exportConfessionCardPng(confession: Confession): Promise<void> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');

  // Background gradient matching the confession's signature Jodel color
  const [startColor, endColor] = COLOR_GRADIENTS[confession.color] ?? COLOR_GRADIENTS.tangerine;
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, startColor);
  bg.addColorStop(1, endColor);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric ambient sheen
  const sheen = ctx.createRadialGradient(width * 0.85, height * 0.12, 40, width * 0.85, height * 0.12, 560);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);

  const pad = 92;

  // Top Header: Brand wordmark + Channel / Zone metadata
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 42px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Campus Gist', pad, 128);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.font = '600 28px "DM Sans", system-ui, sans-serif';
  const metaParts = ['Confessions'];
  if (confession.locationName) metaParts.push(confession.locationName);
  if (confession.isEphemeral) metaParts.push('24h Late Night');
  ctx.fillText(metaParts.join('  ·  '), pad, 178);

  // Top Hairline Divider
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(pad, 214, width - pad * 2, 2);

  // Body Text (dynamically sized for comfortable reading)
  const bodyLen = confession.body.length;
  const fontSize = bodyLen > 320 ? 40 : bodyLen > 180 ? 48 : 56;
  const lineHeight = Math.round(fontSize * 1.38);
  ctx.font = `600 ${fontSize}px "DM Sans", system-ui, sans-serif`;
  ctx.fillStyle = '#FFFFFF';

  const maxTextWidth = width - pad * 2;
  const lines = wrapLines(ctx, confession.body, maxTextWidth).slice(0, 12);

  const pollBlockHeight =
    confession.hasPoll && confession.pollOptions.length >= 2
      ? confession.pollOptions.length * 82 + 40
      : 0;
  const contentHeight = lines.length * lineHeight + pollBlockHeight;
  const availableTop = 260;
  const availableBottom = height - 240;
  const startY = Math.max(
    availableTop + fontSize,
    availableTop + (availableBottom - availableTop - contentHeight) / 2 + fontSize
  );

  let cursorY = startY;
  for (const line of lines) {
    ctx.fillText(line, pad, cursorY);
    cursorY += lineHeight;
  }

  // Optional Poll Preview
  if (confession.hasPoll && confession.pollOptions.length >= 2) {
    cursorY += 28;
    const totalVotes = confession.pollCounts.reduce((acc, n) => acc + n, 0);
    for (let i = 0; i < confession.pollOptions.length; i += 1) {
      const opt = confession.pollOptions[i];
      const count = confession.pollCounts[i] ?? 0;
      const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

      drawRoundedRect(ctx, pad, cursorY, maxTextWidth, 66, 18);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fill();

      if (pct > 0) {
        drawRoundedRect(ctx, pad, cursorY, Math.max(36, (maxTextWidth * pct) / 100), 66, 18);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fill();
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 28px "DM Sans", system-ui, sans-serif';
      const label = opt.length > 40 ? `${opt.slice(0, 39)}…` : opt;
      ctx.fillText(label, pad + 26, cursorY + 43);

      ctx.font = '600 26px "JetBrains Mono", monospace';
      const pctText = `${pct}%`;
      const pctW = ctx.measureText(pctText).width;
      ctx.fillText(pctText, pad + maxTextWidth - pctW - 26, cursorY + 43);

      cursorY += 82;
    }
  }

  // Bottom Hairline Divider
  const footerTop = height - 196;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(pad, footerTop, width - pad * 2, 2);

  // Metrics & Reaction Summary Row
  const reactionsSummary = REACTION_OPTIONS.map((r) => {
    const c = confession.reactions?.[r.key] ?? 0;
    return c > 0 ? `${r.emoji} ${c}` : null;
  })
    .filter(Boolean)
    .join('   ');

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 28px "JetBrains Mono", monospace';
  const statsText = `▲ ${confession.score}   ·   ${confession.replyCount} ${
    confession.replyCount === 1 ? 'reply' : 'replies'
  }${reactionsSummary ? `   ·   ${reactionsSummary}` : ''}`;
  ctx.fillText(statsText, pad, footerTop + 56);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = '500 24px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Anonymous Campus Confessions  ·  Campus Gist', pad, footerTop + 110);

  // Download PNG cleanly
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png', 1)
  );
  if (!blob) throw new Error('Could not generate card image.');

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `campus-gist-${confession.id.slice(0, 8)}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
