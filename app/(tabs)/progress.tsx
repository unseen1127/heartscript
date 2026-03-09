import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, Platform, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { router } from 'expo-router';
import { useApp } from '@/lib/AppContext';
import Colors from '@/constants/colors';
import * as Haptics from 'expo-haptics';
import { isWeekAccessible, getWeekLabel, getDateRangeLabel, WeeklyVerse } from '@/lib/storage';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { getApiUrl } from '@/lib/query-client';
import { rs, vs, ms, fs } from '@/lib/responsive';

function WeekItem({ verse, weekProgress, accessible }: {
  verse: WeeklyVerse;
  weekProgress: any;
  accessible: boolean;
}) {
  const { s } = useApp();
  const hasSubVerses = !!(verse.subVerses && verse.subVerses.length > 1);

  if (hasSubVerses) {
    return (
      <>
        {verse.subVerses!.map((sv, idx) => {
          const offset = idx * 4;
          const verseDone = [1, 2, 3, 4].every(g => weekProgress?.gameResults?.some((r: any) => r.game === offset + g));
          const handlePress = () => {
            if (!accessible) return;
            if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push({ pathname: '/learn/[week]', params: { week: verse.week.toString(), verseIdx: idx.toString() } });
          };
          return (
            <Pressable
              key={idx}
              style={({ pressed }) => [
                styles.weekCard,
                { padding: rs(14) },
                !accessible && styles.weekCardLocked,
                pressed && accessible && { opacity: 0.9, transform: [{ scale: 0.98 }] },
              ]}
              onPress={handlePress}
              disabled={!accessible}
            >
              <View style={[styles.weekIcon, verseDone && styles.weekIconDone, !accessible && styles.weekIconLocked, accessible && !verseDone && styles.weekIconInProgress]}>
                {!accessible ? (
                  <Icon name="lock" size={rs(14)} color={Colors.textTertiary} />
                ) : verseDone ? (
                  <Icon name="check" size={rs(16)} color={Colors.white} />
                ) : (
                  <Icon name="arrow-forward" size={rs(16)} color={Colors.white} />
                )}
              </View>
              <View style={styles.weekContent}>
                <Text style={[styles.weekRef, { fontSize: s(14) }, !accessible && styles.textLocked]}>
                  {verse.weekInMonth}주차({idx + 1})  |  {sv.reference}
                </Text>
                <Text style={[styles.weekVerse, { fontSize: s(13) }, !accessible && styles.textLocked]}>{sv.text}</Text>
              </View>
            </Pressable>
          );
        })}
      </>
    );
  }

  const completed = weekProgress?.completed;

  const handlePress = () => {
    if (!accessible) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: '/learn/[week]', params: { week: verse.week.toString() } });
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.weekCard,
        { padding: rs(14) },
        !accessible && styles.weekCardLocked,
        pressed && accessible && { opacity: 0.9, transform: [{ scale: 0.98 }] },
      ]}
      onPress={handlePress}
      disabled={!accessible}
    >
      <View style={[styles.weekIcon, completed && styles.weekIconDone, !accessible && styles.weekIconLocked, accessible && !completed && styles.weekIconInProgress]}>
        {!accessible ? (
          <Icon name="lock" size={rs(14)} color={Colors.textTertiary} />
        ) : completed ? (
          <Icon name="check" size={rs(16)} color={Colors.white} />
        ) : (
          <Icon name="arrow-forward" size={rs(16)} color={Colors.white} />
        )}
      </View>
      <View style={styles.weekContent}>
        <Text style={[styles.weekRef, { fontSize: s(14) }, !accessible && styles.textLocked]}>
          {verse.weekInMonth}주차  |  {verse.reference}
        </Text>
        <Text style={[styles.weekVerse, { fontSize: s(13) }, !accessible && styles.textLocked]}>{verse.text}</Text>
      </View>
    </Pressable>
  );
}

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const { profile, verses, progress, getWeekProgress, s } = useApp();

  const [myRank, setMyRank] = useState<number | null>(null);

  const fetchMyRank = useCallback(async () => {
    try {
      let url: string;
      if (Platform.OS === 'web') {
        url = '/api/rankings';
      } else {
        try {
          const base = getApiUrl();
          url = new URL('/api/rankings', base).toString();
        } catch {
          url = '/api/rankings';
        }
      }
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!res.ok) return;
      const data = await res.json();
      const rankings = data.rankings || [];
      const idx = rankings.findIndex((r: any) => r.id === profile?.id);
      setMyRank(idx >= 0 ? idx + 1 : null);
    } catch (e: any) {
      console.warn('[Progress] rank fetch error:', e?.message);
    }
  }, [profile?.id]);

  useEffect(() => {
    fetchMyRank();
  }, [fetchMyRank]);

  const completedWeeks = Object.values(progress.weekProgress).filter(w => w.completed).length;
  const completedVerseCount = Object.values(progress.weekProgress).reduce((sum, wp) => {
    const weekVerse = verses.find(v => v.week === wp.week);
    const hasSubVerses = !!(weekVerse?.subVerses && weekVerse.subVerses.length > 1);
    if (hasSubVerses) {
      if (wp.completedVerses && wp.completedVerses.length > 0) {
        return sum + wp.completedVerses.length;
      }
      if (wp.completed) {
        return sum + weekVerse!.subVerses!.length;
      }
      return sum;
    }
    return sum + (wp.completed ? 1 : 0);
  }, 0);
  const totalVerseCount = verses.reduce((sum, v) => {
    return sum + (v.subVerses && v.subVerses.length > 1 ? v.subVerses.length : 1);
  }, 0);
  const progressPercent = totalVerseCount > 0 ? Math.min(100, (completedVerseCount / totalVerseCount) * 100) : 0;

  const monthGroups = verses.reduce<Record<number, WeeklyVerse[]>>((acc, v) => {
    if (!acc[v.month]) acc[v.month] = [];
    acc[v.month].push(v);
    return acc;
  }, {});

  const sortedMonths = Object.keys(monthGroups).map(Number).sort((a, b) => a - b);

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === 'web' ? 67 : insets.top }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Platform.OS === 'web' ? 84 + 34 : vs(100) }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <Text style={[styles.title, { fontSize: s(26) }]}>나의 암송</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <View style={styles.summaryItem}>
              <Image source={require('@/assets/images/icon_coin.png')} style={{ width: rs(24), height: rs(24) }} contentFit="contain" />
              <Text style={[styles.summaryValue, { fontSize: s(18) }]}>{progress.totalPoints.toLocaleString()}</Text>
              <Text style={[styles.summaryLabel, { fontSize: s(11) }]}>총 포인트</Text>
            </View>
            <View style={styles.summaryItem}>
              <Image source={require('@/assets/images/icon_trophy.png')} style={{ width: rs(24), height: rs(24) }} contentFit="contain" />
              <Text style={[styles.summaryValue, { fontSize: s(18) }]}>{myRank != null ? `${myRank}위` : '-'}</Text>
              <Text style={[styles.summaryLabel, { fontSize: s(11) }]}>내 랭킹</Text>
            </View>
            <View style={styles.summaryItem}>
              <Image source={require('@/assets/images/icon_cross.png')} style={{ width: rs(22), height: rs(22) }} contentFit="contain" />
              <Text style={[styles.summaryValue, { fontSize: s(18) }]}>{completedVerseCount}</Text>
              <Text style={[styles.summaryLabel, { fontSize: s(11) }]}>총 암송말씀</Text>
            </View>
          </View>
          <View style={styles.overallProgress}>
            <View style={styles.overallTrack}>
              <View style={[styles.overallFill, { width: `${progressPercent}%` as any }]} />
            </View>
            <View style={styles.overallLabelRow}>
              <Text style={[styles.overallLabel, { fontSize: s(11) }]}>{Math.round(progressPercent)}% 달성</Text>
              <Text style={[styles.overallLabel, { fontSize: s(11) }]}>{completedVerseCount} / {totalVerseCount}</Text>
            </View>
          </View>
        </Animated.View>

        {sortedMonths.map((month, idx) => (
          <Animated.View key={month} entering={FadeInDown.delay(200 + idx * 50).duration(400)}>
            <Text style={[styles.monthTitle, { fontSize: s(17) }]}>{month}월</Text>
            {monthGroups[month].map(verse => (
              <WeekItem
                key={verse.week}
                verse={verse}
                weekProgress={getWeekProgress(verse.week)}
                accessible={isWeekAccessible(verse.week)}
              />
            ))}
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: rs(20) },
  title: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(26),
    color: Colors.textDark,
    marginTop: vs(8),
    marginBottom: vs(20),
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(18),
    padding: rs(20),
    marginBottom: vs(24),
  },
  summaryTop: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: vs(18) },
  summaryItem: { alignItems: 'center', gap: vs(6) },
  summaryIcon: {
    width: rs(44),
    height: rs(44),
    borderRadius: rs(22),
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryValue: { fontFamily: 'Pretendard-Bold', fontSize: fs(18), color: Colors.textDark },
  summaryLabel: { fontFamily: 'Pretendard-Regular', fontSize: fs(11), color: Colors.textSecondary },
  overallProgress: { gap: vs(6) },
  overallTrack: {
    height: vs(8),
    borderRadius: rs(4),
    backgroundColor: Colors.borderLight,
    overflow: 'hidden',
  },
  overallFill: {
    height: vs(8),
    borderRadius: rs(4),
    backgroundColor: Colors.primary,
  },
  overallLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  overallLabel: { fontFamily: 'Pretendard-Regular', fontSize: fs(11), color: Colors.textSecondary },

  monthTitle: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(17),
    color: Colors.textDark,
    marginTop: vs(6),
    marginBottom: vs(10),
  },
  weekCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(14),
    padding: rs(14),
    marginBottom: vs(8),
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(12),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: rs(10) },
    shadowOpacity: 0.03,
    shadowRadius: rs(10),
    elevation: 2,
  },
  weekCardLocked: { opacity: 0.5 },
  weekIcon: {
    width: rs(32),
    height: rs(32),
    borderRadius: rs(16),
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekIconDone: { backgroundColor: Colors.primary },
  weekIconInProgress: { backgroundColor: Colors.secondary },
  weekIconLocked: { backgroundColor: Colors.borderLight },
  weekContent: { flex: 1 },
  weekRef: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(14),
    color: Colors.textDark,
    letterSpacing: -0.14,
  },
  weekVerse: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(13),
    color: Colors.textSecondary,
    marginTop: vs(3),
    letterSpacing: -0.13,
  },
  textLocked: { color: Colors.textTertiary },
});
