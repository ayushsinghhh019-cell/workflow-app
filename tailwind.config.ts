import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        dark: { 50: '#e8e8ee', 100: '#b8b9c7', 200: '#9596ab', 300: '#636584', 400: '#44466d', 401: '#383A5C', 500: '#1a1b2e', 600: '#15162a', 700: '#111225', 800: '#0d0e1f', 900: '#090a18', 950: '#050510' },
        accent: { 50: '#ece8ff', 100: '#c5b8ff', 200: '#a994ff', 300: '#8264ff', 400: '#6944ff', 500: '#4316ff', 600: '#3d14e8', 700: '#2f10b5', 800: '#250c8c', 900: '#1c096b' },
        glow: { purple: '#7c3aed', blue: '#3b82f6', cyan: '#06b6d4', emerald: '#10b981', amber: '#f59e0b', rose: '#f43f5e' },
      },
      fontFamily: { sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'] },
      backgroundImage: {
        'glass-gradient': 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 100%)',
        'glow-gradient': 'linear-gradient(135deg, #7c3aed 0%, #3b82f6 50%, #06b6d4 100%)',
        'card-gradient': 'linear-gradient(180deg, rgba(26,27,46,0.8) 0%, rgba(13,14,31,0.9) 100%)',
      },
      boxShadow: {
        'glass': '0 8px 32px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
        'glow-sm': '0 0 15px rgba(124, 58, 237, 0.3)',
        'glow-md': '0 0 30px rgba(124, 58, 237, 0.4)',
        'glow-lg': '0 0 60px rgba(124, 58, 237, 0.3)',
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        float: { '0%, 100%': { transform: 'translateY(0px)' }, '50%': { transform: 'translateY(-10px)' } },
        glow: { '0%': { boxShadow: '0 0 15px rgba(124,58,237,0.3)' }, '100%': { boxShadow: '0 0 30px rgba(124,58,237,0.6)' } },
      },
    },
  },
  plugins: [],
};
export default config;
