import type { Config } from "tailwindcss";

export default {
	darkMode: ["class"],
	content: [
		"./pages/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./app/**/*.{ts,tsx}",
		"./src/**/*.{ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: {
				DEFAULT: '1rem',
				sm: '1.5rem',
				md: '2rem',
				lg: '2.5rem',
				xl: '3rem',
			},
			screens: {
				'2xl': '1400px'
			}
		},
		extend: {
			fontFamily: {
				sans: ['Archivo', 'system-ui', 'sans-serif'],
				display: ['Archivo', 'system-ui', 'sans-serif'],
			},
			minHeight: {
				'touch': '44px', // Minimum touch target size
			},
			minWidth: {
				'touch': '44px', // Minimum touch target size
			},
			fontSize: {
				'mobile-base': ['16px', { lineHeight: '24px' }], // Prevent zoom on iOS
				'mobile-sm': ['14px', { lineHeight: '20px' }],
			},
			colors: {
				overlay: 'hsl(var(--overlay))',
				'primary-glow': 'hsl(var(--primary-glow))',
				rarity: {
					common: 'hsl(var(--rarity-common))',
					uncommon: 'hsl(var(--rarity-uncommon))',
					rare: 'hsl(var(--rarity-rare))',
					epic: 'hsl(var(--rarity-epic))',
					legendary: 'hsl(var(--rarity-legendary))',
				},
				success: 'hsl(var(--success))',
				champion: {
					DEFAULT: 'hsl(var(--champion))',
					foreground: 'hsl(var(--champion-foreground))',
				},
				critical: 'hsl(var(--critical))',
				stat: {
					hp: 'hsl(var(--stat-hp))',
					damage: 'hsl(var(--stat-damage))',
					speed: 'hsl(var(--stat-speed))',
					defense: 'hsl(var(--stat-defense))',
					venom: 'hsl(var(--stat-venom))',
					webcraft: 'hsl(var(--stat-webcraft))',
				},
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				ring: 'hsl(var(--ring))',
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				primary: {
					DEFAULT: 'hsl(var(--primary))',
					foreground: 'hsl(var(--primary-foreground))',
					glow: 'hsl(var(--primary-glow))'
				},
				secondary: {
					DEFAULT: 'hsl(var(--secondary))',
					foreground: 'hsl(var(--secondary-foreground))'
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive))',
					foreground: 'hsl(var(--destructive-foreground))'
				},
				muted: {
					DEFAULT: 'hsl(var(--muted))',
					foreground: 'hsl(var(--muted-foreground))'
				},
				accent: {
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))'
				},
				popover: {
					DEFAULT: 'hsl(var(--popover))',
					foreground: 'hsl(var(--popover-foreground))'
				},
				card: {
					DEFAULT: 'hsl(var(--card))',
					foreground: 'hsl(var(--card-foreground))'
				},
				sidebar: {
					DEFAULT: 'hsl(var(--sidebar-background))',
					foreground: 'hsl(var(--sidebar-foreground))',
					primary: 'hsl(var(--sidebar-primary))',
					'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
					accent: 'hsl(var(--sidebar-accent))',
					'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
					border: 'hsl(var(--sidebar-border))',
					ring: 'hsl(var(--sidebar-ring))'
				}
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)',
				xl: 'calc(var(--radius) + 4px)',
				'2xl': 'calc(var(--radius) + 8px)'
			},
			backdropBlur: {
				xs: '2px',
			},
			boxShadow: {
				'glow': 'var(--shadow-glow)',
				'glass': 'var(--shadow-lg)',
			},
			keyframes: {
				'accordion-down': {
					from: { height: '0', opacity: '0' },
					to: { height: 'var(--radix-accordion-content-height)', opacity: '1' }
				},
				'accordion-up': {
					from: { height: 'var(--radix-accordion-content-height)', opacity: '1' },
					to: { height: '0', opacity: '0' }
				},
				'fade-in': {
					'0%': { opacity: '0', transform: 'translateY(10px)' },
					'100%': { opacity: '1', transform: 'translateY(0)' }
				},
				'fade-out': {
					'0%': { opacity: '1', transform: 'translateY(0)' },
					'100%': { opacity: '0', transform: 'translateY(10px)' }
				},
				'scale-in': {
					'0%': { transform: 'scale(0.95)', opacity: '0' },
					'100%': { transform: 'scale(1)', opacity: '1' }
				},
				'scale-out': {
					from: { transform: 'scale(1)', opacity: '1' },
					to: { transform: 'scale(0.95)', opacity: '0' }
				},
				'slide-in-right': {
					'0%': { transform: 'translateX(100%)' },
					'100%': { transform: 'translateX(0)' }
				},
				'slide-out-right': {
					'0%': { transform: 'translateX(0)' },
					'100%': { transform: 'translateX(100%)' }
				},
				'float': {
					'0%, 100%': { transform: 'translateY(0px)' },
					'50%': { transform: 'translateY(-10px)' }
				},
				'pulse-glow': {
					'0%, 100%': { boxShadow: 'var(--shadow-glow)' },
					'50%': { boxShadow: 'var(--shadow-glow), 0 0 30px hsl(var(--primary-glow) / 0.4)' }
				},
				'shimmer': {
					'0%': { backgroundPosition: '-200% 0' },
					'100%': { backgroundPosition: '200% 0' }
				},
				'legendary-shimmer': {
					'0%': { backgroundPosition: '0% 50%' },
					'100%': { backgroundPosition: '200% 50%' }
				},
				'stat-fill': {
					'0%': { width: '0%' },
					'100%': { width: 'var(--stat-target, 100%)' }
				},
				'count-up': {
					'0%': { transform: 'translateY(8px)', opacity: '0' },
					'100%': { transform: 'translateY(0)', opacity: '1' }
				},
				'scroll': {
					'0%': { transform: 'translateX(0)' },
					'100%': { transform: 'translateX(-50%)' }
				},
				'heartbeat': {
					'0%, 100%': { transform: 'scaleY(1)' },
					'25%': { transform: 'scaleY(1.18)' },
					'50%': { transform: 'scaleY(0.95)' },
					'75%': { transform: 'scaleY(1.08)' }
				},
				'recoil-shake': {
					'0%, 100%': { transform: 'translateX(0)' },
					'15%': { transform: 'translateX(-6px)' },
					'35%': { transform: 'translateX(5px)' },
					'55%': { transform: 'translateX(-3px)' },
					'75%': { transform: 'translateX(2px)' }
				},
				'screen-shake': {
					'0%, 100%': { transform: 'translate(0,0)' },
					'20%': { transform: 'translate(-4px,2px)' },
					'40%': { transform: 'translate(3px,-3px)' },
					'60%': { transform: 'translate(-2px,-2px)' },
					'80%': { transform: 'translate(3px,2px)' }
				},
				'finisher-flash': {
					'0%, 100%': { opacity: '0' },
					'15%': { opacity: '0.75' }
				}
			},
			animation: {
				'accordion-down': 'accordion-down 0.3s ease-out',
				'accordion-up': 'accordion-up 0.3s ease-out',
				'fade-in': 'fade-in 0.4s ease-out',
				'fade-out': 'fade-out 0.4s ease-out',
				'scale-in': 'scale-in 0.3s ease-out',
				'scale-out': 'scale-out 0.3s ease-out',
				'slide-in-right': 'slide-in-right 0.4s ease-out',
				'slide-out-right': 'slide-out-right 0.4s ease-out',
				'float': 'float 6s ease-in-out infinite',
				'pulse-glow': 'pulse-glow 3s ease-in-out infinite',
				'shimmer': 'shimmer 2s linear infinite',
				'legendary-shimmer': 'legendary-shimmer 3.5s linear infinite',
				'stat-fill': 'stat-fill 0.9s cubic-bezier(0.22, 1, 0.36, 1) forwards',
				'count-up': 'count-up 0.4s ease-out',
				'scroll': 'scroll 13s linear infinite',
				'heartbeat': 'heartbeat 1.1s ease-in-out infinite',
				'recoil-shake': 'recoil-shake 0.35s ease-out',
				'screen-shake': 'screen-shake 0.4s ease-out',
				'finisher-flash': 'finisher-flash 0.45s ease-out'
			},
			spacing: {
				'safe': 'env(safe-area-inset-bottom)',
				'safe-top': 'env(safe-area-inset-top)',
				'safe-left': 'env(safe-area-inset-left)',
				'safe-right': 'env(safe-area-inset-right)',
			}
		}
	},
	plugins: [require("tailwindcss-animate")],
} satisfies Config;
