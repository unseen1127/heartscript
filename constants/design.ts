import { rs, vs, fs } from '@/lib/responsive';

export const Spacing = {
  xxs: vs(2),
  xs: vs(4),
  sm: vs(8),
  md: vs(12),
  lg: vs(16),
  xl: vs(20),
  xxl: vs(24),
  xxxl: vs(32),
} as const;

export const HSpacing = {
  xxs: rs(2),
  xs: rs(4),
  sm: rs(8),
  md: rs(12),
  lg: rs(16),
  xl: rs(20),
  xxl: rs(24),
  xxxl: rs(32),
} as const;

export const FontSize = {
  xxs: fs(10),
  xs: fs(11),
  sm: fs(12),
  md: fs(13),
  base: fs(14),
  lg: fs(15),
  xl: fs(16),
  xxl: fs(17),
  h3: fs(18),
  h2: fs(20),
  h1: fs(22),
  display: fs(26),
} as const;

export const LineHeight = {
  xxs: fs(14),
  xs: fs(15),
  sm: fs(17),
  md: fs(18),
  base: fs(19),
  lg: fs(21),
  xl: fs(22),
  xxl: fs(23),
  h3: fs(25),
  h2: fs(27),
  h1: fs(30),
  display: fs(35),
} as const;

export const Radius = {
  xs: rs(4),
  sm: rs(8),
  md: rs(12),
  lg: rs(14),
  xl: rs(18),
  xxl: rs(20),
  round: rs(28),
  full: rs(100),
} as const;

export const IconSize = {
  xs: rs(14),
  sm: rs(18),
  md: rs(22),
  lg: rs(26),
  xl: rs(32),
  xxl: rs(40),
  avatar: rs(56),
} as const;
