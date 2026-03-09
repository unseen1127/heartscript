import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode, useCallback } from 'react';
import {
  UserProfile, WeeklyVerse, UserProgress, WeekProgress, GameResult,
  AlarmSettings, DEFAULT_ALARM_SETTINGS,
  FontScaleLevel, FONT_SCALE_VALUES,
  getProfile, saveProfile, getVerses, saveVerses, getProgress, saveProgress,
  deleteProfile, getCurrentWeek, calculateScore, getEncouragement,
  getAlarmSettings, saveAlarmSettings,
  getFontScale, saveFontScale,
} from './storage';
import * as Crypto from 'expo-crypto';
import { apiRequest } from './query-client';
import { scheduleAllNotifications } from './notifications';

async function syncMemberToServer(profile: UserProfile, progress: UserProgress) {
  const completedWeeks = Object.values(progress.weekProgress).filter(w => w.completed).length;
  return apiRequest('POST', '/api/members/sync', {
    id: profile.id,
    nickname: profile.nickname,
    realName: profile.realName,
    groupName: profile.group || '',
    profileImage: profile.profileImage || null,
    totalPoints: progress.totalPoints || 0,
    completedWeeks,
    streak: progress.streak || 0,
  }).catch(err => console.log('Sync error (non-fatal):', err.message));
}

interface AppContextValue {
  profile: UserProfile | null;
  verses: WeeklyVerse[];
  progress: UserProgress;
  alarmSettings: AlarmSettings;
  fontScaleLevel: FontScaleLevel;
  fontScale: number;
  currentWeek: number;
  isLoading: boolean;
  createProfile: (nickname: string, realName: string, group?: string) => Promise<void>;
  updateProfile: (updates: Partial<Pick<UserProfile, 'nickname' | 'realName' | 'profileImage'>>) => Promise<void>;
  updateNickname: (nickname: string) => Promise<void>;
  updateAlarmSettings: (settings: Partial<AlarmSettings>) => Promise<void>;
  setFontScaleLevel: (level: FontScaleLevel) => Promise<void>;
  removeAccount: () => Promise<void>;
  completeGame: (week: number, game: number, retryCount: number) => Promise<{ score: number; encouragement: string; perfectBonus?: boolean }>;
  getWeekProgress: (week: number) => WeekProgress | undefined;
  refreshData: () => Promise<void>;
  s: (size: number) => number;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [verses, setVerses] = useState<WeeklyVerse[]>([]);
  const [progress, setProgress] = useState<UserProgress>({
    weekProgress: {},
    totalPoints: 0,
    reviewPointsToday: 0,
    streak: 0,
    streakBonusClaimedMonths: [],
  });
  const [alarmSettings, setAlarmSettings] = useState<AlarmSettings>(DEFAULT_ALARM_SETTINGS);
  const [fontScaleLevel, setFontScaleLevelState] = useState<FontScaleLevel>('normal');
  const [isLoading, setIsLoading] = useState(true);
  const currentWeek = getCurrentWeek();
  const fontScale = FONT_SCALE_VALUES[fontScaleLevel];

