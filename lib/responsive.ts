import { Dimensions, PixelRatio, Platform } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

const scaleX = SCREEN_WIDTH / BASE_WIDTH;
const scaleY = SCREEN_HEIGHT / BASE_HEIGHT;
const fontScaleFactor = 1;

export function rs(size: number): number {
  if (Platform.OS === 'web') return size;
  return Math.round(PixelRatio.roundToNearestPixel(size * scaleX));
}

export function vs(size: number): number {
  if (Platform.OS === 'web') return size;
  const scale = Math.min(scaleY, scaleX);
  return Math.round(PixelRatio.roundToNearestPixel(size * scale));
}

export function ms(size: number, factor: number = 0.5): number {
  if (Platform.OS === 'web') return size;
  return Math.round(PixelRatio.roundToNearestPixel(size + (scaleX - 1) * size * factor));
}

export function fs(size: number): number {
  if (Platform.OS === 'web') return size;
  return Math.round(PixelRatio.roundToNearestPixel((size * scaleX) / fontScaleFactor));
}

export { scaleX, scaleY, fontScaleFactor, SCREEN_WIDTH, SCREEN_HEIGHT };
