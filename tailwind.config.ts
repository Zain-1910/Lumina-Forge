import type { Config } from 'tailwindcss';
const config: Config = { content: ['./src/**/*.{ts,tsx}'], theme: { extend: { colors: { ink: '#07070d', cyan: '#22d3ee', violet: '#8b5cf6', amber: '#f59e0b' }, fontFamily: { sans: ['var(--font-inter)'], display: ['var(--font-space)'] } } }, plugins: [] };
export default config;