  const loadData = useCallback(async () => {
    try {
      const [p, v, pr, as, fs] = await Promise.all([getProfile(), getVerses(), getProgress(), getAlarmSettings(), getFontScale()]);
      setProfile(p);
      setVerses(v);
      setProgress(pr);
      setAlarmSettings(as);
      setFontScaleLevelState(fs);
      if (p) syncMemberToServer(p, pr);
      scheduleAllNotifications(as).catch(() => {});
    } catch (e) {
      console.error('Failed to load data:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const createProfileFn = useCallback(async (nickname: string, realName: string, group: string = '') => {
    const newProfile: UserProfile = {
      id: Crypto.randomUUID(),
      nickname,
      realName,
      group,
      createdAt: new Date().toISOString(),
    };
    await saveProfile(newProfile);
    setProfile(newProfile);
    syncMemberToServer(newProfile, progress);
  }, [progress]);

  const updateProfile = useCallback(async (updates: Partial<Pick<UserProfile, 'nickname' | 'realName' | 'profileImage' | 'group'>>) => {
    if (!profile) return;
    const updated = { ...profile, ...updates };
    await saveProfile(updated);
    setProfile(updated);
    try {
      await syncMemberToServer(updated, progress);
    } catch {}
  }, [profile, progress]);

  const updateNickname = useCallback(async (nickname: string) => {
    if (!profile) return;
    const updated = { ...profile, nickname };
    await saveProfile(updated);
    setProfile(updated);
  }, [profile]);

  const updateAlarmSettings = useCallback(async (updates: Partial<AlarmSettings>) => {
    const updated = { ...alarmSettings, ...updates };
    await saveAlarmSettings(updated);
    setAlarmSettings(updated);
  }, [alarmSettings]);

  const setFontScaleLevelFn = useCallback(async (level: FontScaleLevel) => {
    await saveFontScale(level);
    setFontScaleLevelState(level);
  }, []);

  const s = useCallback((size: number) => {
    const { fs } = require('./responsive');
    return fs(size);
  }, []);

  const removeAccount = useCallback(async () => {
    await deleteProfile();
    setProfile(null);
    setProgress({ weekProgress: {}, totalPoints: 0, reviewPointsToday: 0, streak: 0, streakBonusClaimedMonths: [] });
    setAlarmSettings(DEFAULT_ALARM_SETTINGS);
  }, []);

  const completeGame = useCallback(async (week: number, game: number, retryCount: number) => {
    const encouragement = getEncouragement();
    const now = new Date().toISOString();
    const today = new Date().toDateString();

    const existing = progress.weekProgress[week] || {
      week, completed: false, totalScore: 0, gameResults: [],
    };

    const weekVerse = verses.find(v => v.week === week);
    const hasSubVerses = !!(weekVerse?.subVerses && weekVerse.subVerses.length > 1);
    const requiredGames = hasSubVerses ? weekVerse!.subVerses!.length * 4 : 4;

    const gameAlreadyDone = existing.gameResults.some(r => r.game === game);
    const isReview = gameAlreadyDone;
    const score = calculateScore(retryCount, isReview);

    if (isReview) {
      const reviewByWeek = progress.reviewPointsByWeek || {};
      const weekReview = reviewByWeek[week] || { points: 0, date: '' };
      const weekReviewToday = weekReview.date === today ? weekReview.points : 0;
      const maxReviewPerWeekPerDay = 200;
      const pointsToAdd = Math.min(50, maxReviewPerWeekPerDay - weekReviewToday);
      const actualPoints = Math.max(0, pointsToAdd);

      const updatedProgress = { ...progress };
      const updatedReviewByWeek = { ...reviewByWeek };
      updatedReviewByWeek[week] = {
        points: weekReviewToday + actualPoints,
        date: today,
      };
      updatedProgress.reviewPointsByWeek = updatedReviewByWeek;
      if (actualPoints > 0) {
        updatedProgress.totalPoints = (updatedProgress.totalPoints || 0) + actualPoints;
      }

      if (updatedProgress.lastStudyDate !== today) {
        const lastDate = updatedProgress.lastStudyDate ? new Date(updatedProgress.lastStudyDate) : null;
        const todayDate = new Date(today);
        if (lastDate) {
          const diffDays = Math.floor((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
          updatedProgress.streak = diffDays <= 7 ? updatedProgress.streak + 1 : 1;
        } else {
          updatedProgress.streak = 1;
        }
        updatedProgress.lastStudyDate = today;
      }

      await saveProgress(updatedProgress);
      setProgress(updatedProgress);
      if (profile) syncMemberToServer(profile, updatedProgress);
      return { score: actualPoints, encouragement };
    }

    const gameResult: GameResult = { game, score, mistakes: 0, retryCount, completedAt: now };

    const existingGameIdx = existing.gameResults.findIndex(r => r.game === game);
    if (existingGameIdx >= 0) {
      if (score > existing.gameResults[existingGameIdx].score) {
        existing.gameResults[existingGameIdx] = gameResult;
      }
    } else {
      existing.gameResults.push(gameResult);
    }

    existing.totalScore = existing.gameResults.reduce((sum, r) => sum + r.score, 0);
    existing.lastAttemptAt = now;

    const verseIdx = hasSubVerses ? Math.floor((game - 1) / 4) : 0;
    const verseOffset = verseIdx * 4;
    const verseGames = [1, 2, 3, 4].map(g => verseOffset + g);
    const verseAllDone = verseGames.every(g => existing.gameResults.some(r => r.game === g));

    if (!existing.completedVerses) existing.completedVerses = [];
    if (verseAllDone && !existing.completedVerses.includes(verseIdx)) {
      existing.completedVerses.push(verseIdx);
    }
    existing.completed = existing.gameResults.length >= requiredGames;
    const perfectBonusKey = `perfectBonus_v${verseIdx}` as keyof typeof existing;
    let gotPerfectBonus = false;
    if (verseAllDone) {
      const verseResults = existing.gameResults.filter(r => verseGames.includes(r.game));
      const allPerfect = verseResults.every(r => r.retryCount === 0);
      if (allPerfect && !(existing as any)[perfectBonusKey]) {
        existing.totalScore += 50;
        (existing as any)[perfectBonusKey] = true;
        gotPerfectBonus = true;
      }
    }

    const updatedProgress = { ...progress };
    updatedProgress.weekProgress[week] = existing;
    updatedProgress.totalPoints = Object.values(updatedProgress.weekProgress)
      .reduce((sum, wp) => sum + wp.totalScore, 0);

    if (updatedProgress.lastStudyDate !== today) {
      const lastDate = updatedProgress.lastStudyDate ? new Date(updatedProgress.lastStudyDate) : null;
      const todayDate = new Date(today);
      if (lastDate) {
        const diffDays = Math.floor((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
        updatedProgress.streak = diffDays <= 7 ? updatedProgress.streak + 1 : 1;
      } else {
        updatedProgress.streak = 1;
      }
      updatedProgress.lastStudyDate = today;
    }

    const currentMonth = new Date().getMonth();
    if (updatedProgress.streak >= 4 && !updatedProgress.streakBonusClaimedMonths.includes(currentMonth)) {
      updatedProgress.totalPoints += 1000;
      updatedProgress.streakBonusClaimedMonths.push(currentMonth);
    }

    await saveProgress(updatedProgress);
    setProgress(updatedProgress);
    if (profile) syncMemberToServer(profile, updatedProgress);

    return { score, encouragement, perfectBonus: gotPerfectBonus };
  }, [progress, verses]);

  const getWeekProgress = useCallback((week: number) => {
    return progress.weekProgress[week];
  }, [progress]);

  const value = useMemo(() => ({
    profile, verses, progress, alarmSettings, fontScaleLevel, fontScale, currentWeek, isLoading,
    createProfile: createProfileFn, updateProfile, updateNickname, updateAlarmSettings,
    setFontScaleLevel: setFontScaleLevelFn, removeAccount,
    completeGame, getWeekProgress, refreshData: loadData, s,
  }), [profile, verses, progress, alarmSettings, fontScaleLevel, fontScale, currentWeek, isLoading, createProfileFn, updateProfile, updateNickname, updateAlarmSettings, setFontScaleLevelFn, removeAccount, completeGame, getWeekProgress, loadData, s]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
