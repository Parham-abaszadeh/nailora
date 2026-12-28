export default function manifest() {
  return {
    name: 'سالن ناخن نایلورا', short_name: 'نایلورا', start_url: '/', display: 'standalone', dir: 'rtl', lang: 'fa',
    background_color: '#fdf5f9', theme_color: '#fdf5f9',
    icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })),
  };
}
