/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        neon: {
          canvas: '#080a0f',
          surface: '#11151d',
          elevated: '#181e29',
          primary: '#0064e0',
          primaryHover: '#0457cb',
          accent: '#0091ff',
        },
      },
    },
  },
  plugins: [],
};
