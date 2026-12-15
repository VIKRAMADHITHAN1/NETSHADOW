export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {
    fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    colors: { bg: '#090A09', bg2: '#0F100F', panel: '#141514', hover: '#191A18', line: '#292A27',
      tx: '#F2F0E8', tx2: '#A6A49B', mut: '#6F706A', amber: '#D89A3D', amber2: '#F2B24C',
      ok: '#6FAF82', warn: '#D5A34B', bad: '#C9645F', info: '#7C91AD' } } },
}
