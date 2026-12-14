// Configuração do Tailwind (CSS compilado em assets/tailwind.css).
// O GitHub Actions recompila sozinho a cada mudança em .html ou assets/*.js (workflow "Compilar CSS").
// Lectnex Design System v1.1: as cores da marca leem os tokens de assets/lectnex-tokens.css,
// que mudam com o tema (Midnight em html.dark, Daylight sem .dark). As escalas neutras e semânticas
// (slate, emerald, rose, amber) foram trocadas pelos tons da especificação.
const v = n => `rgb(var(--lx-${n}-rgb) / <alpha-value>)`;
module.exports = {
    darkMode: 'class',
    content: ['./*.html', './assets/*.js', './scripts/*.py'],
    theme: {
        extend: {
            colors: {
                lect: {
                    navy: '#14243A', teal: v('primary'), tealDark: v('primary'), tealLight: v('primary'),
                    orange: v('warning'), bgDark: v('bg'), cardDark: v('surface'), borderDark: v('border'),
                    cyan: v('cyan'), surface: v('surface'), surfaceAlt: v('surface-alt'), hover: v('surface-hover'),
                    border: v('border'), borderStrong: v('border-strong'), primary: v('primary'), primarySoft: v('primary-soft'),
                    pos: v('positive'), neg: v('negative'), warn: v('warning'), text: v('text'), text2: v('text-secondary'), muted: v('text-muted')
                },
                slate: { 50: '#F3F6FA', 100: '#EAF0F7', 200: '#DCE4EE', 300: '#C3CFDD', 400: '#95A9C6', 500: '#8196B1', 600: '#53657D', 700: '#2C4B65', 800: '#19324D', 900: '#11243A', 950: '#07111F' },
                emerald: { 50: '#ECF9F2', 100: '#DFF4E9', 200: '#B9E9CF', 300: '#6FE3A3', 400: '#31D17C', 500: '#1FB46A', 600: '#087A4C', 700: '#087A4C', 800: '#065F3B', 900: '#10352D', 950: '#0A241E' },
                rose: { 50: '#FDF1F4', 100: '#FCE8ED', 200: '#F7CAD5', 300: '#FF9AAB', 400: '#FF6B81', 500: '#EC5069', 600: '#BE3451', 700: '#BE3451', 800: '#8D2038', 900: '#3B2334', 950: '#2A1825' },
                amber: { 50: '#FFF7EB', 100: '#FFF0D9', 200: '#FFE0B0', 300: '#FFC97F', 400: '#FFB14A', 500: '#F59E2E', 600: '#A65A0A', 700: '#A65A0A', 800: '#7A4207', 900: '#362B25', 950: '#241C17' }
            },
            fontFamily: {
                sans: ['Inter', 'system-ui', 'sans-serif'],
                mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
                display: ['Sora', 'Inter', 'sans-serif']
            }
        }
    }
};
