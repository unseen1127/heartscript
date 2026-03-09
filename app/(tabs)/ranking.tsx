import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, Platform, Image, ActivityIndicator, Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { useApp } from '@/lib/AppContext';
import Colors from '@/constants/colors';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { getApiUrl } from '@/lib/query-client';
import { useFocusEffect } from 'expo-router';
import { rs, vs, ms, fs } from '@/lib/responsive';

const MEDAL_1ST = require('@/assets/images/medal_1st.png');
const MEDAL_2ND = require('@/assets/images/medal_2nd.png');
const MEDAL_3RD = require('@/assets/images/medal_3rd.png');

interface RankingMember {
  id: string;
  nickname: string;
  realName: string;
  groupName: string;
  profileImage: string | null;
  totalPoints: number;
  completedWeeks: number;
  streak: number;
}

let rankingsCache: { data: RankingMember[]; timestamp: number } | null = null;
const CACHE_TTL = 30_000;

export default function RankingScreen() {
  const insets = useSafeAreaInsets();
  const { profile, s } = useApp();
  const [rankings, setRankings] = useState<RankingMember[]>(rankingsCache?.data || []);
  const [loading, setLoading] = useState(!rankingsCache);
  const [error, setError] = useState(false);

  const fetchRankings = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && rankingsCache && (now - rankingsCache.timestamp) < CACHE_TTL) {
      setRankings(rankingsCache.data);
      setLoading(false);
      return;
    }

    if (!rankingsCache) setLoading(true);
    setError(false);

    const attemptFetch = async (attempt: number): Promise<RankingMember[]> => {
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
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      try {
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data.error) throw new Error(data.error);
        return data.rankings || [];
      } catch (e: any) {
        clearTimeout(timeoutId);
        if (attempt < 2) {
          await new Promise(r => setTimeout(r, 1500));
          return attemptFetch(attempt + 1);
        }
        throw e;
      }
    };

    try {
      const result = await attemptFetch(0);
      rankingsCache = { data: result, timestamp: Date.now() };
      setRankings(result);
    } catch (e: any) {
      console.warn('[Rankings] fetch error:', e?.message);
      if (!rankingsCache) setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchRankings();
    }, [fetchRankings])
  );

  const myRank = rankings.findIndex(r => r.id === profile?.id) + 1;
  const isMyRankInTop50 = myRank > 0 && myRank <= 50;
  const displayRankings = rankings.slice(0, 50);

  const renderItem = ({ item, index }: { item: RankingMember; index: number }) => {
    const rank = index + 1;
    const isTop5 = rank <= 5;
    const isMe = item.id === profile?.id && isMyRankInTop50;

    return (
      <Animated.View entering={FadeInDown.delay(50 * Math.min(index, 10)).duration(300)}>
        <View style={[
          styles.rankItem,
          isTop5 && styles.rankItemHighlight,
          isMe && styles.rankItemMe,
        ]}>
          {rank <= 3 ? (
            <Image source={rank === 1 ? MEDAL_1ST : rank === 2 ? MEDAL_2ND : MEDAL_3RD} style={styles.medalImage} />
          ) : (
            <View style={[styles.rankBadge, isTop5 && styles.rankBadgeTop]}>
              <Text style={[styles.rankNumber, isTop5 && styles.rankNumberTop]}>{rank}</Text>
            </View>
          )}

          <View style={styles.profileImageContainer}>
            {item.profileImage ? (
              <Image source={{ uri: item.profileImage }} style={styles.profileImage} />
            ) : (
              <View style={styles.defaultAvatar}>
                <Icon name="person" size={rs(22)} color="#FAFAFA" />
              </View>
            )}
          </View>

          <View style={styles.memberInfo}>
            <Text style={[styles.memberName, { fontSize: s(15) }]} numberOfLines={1}>
              {item.realName || item.nickname}
            </Text>
            {item.groupName ? (
              <Text style={[styles.memberGroup, { fontSize: s(11) }]} numberOfLines={1}>
                {item.groupName}
              </Text>
            ) : null}
          </View>

          <Text style={[styles.memberScore, { fontSize: s(15) }, isTop5 && styles.memberScoreTop]}>
            {item.totalPoints.toLocaleString()} 포인트
          </Text>
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === 'web' ? 67 : insets.top }]}>
      <View style={styles.innerContent}>
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <Text style={[styles.title, { fontSize: s(26) }]}>랭킹</Text>
        </Animated.View>

        {myRank > 0 && (
          <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.myRankCard}>
            <Icon name="emoji-events" size={s(22)} color={Colors.primary} />
            <Text style={[styles.myRankText, { fontSize: s(14) }]}>
              현재 나의 암송 순위는 <Text style={styles.myRankHighlight}>{myRank}위</Text> 입니다
            </Text>
          </Animated.View>
        )}

        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : error ? (
          <View style={styles.centerContainer}>
            <Icon name="wifi-off" size={rs(48)} color={Colors.textTertiary} />
            <Text style={styles.errorText}>랭킹을 불러올 수 없습니다</Text>
            <Pressable style={styles.retryBtn} onPress={fetchRankings}>
              <Text style={styles.retryBtnText}>다시 시도</Text>
            </Pressable>
          </View>
        ) : rankings.length === 0 ? (
          <View style={styles.centerContainer}>
            <Icon name="leaderboard" size={rs(48)} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>아직 랭킹 데이터가 없습니다</Text>
          </View>
        ) : (
          <FlatList
            data={displayRankings}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            contentContainerStyle={[styles.listContent, { paddingBottom: Platform.OS === 'web' ? 84 + 34 : vs(100) }]}
            showsVerticalScrollIndicator={false}
            scrollEnabled={!!rankings.length}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  innerContent: {
    flex: 1,
    padding: rs(20),
  },
  title: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(26),
    color: Colors.textDark,
    marginTop: vs(8),
    marginBottom: vs(20),
  },
  myRankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(10),
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: rs(18),
    paddingVertical: vs(14),
    borderRadius: rs(14),
    marginBottom: vs(16),
  },
  myRankText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(14),
    color: Colors.text,
  },
  myRankHighlight: {
    fontFamily: 'Pretendard-Bold',
    color: Colors.primary,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: rs(12),
  },
  errorText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(15),
    color: Colors.textTertiary,
  },
  emptyText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(15),
    color: Colors.textTertiary,
  },
  retryBtn: {
    marginTop: vs(8),
    paddingHorizontal: rs(24),
    paddingVertical: vs(10),
    backgroundColor: Colors.primary,
    borderRadius: rs(12),
  },
  retryBtnText: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(14),
    color: Colors.white,
  },
  listContent: {
    gap: vs(8),
  },
  rankItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: rs(14),
    paddingHorizontal: rs(14),
    paddingVertical: vs(14),
    gap: rs(12),
  },
  rankItemHighlight: {
    backgroundColor: Colors.surface,
  },
  rankItemMe: {
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  rankBadge: {
    width: rs(32),
    height: rs(32),
    borderRadius: rs(16),
    backgroundColor: Colors.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankBadgeTop: {
    backgroundColor: Colors.primarySoft,
  },
  medalImage: {
    width: rs(32),
    height: rs(32),
  },
  rankNumber: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(14),
    color: Colors.primary,
  },
  rankNumberTop: {
    color: Colors.primary,
  },
  profileImageContainer: {
    width: rs(40),
    height: rs(40),
    borderRadius: rs(20),
    overflow: 'hidden',
  },
  profileImage: {
    width: rs(40),
    height: rs(40),
    borderRadius: rs(20),
  },
  defaultAvatar: {
    width: rs(40),
    height: rs(40),
    borderRadius: rs(20),
    backgroundColor: '#E0E0E0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  memberInfo: {
    flex: 1,
    gap: vs(2),
  },
  memberName: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(15),
    color: Colors.text,
  },
  memberGroup: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(11),
    color: Colors.textTertiary,
  },
  memberScore: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(15),
    color: Colors.textSecondary,
  },
  memberScoreTop: {
    color: Colors.primary,
  },
});
