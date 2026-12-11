/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: '#F6F6F4',
        ink: '#111111',
        muted: '#666666',
        tape: '#FFE600',
        reader: '#0D0D0D',
      },
      fontFamily: {
        sans: ['"Space Grotesk"', '-apple-system', 'BlinkMacSystemFont', '"Helvetica Neue"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        brutal: '4px 4px 0px #111111',
        'brutal-sm': '2px 2px 0px #111111',
      },
    },
  },
  plugins: [],
};
