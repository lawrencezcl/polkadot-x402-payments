/** @type {import('tailwindcss').Config} */
module.exports = {
	darkMode: ['class'],
	content: [
		'./pages/**/*.{ts,tsx}',
		'./components/**/*.{ts,tsx}',
		'./app/**/*.{ts,tsx}',
		'./src/**/*.{ts,tsx}',
	],
	theme: {
		container: {
			center: true,
			padding: {
				DEFAULT: '1rem',
				sm: '2rem',
				lg: '2rem',
			},
			screens: {
				sm: '640px',
				md: '768px',
				lg: '1024px',
				xl: '1280px',
				'2xl': '1400px',
			},
		},
		extend: {
			colors: {
				// Primary colors
				primary: {
					50: '#EEF2FF',
					100: '#E0E7FF',
					500: '#6366F1',
					700: '#4338CA',
					900: '#312E81',
					DEFAULT: '#6366F1',
				},
				// Neutral colors
				neutral: {
					50: '#F9FAFB',
					100: '#F3F4F6',
					200: '#E5E7EB',
					400: '#9CA3AF',
					600: '#4B5563',
					800: '#1F2937',
					900: '#111827',
				},
				// Semantic colors
				success: {
					50: '#D1FAE5',
					500: '#10B981',
					DEFAULT: '#10B981',
				},
				warning: {
					50: '#FEF3C7',
					500: '#F59E0B',
					DEFAULT: '#F59E0B',
				},
				error: {
					50: '#FEE2E2',
					500: '#EF4444',
					DEFAULT: '#EF4444',
				},
				info: {
					500: '#3B82F6',
					DEFAULT: '#3B82F6',
				},
				// Background
				background: {
					page: '#F9FAFB',
					card: '#F3F4F6',
				},
			},
			fontFamily: {
				sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
				mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
			},
			fontSize: {
				xs: ['12px', '16px'],
				sm: ['14px', '20px'],
				base: ['16px', '24px'],
				lg: ['18px', '28px'],
				xl: ['20px', '28px'],
				'2xl': ['24px', '32px'],
				'3xl': ['30px', '36px'],
				'4xl': ['36px', '40px'],
			},
			fontWeight: {
				normal: '400',
				medium: '500',
				semibold: '600',
				bold: '700',
			},
			spacing: {
				1: '8px',
				2: '16px',
				3: '24px',
				4: '32px',
				6: '48px',
				8: '64px',
				12: '96px',
				16: '128px',
			},
			borderRadius: {
				sm: '8px',
				md: '12px',
				lg: '16px',
				full: '9999px',
			},
			boxShadow: {
				sm: '0 1px 2px 0 rgba(99, 102, 241, 0.05)',
				card: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)',
				'card-hover': '0 4px 6px -1px rgba(99, 102, 241, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)',
				modal: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
			},
			transitionDuration: {
				fast: '150ms',
				base: '250ms',
				slow: '350ms',
			},
			transitionTimingFunction: {
				default: 'cubic-bezier(0.4, 0, 0.2, 1)',
				'in-out': 'cubic-bezier(0.4, 0, 0.6, 1)',
			},
			keyframes: {
				'accordion-down': {
					from: { height: 0 },
					to: { height: 'var(--radix-accordion-content-height)' },
				},
				'accordion-up': {
					from: { height: 'var(--radix-accordion-content-height)' },
					to: { height: 0 },
				},
				shimmer: {
					'0%': { backgroundColor: '#E5E7EB' },
					'50%': { backgroundColor: '#F3F4F6' },
					'100%': { backgroundColor: '#E5E7EB' },
				},
			},
			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
				shimmer: 'shimmer 1.5s infinite',
			},
		},
	},
	plugins: [require('tailwindcss-animate')],
}
