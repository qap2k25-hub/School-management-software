/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx}',
    './src/components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: '#102244',
        navydeep: '#080a12',
        navy900: '#0b1226',
        accent: '#1e3a5f',
        qamber: '#fbbf24',
        qamberdeep: '#f59e0b',
        qgreen: '#16a34a',
        qblue: '#2563eb',
        qorange: '#ea580c',
        qpurple: '#7c3aed',
        routinefill: '#d7dee8',
      },
    },
  },
  plugins: [],
};
