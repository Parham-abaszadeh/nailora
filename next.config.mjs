const headers = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
];

/** @type {import('next').NextConfig} */
export default {
  poweredByHeader: false,
  // برای تست با موبایل در حالت npm run dev (گوشی و کامپیوتر روی یک وای‌فای)
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*'],
  async headers() {
    return [{ source: '/:path*', headers }];
  },
};
