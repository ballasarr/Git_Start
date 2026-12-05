import { useColorScheme } from 'react-native';

const light = {
  bg: '#F7F7F5',
  card: '#FFFFFF',
  text: '#16181D',
  muted: '#5F6673',
  border: '#E2E4E8',
  accent: '#1F5EFF',
  accentText: '#FFFFFF',
  danger: '#C62828',
  success: '#2E7D32',
  warn: '#B26A00',
};

const dark: typeof light = {
  bg: '#0F1115',
  card: '#181B21',
  text: '#ECEEF2',
  muted: '#9AA1AD',
  border: '#2A2F38',
  accent: '#6E94FF',
  accentText: '#0F1115',
  danger: '#EF6B6B',
  success: '#66BB6A',
  warn: '#FFB74D',
};

export type Palette = typeof light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { md: 12, lg: 16, pill: 999 };
