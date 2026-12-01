/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx}',
    './src/components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: '#16294a',
        accent: '#1e3a5f',
        routinefill: '#d7dee8',
      },
    },
  },
  plugins: [],
};
