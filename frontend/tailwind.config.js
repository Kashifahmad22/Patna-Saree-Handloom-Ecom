/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // Older screens use rose-900/950 for emphasis and primary buttons; point them at the brand palette
      // (src/styles/theme.css --wine / --wine-strong) so every page shares one colour scheme.
      colors: {
        rose: { 900: '#b0144f', 950: '#8f0f40' }
      }
    },
  },
  plugins: [],
}