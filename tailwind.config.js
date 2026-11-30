/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"IBM Plex Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        ink: 'var(--ink)',
        soft: 'var(--ink-soft)',
        faint: 'var(--ink-faint)',
        paper: 'var(--paper)',
        panel: 'var(--panel)',
        line: 'var(--line)',
        local: 'var(--local)',
        cloud: 'var(--cloud)',
        collab: 'var(--collab)',
        human: 'var(--human)',
        vault: 'var(--vault)',
        pending: 'var(--pending)',
        blocked: 'var(--blocked)',
      },
    },
  },
  plugins: [],
}
