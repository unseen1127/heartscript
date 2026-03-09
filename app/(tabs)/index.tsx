import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, Platform, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, MaterialIconName } from '@/components/Icon';
import { router } from 'expo-router';
import { useApp } from '@/lib/AppContext';
import Colors from '@/constants/colors';
import { rs, vs, ms, fs } from '@/lib/responsive';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { getWeekLabel } from '@/lib/storage';

const DAY_LABELS = ['주일', '월', '화', '수', '목', '금', '토'];

const WEATHER_ICONS: Record<string, MaterialIconName> = {
  clear: 'wb-sunny',
  cloudy: 'cloud',
  partlyCloudy: 'cloud-queue',
  rain: 'grain',
  snow: 'ac-unit',
  thunderstorm: 'flash-on',
  fog: 'blur-on',
  drizzle: 'water-drop',
};

const WEATHER_COLORS: Record<string, string> = {
  clear: '#FFB020',
  cloudy: '#8E8EA0',
  partlyCloudy: '#A0B4C8',
  rain: '#5B9BD5',
  snow: '#90CAF9',
  thunderstorm: '#7E57C2',
  fog: '#B0BEC5',
  drizzle: '#80DEEA',
};

function getWeatherType(code: number): string {
  if (code === 0) return 'clear';
  if (code <= 3) return 'partlyCloudy';
  if (code >= 45 && code <= 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if (code >= 61 && code <= 67) return 'rain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code >= 80 && code <= 82) return 'rain';
  if (code >= 85 && code <= 86) return 'snow';
  if (code >= 95) return 'thunderstorm';
  return 'cloudy';
}

function useWeather() {
  const [weather, setWeather] = useState<{ temp: number; type: string } | null>(null);

  useEffect(() => {
    const fetchWeather = async () => {
      try {
        const res = await fetch(
          'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=temperature_2m,weather_code&timezone=Asia/Seoul'
        );
        const data = await res.json();
        if (data?.current) {
          setWeather({
            temp: Math.round(data.current.temperature_2m),
            type: getWeatherType(data.current.weather_code),
          });
        }
      } catch {}
    };
    fetchWeather();
  }, []);

  return weather;
}

function getTopBarDateInfo() {
  const now = new Date();
  const month = now.getMonth() + 1;
  const date = now.getDate();
  const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
  const dayName = dayNames[now.getDay()];
  return { month, date, dayName };
}

function getDaysSinceCreation(createdAt: string): number {
  const created = new Date(createdAt);
  const now = new Date();
  const diffMs = now.getTime() - created.getTime();
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function getStudiedDaysOfWeek(progress: any): boolean[] {
  const now = new Date();
  const currentDay = now.getDay();
  const sundayOffset = -currentDay;
  const sunday = new Date(now);
  sunday.setDate(now.getDate() + sundayOffset);
  sunday.setHours(0, 0, 0, 0);

  const result: boolean[] = [false, false, false, false, false, false, false];

  if (progress?.weekProgress) {
    for (const wp of Object.values(progress.weekProgress) as any[]) {
      if (wp?.gameResults) {
        for (const gr of wp.gameResults) {
          if (gr?.completedAt) {
            const d = new Date(gr.completedAt);
            const diffDays = Math.floor((d.getTime() - sunday.getTime()) / (1000 * 60 * 60 * 24));
            if (diffDays >= 0 && diffDays < 7) {
              result[diffDays] = true;
            }
          }
        }
      }
    }
  }

  const todayIdx = currentDay;
  if (progress?.lastStudyDate) {
    const lastStudy = new Date(progress.lastStudyDate);
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    if (lastStudy >= todayStart) {
      result[todayIdx] = true;
    }
  }

  return result;
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { profile, verses, progress, currentWeek, isLoading, getWeekProgress, s } = useApp();
  const weather = useWeather();

  const topDate = useMemo(() => getTopBarDateInfo(), []);
  const daysSince = useMemo(() => {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    return Math.floor((now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  }, []);
  const studiedDays = useMemo(() => getStudiedDaysOfWeek(progress), [progress]);

  useEffect(() => {
    if (!isLoading && !profile) {
      router.replace('/onboarding');
    }
  }, [isLoading, profile]);

  if (isLoading || !profile) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: Platform.OS === 'web' ? 67 : insets.top }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const currentVerse = verses.find(v => v.week === currentWeek);
  const weekProg = getWeekProgress(currentWeek);
  const hasSubVerses = !!(currentVerse?.subVerses && currentVerse.subVerses.length > 1);
  const totalGamesForWeek = hasSubVerses ? currentVerse!.subVerses!.length * 4 : 4;
  const completedGames = Math.min(weekProg?.gameResults?.length || 0, totalGamesForWeek);

  const currentWeekLabel = currentVerse ? getWeekLabel(currentVerse) : '';

  const handleStartLearning = (week: number, verseIdx?: number) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const params: Record<string, string> = { week: week.toString() };
    if (verseIdx !== undefined) params.verseIdx = verseIdx.toString();
    router.push({ pathname: '/learn/[week]', params });
  };

  const todayDayIdx = new Date().getDay();

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === 'web' ? 67 : insets.top }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Platform.OS === 'web' ? vs(84 + 34) : vs(100) }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.greetingSection}>
          <Text style={[styles.greetingBold, { fontSize: s(26), lineHeight: s(34) }]}>안녕하세요, <Text style={{ color: Colors.primary, textDecorationLine: 'underline', textDecorationColor: Colors.primary }}>{profile.nickname}</Text>님.</Text>
          <Text style={[styles.greetingBold, { fontSize: s(26), lineHeight: s(34) }]}>이번 주 마음에 새길 말씀이에요.</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(120).duration(400)} style={styles.weatherBar}>
          <Text style={styles.weatherBarText}>{topDate.month}월 {topDate.date}일({topDate.dayName})</Text>
          {weather && (
            <>
              <View style={styles.weatherBarDivider} />
              <Text style={styles.weatherBarText}>{weather.temp}°C</Text>
              <View style={styles.weatherBarDivider} />
              <Icon name={WEATHER_ICONS[weather.type] || 'cloud'} size={rs(16)} color={Colors.textSecondary} />
            </>
          )}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.streakCard}>
          <View style={styles.streakTopRow}>
            <View style={styles.streakLeft}>
              <Icon name="bookmark-added" size={rs(24)} color={Colors.primary} />
              <Text style={[styles.streakText, { fontSize: s(14) }]}>
                오늘은 말씀과 함께한 <Text style={styles.streakHighlight}>{daysSince}일</Text>째 입니다
              </Text>
            </View>
          </View>
          <View style={styles.streakDaysRow}>
            {DAY_LABELS.map((label, i) => {
              const isToday = i === todayDayIdx;
              const isStudied = studiedDays[i];
              const dayDate = new Date();
              dayDate.setDate(dayDate.getDate() - todayDayIdx + i);
              return (
                <View key={i} style={styles.streakDayCol}>
                  <Text style={[styles.streakDayDate, isToday && styles.streakDayDateToday]}>
                    {dayDate.getDate()}
                  </Text>
                  <Text style={[styles.streakDayLabel, isToday && styles.streakDayLabelToday]}>
                    {label}
                  </Text>
                  {isToday && !isStudied ? (
                    <View style={styles.streakDayDotDashed}>
                      <View style={styles.streakDayDotDashedInner} />
                    </View>
                  ) : (
                    <View style={[
                      styles.streakDayDot,
                      isStudied && isToday && styles.streakDayDotActive,
                      isStudied && !isToday && styles.streakDayDotPastStudied,
                    ]}>
                      {isStudied && <Icon name="check" size={rs(10)} color={isToday ? Colors.white : Colors.textTertiary} />}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </Animated.View>

        {currentVerse ? (
          hasSubVerses ? (
            currentVerse.subVerses!.map((sv, idx) => {
              const offset = idx * 4;
              const verseGames = weekProg?.gameResults?.filter(r => r.game > offset && r.game <= offset + 4) || [];
              const verseCompleted = Math.min(verseGames.length, 4);
              const verseDone = [1, 2, 3, 4].every(g => weekProg?.gameResults?.some(r => r.game === offset + g));
              return (
                <Animated.View key={idx} entering={FadeInDown.delay(200 + idx * 100).duration(500)} style={idx > 0 ? { marginTop: vs(12) } : undefined}>
                  <View style={styles.verseCard}>
                    <View style={styles.verseBadgeRow}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(6) }}>
                        <View style={styles.verseBadge}>
                          <Icon name="menu-book" size={rs(12)} color={Colors.white} />
                          <Text style={styles.verseBadgeText}>오늘의 말씀 {idx + 1}</Text>
                        </View>
                        <View style={[styles.verseBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                          <Text style={styles.verseBadgeText}>{currentVerse.month}월 {currentVerse.weekInMonth}주차({idx + 1})</Text>
                        </View>
                      </View>
                      <View style={styles.circleProgressContainer}>
                        <Svg width={18} height={18} viewBox="0 0 18 18">
                          <Circle cx={9} cy={9} r={7} stroke="rgba(255,255,255,0.3)" strokeWidth={3} fill="none" />
                          <Circle cx={9} cy={9} r={7} stroke={Colors.white} strokeWidth={3} fill="none"
                            strokeDasharray={`${2 * Math.PI * 7}`}
                            strokeDashoffset={`${2 * Math.PI * 7 * (1 - verseCompleted / 4)}`}
                            strokeLinecap="round"
                            transform="rotate(-90 9 9)"
                          />
                        </Svg>
                        <Text style={styles.circleProgressText}>진행률 {Math.min(100, Math.round((verseCompleted / 4) * 100))}%</Text>
                      </View>
                    </View>

                    {idx === 0 && currentVerse.label && (
                      <View style={styles.specialLabelRow}>
                        <Icon name="celebration" size={rs(14)} color={Colors.gold} />
                        <Text style={styles.specialLabelText}>{currentVerse.label}</Text>
                      </View>
                    )}

                    <Text style={[styles.verseText, { fontSize: s(19), lineHeight: s(32) }]}>{sv.text}</Text>
                    <Text style={[styles.referenceText, { fontSize: s(15) }]}>{sv.reference}</Text>

                    <Pressable
                      style={({ pressed }) => [styles.startButton, { paddingVertical: s(15) }, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
                      onPress={() => handleStartLearning(currentWeek, idx)}
                    >
                      <Text style={[styles.startButtonText, { fontSize: s(17) }]}>
                        {verseDone ? '다시 암송해보기' : verseCompleted > 0 ? '이어서 말씀 암송' : '말씀 암송 시작'}
                      </Text>
                      <Icon name="chevron-right" size={s(26)} color={Colors.primary} />
                    </Pressable>
                  </View>
                </Animated.View>
              );
            })
          ) : (
            <Animated.View entering={FadeInDown.delay(200).duration(500)}>
              <View style={styles.verseCard}>
                <View style={styles.verseBadgeRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: rs(6) }}>
                    <View style={styles.verseBadge}>
                      <Icon name="menu-book" size={rs(12)} color={Colors.white} />
                      <Text style={styles.verseBadgeText}>오늘의 말씀</Text>
                    </View>
                    <View style={[styles.verseBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                      <Text style={styles.verseBadgeText}>{currentWeekLabel}</Text>
                    </View>
                  </View>
                  <View style={styles.circleProgressContainer}>
                    <Svg width={18} height={18} viewBox="0 0 18 18">
                      <Circle cx={9} cy={9} r={7} stroke="rgba(255,255,255,0.3)" strokeWidth={3} fill="none" />
                      <Circle cx={9} cy={9} r={7} stroke={Colors.white} strokeWidth={3} fill="none"
                        strokeDasharray={`${2 * Math.PI * 7}`}
                        strokeDashoffset={`${2 * Math.PI * 7 * (1 - Math.min(completedGames, totalGamesForWeek) / totalGamesForWeek)}`}
                        strokeLinecap="round"
                        transform="rotate(-90 9 9)"
                      />
                    </Svg>
                    <Text style={styles.circleProgressText}>진행률 {Math.min(100, Math.round((completedGames / totalGamesForWeek) * 100))}%</Text>
                  </View>
                </View>

                {currentVerse.label && (
                  <View style={styles.specialLabelRow}>
                    <Icon name="celebration" size={rs(14)} color={Colors.gold} />
                    <Text style={styles.specialLabelText}>{currentVerse.label}</Text>
                  </View>
                )}

                <Text style={[styles.verseText, { fontSize: s(19), lineHeight: s(32) }]}>{currentVerse.text}</Text>
                <Text style={[styles.referenceText, { fontSize: s(15) }]}>{currentVerse.reference}</Text>

                <Pressable
                  style={({ pressed }) => [styles.startButton, { paddingVertical: s(15) }, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
                  onPress={() => handleStartLearning(currentWeek)}
                >
                  <Text style={[styles.startButtonText, { fontSize: s(17) }]}>
                    {weekProg?.completed ? '다시 암송해보기' : completedGames > 0 ? '이어서 말씀 암송' : '오늘의 말씀 암송 시작'}
                  </Text>
                  <Icon name="chevron-right" size={s(26)} color={Colors.primary} />
                </Pressable>
              </View>
            </Animated.View>
          )
        ) : (
          <Animated.View entering={FadeInDown.delay(200).duration(500)} style={styles.emptyCard}>
            <Icon name="menu-book" size={rs(44)} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>이번 주 말씀이 아직 등록되지 않았어요</Text>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  loadingContainer: { flex: 1, backgroundColor: Colors.background, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { paddingHorizontal: rs(20), paddingTop: vs(24) },

  greetingTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: vs(4),
  },
  dateWeatherChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(5),
    backgroundColor: Colors.borderLight,
    paddingHorizontal: rs(10),
    paddingVertical: vs(5),
    borderRadius: rs(12),
  },
  topBarDate: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(11.5),
    color: Colors.textSecondary,
    letterSpacing: -0.1,
  },
  topBarDivider: {
    width: rs(1),
    height: vs(10),
    backgroundColor: Colors.textTertiary,
    opacity: 0.4,
  },
  topBarDay: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(11.5),
    color: Colors.textSecondary,
    letterSpacing: -0.1,
  },
  topBarTemp: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(11.5),
    color: Colors.textSecondary,
    letterSpacing: -0.1,
  },

  greetingSection: {
    marginBottom: vs(24),
  },
  weatherBar: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: Colors.surface,
    borderRadius: rs(12),
    paddingHorizontal: rs(16),
    paddingVertical: vs(10),
    marginBottom: vs(16),
    gap: rs(10),
  },
  weatherBarText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(13),
    color: Colors.textSecondary,
    letterSpacing: -0.13,
  },
  weatherBarDivider: {
    width: rs(1),
    height: vs(12),
    backgroundColor: Colors.textTertiary,
    opacity: 0.4,
  },
  greetingCombined: {
    flex: 1,
    fontSize: fs(22),
    lineHeight: ms(32),
    color: Colors.textDark,
    letterSpacing: -0.22,
  },
  greetingText: {
    fontFamily: 'Pretendard-Regular',
    color: Colors.textDark,
    letterSpacing: -0.22,
  },
  greetingBold: {
    fontFamily: 'Pretendard-Bold',
    color: Colors.textDark,
    letterSpacing: -0.22,
  },

  streakCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(16),
    paddingHorizontal: rs(18),
    paddingVertical: vs(16),
    marginBottom: vs(26),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: vs(10) },
    shadowOpacity: 0.03,
    shadowRadius: rs(10),
    elevation: 2,
  },
  streakTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: vs(14),
  },
  streakLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(6),
    flexShrink: 1,
  },
  streakText: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(14),
    color: Colors.text,
    letterSpacing: -0.14,
    flex: 1,
  },
  streakHighlight: {
    fontFamily: 'Pretendard-Bold',
    color: Colors.primary,
  },
  streakDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: vs(4),
  },
  streakDayCol: {
    alignItems: 'center',
    gap: vs(4),
  },
  streakDayLabel: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(11),
    color: Colors.textTertiary,
    letterSpacing: -0.11,
  },
  streakDayLabelToday: {
    fontFamily: 'Pretendard-Bold',
    color: Colors.primary,
  },
  streakDayDate: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(13),
    color: Colors.textTertiary,
    letterSpacing: -0.13,
  },
  streakDayDateToday: {
    color: Colors.primary,
  },
  streakDayDot: {
    width: rs(18),
    height: rs(18),
    borderRadius: rs(9),
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakDayDotActive: {
    backgroundColor: Colors.primary,
  },
  streakDayDotPastStudied: {
    backgroundColor: Colors.borderLight,
  },
  streakDayDotDashed: {
    width: rs(18),
    height: rs(18),
    borderRadius: rs(9),
    borderWidth: rs(1.5),
    borderColor: Colors.primary,
    borderStyle: 'dotted' as const,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  streakDayDotDashedInner: {},

  verseCard: {
    backgroundColor: Colors.primary,
    borderRadius: rs(20),
    padding: rs(22),
    marginBottom: vs(24),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: vs(10) },
    shadowOpacity: 0.1,
    shadowRadius: rs(10),
    elevation: 4,
  },
  verseBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: vs(14),
  },
  verseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(5),
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: rs(10),
    paddingVertical: vs(5),
    borderRadius: rs(8),
  },
  verseBadgeText: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(12),
    color: Colors.white,
    letterSpacing: -0.12,
  },
  circleProgressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(6),
  },
  circleProgressText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(12),
    color: 'rgba(255,255,255,0.85)',
    letterSpacing: -0.12,
  },
  specialLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(4),
    marginBottom: vs(8),
  },
  specialLabelText: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(12),
    color: '#FFD700',
    letterSpacing: -0.12,
  },
  verseText: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(19),
    color: Colors.white,
    lineHeight: ms(32),
    letterSpacing: -0.19,
    marginBottom: vs(10),
  },
  referenceText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(15),
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: -0.15,
    marginBottom: vs(28),
  },

  instructionText: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(14.5),
    color: Colors.textSecondary,
    lineHeight: ms(24),
    letterSpacing: -0.14,
    marginTop: vs(4),
  },

  startButton: {
    backgroundColor: Colors.white,
    borderRadius: rs(14),
    paddingVertical: vs(15),
    paddingHorizontal: rs(20),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  startButtonText: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(17),
    color: Colors.primary,
    letterSpacing: -0.17,
    flex: 1,
  },

  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(20),
    padding: rs(40),
    alignItems: 'center',
    gap: rs(12),
    marginBottom: vs(20),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: vs(10) },
    shadowOpacity: 0.03,
    shadowRadius: rs(10),
    elevation: 2,
  },
  emptyText: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(14),
    color: Colors.textTertiary,
    letterSpacing: -0.14,
  },
});
