/** Draws a small picture away from the page, which goes on meanwhile. */

/** A card is up to 290 pixels wide, and a sharp screen has two for each. */
const LONGEST = 512;
const QUALITY = 0.88;

async function draw(content: Blob): Promise<Blob | null> {
  const whole = await createImageBitmap(content);
  const by = Math.min(1, LONGEST / Math.max(whole.width, whole.height));
  if (by === 1 && content.type !== 'image/gif') return null; // that one would move all the time
  const canvas = new OffscreenCanvas(Math.max(1, whole.width * by), Math.max(1, whole.height * by));
  const pen = canvas.getContext('2d');
  if (!pen) return null;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(whole, 0, 0, canvas.width, canvas.height);
  return canvas.convertToBlob({ type: 'image/webp', quality: QUALITY });
}

addEventListener('message', ({ data }: MessageEvent<Blob>) => {
  // The browser can't read every picture here, such as an SVG, and those are their own small picture
  void draw(data).then(postMessage, () => postMessage(null));
});
