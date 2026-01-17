import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // 브랜드 컬러 (토스 블루)
        brand: {
          primary: '#3182F6',
          'primary-hover': '#1B64DA',
          'primary-pressed': '#0D4FC0',
          'primary-light': '#E8F3FF',
          'primary-lighter': '#F0F7FF',
          DEFAULT: '#3182F6', // bg-brand, text-brand로 사용 가능
        },

        // 시맨틱 컬러
        semantic: {
          success: '#00C853',
          'success-light': '#E8F9EE',
          error: '#FF5252',
          'error-light': '#FFEBEE',
          warning: '#FFB300',
          'warning-light': '#FFF8E6',
          info: '#2196F3',
          'info-light': '#E3F2FD',
        },

        // 거래 유형 컬러
        transaction: {
          expense: '#3182F6',
          'expense-light': '#E8F3FF',
          'expense-dark': '#1D4ED8',
          income: '#059669',
          'income-light': '#D1FAE5',
          'income-dark': '#047857',
          balance: '#FF5252',
          'balance-positive': '#059669',
          'balance-negative': '#3182F6',
        },

        // 소유자 컬러
        owner: {
          husband: '#3B82F6',
          'husband-light': '#DBEAFE',
          wife: '#EC4899',
          'wife-light': '#FCE7F3',
          solo: '#6366F1',
          'solo-light': '#E0E7FF',
        },
      },
      keyframes: {
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '10%, 30%, 50%, 70%, 90%': { transform: 'translateX(-4px)' },
          '20%, 40%, 60%, 80%': { transform: 'translateX(4px)' },
        },
      },
      animation: {
        shake: 'shake 0.5s ease-in-out',
      },
    },
  },
  plugins: [],
}

export default config
