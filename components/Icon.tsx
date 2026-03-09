import React from 'react';
import { Text, StyleSheet, TextStyle } from 'react-native';

const MATERIAL_ICONS_GLYPHS: Record<string, number> = {
  "home": 59530,
  "home-filled": 59826,
  "bookmark-added": 58777,
  "check": 58826,
  "menu-book": 59929,
  "celebration": 60005,
  "chevron-right": 58828,
  "arrow-back-ios": 58848,
  "emoji-events": 59939,
  "chevron-left": 58827,
  "help": 59527,
  "check-circle": 59500,
  "error-outline": 57345,
  "lock": 59543,
  "arrow-forward": 58824,
  "person": 59389,
  "person-outline": 59391,
  "wifi-off": 58952,
  "leaderboard": 61964,
  "camera-alt": 58288,
  "close": 58829,
  "calendar-today": 59701,
  "notifications": 59380,
  "access-alarm": 57744,
  "schedule": 59573,
  "format-size": 57925,
  "keyboard-arrow-up": 58134,
  "keyboard-arrow-down": 58131,
  "groups": 62003,
  "wb-sunny": 58416,
  "cloud": 58045,
  "cloud-queue": 58050,
  "grain": 58346,
  "ac-unit": 60219,
  "flash-on": 58343,
  "blur-on": 58277,
  "water-drop": 59288,
  "book": 59493,
  "today": 59615,
};

export type MaterialIconName = keyof typeof MATERIAL_ICONS_GLYPHS;

interface IconProps {
  name: MaterialIconName;
  size?: number;
  color?: string;
  style?: TextStyle;
}

export function Icon({ name, size = 24, color = '#000', style }: IconProps) {
  const glyph = MATERIAL_ICONS_GLYPHS[name];
  if (glyph === undefined) {
    if (__DEV__) console.warn(`Icon "${name}" not found in glyph map`);
    return null;
  }

  return (
    <Text
      style={[
        styles.icon,
        { fontSize: size, color },
        style,
      ]}
      allowFontScaling={false}
    >
      {String.fromCodePoint(glyph)}
    </Text>
  );
}

const styles = StyleSheet.create({
  icon: {
    fontFamily: 'MaterialIcons',
    fontWeight: 'normal',
    fontStyle: 'normal',
  },
});
