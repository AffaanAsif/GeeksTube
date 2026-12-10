// GeeksTube logo, used for search-result branding and the Organization schema.
export const dynamic = "force-static";
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect width="512" height="512" rx="112" fill="#111"/><g fill="none" stroke="#fff" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"><polyline points="144,144 288,256 144,368"/><line x1="320" y1="384" x2="416" y2="384"/></g></svg>';
export function GET() {
  return new Response(SVG, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } });
}
