/**
 * Сжатие изображения рекламного баннера на клиенте перед загрузкой в Supabase Storage.
 * Уменьшает размер до maxWidth (по умолчанию 1080px) и кодирует в JPEG/WebP,
 * чтобы баннеры быстро загружались и открывались даже при слабом мобильном интернете.
 */
export async function compressBannerImage(
  file: File,
  maxWidth = 1080,
  quality = 0.82
): Promise<{ blob: Blob; extension: string; contentType: string }> {
  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
      el.src = imageUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const preferWebp =
      typeof canvas.toDataURL === 'function' &&
      canvas.toDataURL('image/webp').startsWith('data:image/webp');
    const contentType = preferWebp ? 'image/webp' : 'image/jpeg';
    const extension = preferWebp ? 'webp' : 'jpg';

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (res) => {
          if (res) resolve(res);
          else reject(new Error('IMAGE_COMPRESS_FAILED'));
        },
        contentType,
        quality
      );
    });

    return { blob, extension, contentType };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
