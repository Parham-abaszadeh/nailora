import { readImage } from '../../../../lib/store';

export async function GET(_req, { params }) {
  const { id } = await params;
  const image = /^[a-f0-9-]{36}$/.test(id) ? await readImage(id).catch(() => null) : null;
  if (!image) return new Response(null, { status: 404 });
  // هر تصویر شناسه جدید دارد، پس می‌شود برای همیشه در مرورگر نگه داشت
  return new Response(Buffer.from(image.data, 'base64'), { headers: { 'Content-Type': image.type, 'Cache-Control': 'public, max-age=31536000, immutable' } });
}
