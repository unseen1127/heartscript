import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  View, Text, Pressable, StyleSheet, Platform, TextInput,
  ScrollView, KeyboardAvoidingView, Modal, Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '@/lib/AppContext';
import { rs, vs, ms, fs } from '@/lib/responsive';
import Colors from '@/constants/colors';
import * as Haptics from 'expo-haptics';
import { shuffleArray, splitIntoWords, createBlanks, compareTexts, normalizeText } from '@/lib/game-utils';
import Animated, { FadeIn, FadeInDown, FadeInUp, ZoomIn, useSharedValue, useAnimatedStyle, withTiming, withDelay, Easing, runOnJS } from 'react-native-reanimated';

const GAME_TITLES = ['말씀 읽기', '묶음 단어 배열하기', '단어 배열하기', '빈칸 채우기', '직접 작성하기'];

function GameHeader({ game, onClose, totalGames, verseLabel }: {
  game: number;
  onClose: () => void;
  totalGames: number;
  verseLabel?: string;
}) {
  const insets = useSafeAreaInsets();
  const progress = game / totalGames;
  return (
    <View style={[styles.gameHeader, { paddingTop: Platform.OS === 'web' ? 67 + 8 : insets.top + 8 }]}>
      <Pressable onPress={onClose} hitSlop={12} style={styles.headerBackBtn}>
        <Icon name="arrow-back-ios" size={22} color={Colors.text} />
      </Pressable>
      <View style={styles.headerCenter}>
        {verseLabel ? (
          <Text style={styles.headerVerseLabel}>{verseLabel}</Text>
        ) : null}
        <View style={styles.headerProgressRow}>
          <Icon name="emoji-events" size={20} color={Colors.gold} />
          <Text style={styles.headerStepText}>{game}/{totalGames}</Text>
          <View style={styles.headerTrack}>
            <Animated.View entering={FadeIn.duration(400)} style={[styles.headerFill, { width: `${progress * 100}%` as any }]} />
          </View>
        </View>
      </View>
      <View style={{ width: 22 }} />
    </View>
  );
}

function ScrollFadeOverlay() {
  return (
    <View style={styles.fadeOverlayWrap} pointerEvents="none">
      <LinearGradient
        colors={['rgba(245,245,250,0)', 'rgba(245,245,250,0.85)', 'rgba(245,245,250,1)']}
        style={styles.fadeOverlay}
      />
    </View>
  );
}

function GameBottomBar({ currentGame, canGoNext, onPrev, onNext }: {
  currentGame: number;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { s } = useApp();
  const insets = useSafeAreaInsets();
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom || 12;
  return (
    <View style={[styles.floatingNavContainer, { paddingBottom: bottomPad }]}>
      <View style={styles.floatingNavRow}>
        <Pressable
          style={({ pressed }) => [
            styles.floatingNavBtn,
            styles.floatingNavBtnPrev,
            { paddingVertical: s(12), paddingHorizontal: s(24) },
            currentGame <= 0 && styles.floatingNavBtnDisabled,
            pressed && currentGame > 0 && { opacity: 0.85, transform: [{ scale: 0.96 }] },
          ]}
          onPress={onPrev}
          disabled={currentGame <= 0}
        >
          <Icon name="chevron-left" size={s(22)} color={currentGame <= 0 ? Colors.textTertiary : Colors.text} />
          <Text style={[styles.floatingNavBtnText, { fontSize: s(15) }, currentGame <= 0 && styles.floatingNavBtnTextDisabled]}>이전</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.floatingNavBtn,
            styles.floatingNavBtnNext,
            { paddingVertical: s(12), paddingHorizontal: s(24) },
            !canGoNext && styles.floatingNavBtnDisabled,
            pressed && canGoNext && { opacity: 0.85, transform: [{ scale: 0.96 }] },
          ]}
          onPress={onNext}
          disabled={!canGoNext}
        >
          <Text style={[styles.floatingNavBtnText, styles.floatingNavBtnTextNext, { fontSize: s(15) }, !canGoNext && styles.floatingNavBtnTextDisabled]}>다음</Text>
          <Icon name="chevron-right" size={s(22)} color={!canGoNext ? 'rgba(255,255,255,0.5)' : Colors.white} />
        </Pressable>
      </View>
    </View>
  );
}

const EMOJI_ROCKET = require('@/assets/images/emoji_rocket.png');

function ReadingCompletionModal({ visible, onReadAgain, onNext }: {
  visible: boolean;
  onReadAgain: () => void;
  onNext: () => void;
}) {
  const { s } = useApp();
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <Animated.View entering={ZoomIn.duration(400)} style={[styles.completionCard, { padding: s(28) }]}>
          <Image source={EMOJI_ROCKET} style={{ width: s(48), height: s(48), marginBottom: 8 }} cachePolicy="memory-disk" />
          <Text style={[styles.completionTitle, { fontSize: s(22) }]}>준비되셨군요!</Text>
          <Text style={[styles.completionMessage, { fontSize: s(15) }]}>
            {'말씀이 입가에 맴도나요?\n조금 더 연습하고 싶다면 한 번 더 읽어보셔도 좋아요.'}
          </Text>
          <View style={styles.retryButtonsRow}>
            <Pressable
              style={({ pressed }) => [styles.retryOutlineBtn, pressed && { opacity: 0.85 }]}
              onPress={onReadAgain}
            >
              <Text style={[styles.retryOutlineBtnText, { fontSize: s(15) }]}>한번 더 읽기</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.completionBtn, { flex: 1 }, pressed && { opacity: 0.85 }]}
              onPress={onNext}
            >
              <Text style={[styles.completionBtnText, { fontSize: s(15) }]}>다음 단계</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function Game0Read({ words, reference, currentGame, canGoNext, onPrev, onNext, onReadingComplete }: {
  words: string[];
  reference: string;
  currentGame: number;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onReadingComplete: () => void;
}) {
  const { s } = useApp();
  const refWords = useMemo(() => reference.split(/\s+/).filter(w => w.length > 0), [reference]);
  const allWords = useMemo(() => [...words, ...refWords], [words, refWords]);
  const [touchedWords, setTouchedWords] = useState<Set<number>>(new Set());

  const handleTouchWord = (idx: number) => {
    if (touchedWords.has(idx)) return;
    const expectedIdx = touchedWords.size;
    if (idx !== expectedIdx) {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newTouched = new Set(touchedWords);
    newTouched.add(idx);
    setTouchedWords(newTouched);
    if (newTouched.size === allWords.length) {
      setTimeout(() => onReadingComplete(), 400);
    }
  };

  return (
    <View style={styles.gameBody}>
      <Text style={[styles.stageDescription, { fontSize: fs(16) }]}>
        {'오늘의 말씀을 손으로 짚어가며 소리 내어 읽어보세요.\n충분히 익숙해졌다면 다음 단계로 가볼까요?'}
      </Text>

      <View style={[styles.contentCard, { marginHorizontal: rs(16) }]}>
        <View style={styles.readingVerseArea}>
          {allWords.map((word, idx) => {
            const isTouched = touchedWords.has(idx);
            const isRef = idx >= words.length;
            return (
              <Pressable key={`read-${idx}`} onPress={() => handleTouchWord(idx)}>
                <View style={[
                  styles.readingWordWrap,
                  isTouched && styles.readingWordTouched,
                ]}>
                  <Text style={[styles.readingWord, { fontSize: fs(25.5) }, isRef && { color: Colors.primary }]}>{word}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.readingInstruction}>각 단어를 손가락으로 터치해주세요.</Text>
      </View>

      <View style={{ flex: 1 }} />

      <GameBottomBar
        currentGame={currentGame}
        canGoNext={canGoNext}
        onPrev={onPrev}
        onNext={onNext}
      />
    </View>
  );
}

function Game1Scramble({ words, weekNum, onComplete, currentGame, canGoNext, onPrev, onNext }: {
  words: string[];
  weekNum: number;
  onComplete: (mistakes: number, usedHint?: boolean) => void;
  currentGame: number;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { s, fontScaleLevel } = useApp();
  const compactSlot = fontScaleLevel !== 'xlarge';
  const [selected, setSelected] = useState<number[]>([]);
  const [remaining, setRemaining] = useState<number[]>(() =>
    shuffleArray(Array.from({ length: words.length }, (_, i) => i))
  );
  const [mistakes, setMistakes] = useState(0);
  const mistakesRef = React.useRef(0);
  const usedHintRef = React.useRef(false);
  const [hadMistake, setHadMistake] = useState(false);
  const [highlightFirst, setHighlightFirst] = useState(false);
  const [shakeWrong, setShakeWrong] = useState<number | null>(null);

  const handleSelect = (originalIdx: number) => {
    const expectedIdx = selected.length;
    if (words[originalIdx] === words[expectedIdx]) {
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const newSelected = [...selected, originalIdx];
      setSelected(newSelected);
      setRemaining(remaining.filter(i => i !== originalIdx));
      setHighlightFirst(false);
      if (newSelected.length === words.length) {
        setTimeout(() => onComplete(mistakesRef.current, usedHintRef.current), 300);
      }
    } else {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      mistakesRef.current += 1;
      setMistakes(mistakesRef.current);
      setHadMistake(true);
      setShakeWrong(originalIdx);
      setTimeout(() => setShakeWrong(null), 500);
    }
  };

  const handleRemove = (idx: number) => {
    const pos = selected.indexOf(idx);
    if (pos < 0) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const removed = selected.slice(pos);
    setSelected(selected.slice(0, pos));
    setRemaining(prev => [...prev, ...removed]);
  };

  const handleHint = () => {
    setHighlightFirst(true);
    usedHintRef.current = true;
    mistakesRef.current += 1;
    setMistakes(mistakesRef.current);
    setHadMistake(true);
  };

  return (
    <View style={styles.gameBody}>
      <Text style={[styles.stageDescription, { fontSize: fs(16) }]}>단어를 선택해 말씀 구절을 완성하세요</Text>

      <View style={[styles.contentCard, compactSlot && { padding: rs(20) * 0.9 }]}>
        <View style={[styles.slotRow, compactSlot && { gap: rs(8) * 0.9 }]}>
          {words.map((word, i) => {
            const selectedIdx = selected[i];
            const isFilled = selectedIdx !== undefined;
            return (
              <Pressable key={`slot-${i}`} onPress={() => isFilled && handleRemove(selectedIdx)} disabled={!isFilled}>
                <View style={[
                  styles.slotBox,
                  isFilled && styles.slotBoxFilled,
                  compactSlot && { paddingHorizontal: rs(16) * 0.9, paddingVertical: vs(10) * 0.9, minWidth: rs(44) * 0.9 },
                ]}>
                  {isFilled ? (
                    <Animated.Text entering={FadeIn.duration(200)} style={[styles.slotBoxText, compactSlot && { fontSize: fs(15) * 0.9 }]}>{words[selectedIdx]}</Animated.Text>
                  ) : (
                    <Text style={[styles.slotBoxPlaceholder, compactSlot && { fontSize: fs(13) * 0.9 }]}>{i + 1}</Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.chipsArea} showsVerticalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            {remaining.map((idx) => {
              const isHighlighted = highlightFirst && words[idx] === words[selected.length];
              const isShaking = shakeWrong === idx;
              return (
                <Pressable key={`o-${idx}`} onPress={() => handleSelect(idx)}>
                  <View style={[
                    styles.wordChip,
                    { paddingHorizontal: s(14), paddingVertical: s(8) },
                    isHighlighted && styles.wordChipHighlight,
                    isShaking && styles.wordChipError,
                  ]}>
                    <Text style={[
                      styles.wordChipText,
                      { fontSize: s(15) },
                      isHighlighted && styles.wordChipTextHighlight,
                      isShaking && styles.wordChipTextError,
                    ]}>
                      {words[idx]}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
        <ScrollFadeOverlay />
      </View>

      <View style={styles.hintRow}>
        <Pressable style={[styles.hintButton, { paddingVertical: s(10), paddingHorizontal: s(18) }]} onPress={handleHint}>
          <View style={[styles.hintCircle, { width: s(28), height: s(28), borderRadius: s(14) }]}>
            <Icon name="help" size={s(16)} color={Colors.white} />
          </View>
          <Text style={[styles.hintButtonText, { fontSize: s(13) }]}>힌트 보기</Text>
        </Pressable>
      </View>

      <GameBottomBar
        currentGame={currentGame}
        canGoNext={canGoNext}
        onPrev={onPrev}
        onNext={onNext}
      />
    </View>
  );
}

function createWordGroups(words: string[]): string[][] {
  const n = words.length;
  const baseSize = n >= 10 ? 3 : 2;
  const groups: string[][] = [];
  let i = 0;
  while (i < n) {
    const remaining = n - i;
    if (remaining <= baseSize) {
      groups.push(words.slice(i, i + remaining));
      break;
    }
    if (remaining === baseSize + 1) {
      if (baseSize === 2) {
        groups.push(words.slice(i, i + remaining));
      } else {
        groups.push(words.slice(i, i + 2));
        groups.push(words.slice(i + 2, i + remaining));
      }
      break;
    }
    groups.push(words.slice(i, i + baseSize));
    i += baseSize;
  }
  return groups;
}

function Game2GroupScramble({ words, weekNum, onComplete, currentGame, canGoNext, onPrev, onNext }: {
  words: string[];
  weekNum: number;
  onComplete: (mistakes: number, usedHint?: boolean) => void;
  currentGame: number;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { s, fontScaleLevel } = useApp();
  const compactSlot = fontScaleLevel !== 'xlarge';

  const groups = useMemo(() => createWordGroups(words), [words]);
  const groupTexts = useMemo(() => groups.map(g => g.join(' ')), [groups]);

  const [selected, setSelected] = useState<number[]>([]);
  const [remaining, setRemaining] = useState<number[]>(() =>
    shuffleArray(Array.from({ length: groups.length }, (_, i) => i))
  );
  const [mistakes, setMistakes] = useState(0);
  const mistakesRef = React.useRef(0);
  const usedHintRef = React.useRef(false);
  const [hadMistake, setHadMistake] = useState(false);
  const [highlightFirst, setHighlightFirst] = useState(false);
  const [shakeWrong, setShakeWrong] = useState<number | null>(null);

  const handleSelect = (originalIdx: number) => {
    const expectedIdx = selected.length;
    if (originalIdx === expectedIdx) {
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const newSelected = [...selected, originalIdx];
      setSelected(newSelected);
      setRemaining(remaining.filter(i => i !== originalIdx));
      setHighlightFirst(false);
      if (newSelected.length === groups.length) {
        setTimeout(() => onComplete(mistakesRef.current, usedHintRef.current), 300);
      }
    } else {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      mistakesRef.current += 1;
      setMistakes(mistakesRef.current);
      setHadMistake(true);
      setShakeWrong(originalIdx);
      setTimeout(() => setShakeWrong(null), 500);
    }
  };

  const handleRemove = (idx: number) => {
    const pos = selected.indexOf(idx);
    if (pos < 0) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const removed = selected.slice(pos);
    setSelected(selected.slice(0, pos));
    setRemaining(prev => [...prev, ...removed]);
  };

  const handleHint = () => {
    setHighlightFirst(true);
    usedHintRef.current = true;
    mistakesRef.current += 1;
    setMistakes(mistakesRef.current);
    setHadMistake(true);
  };

  return (
    <View style={styles.gameBody}>
      <Text style={[styles.stageDescription, { fontSize: fs(16) }]}>묶음 단어를 순서대로 선택해 말씀을 완성하세요</Text>

      <View style={[styles.contentCard, compactSlot && { padding: rs(20) * 0.9 }]}>
        <View style={[styles.slotRow, compactSlot && { gap: rs(8) * 0.9 }]}>
          {groups.map((group, i) => {
            const selectedIdx = selected[i];
            const isFilled = selectedIdx !== undefined;
            return (
              <Pressable key={`gslot-${i}`} onPress={() => isFilled && handleRemove(selectedIdx)} disabled={!isFilled}>
                <View style={[
                  styles.slotBox,
                  isFilled && styles.slotBoxFilled,
                  compactSlot && { paddingHorizontal: rs(12) * 0.9, paddingVertical: vs(10) * 0.9, minWidth: rs(44) * 0.9 },
                ]}>
                  {isFilled ? (
                    <Animated.Text entering={FadeIn.duration(200)} style={[styles.slotBoxText, compactSlot && { fontSize: fs(15) * 0.9 }]}>{groupTexts[selectedIdx]}</Animated.Text>
                  ) : (
                    <Text style={[styles.slotBoxPlaceholder, compactSlot && { fontSize: fs(13) * 0.9 }]}>{i + 1}</Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.chipsArea} showsVerticalScrollIndicator={false}>
          <View style={styles.chipsRow}>
            {remaining.map((idx) => {
              const isHighlighted = highlightFirst && idx === selected.length;
              const isShaking = shakeWrong === idx;
              return (
                <Pressable key={`go-${idx}`} onPress={() => handleSelect(idx)}>
                  <View style={[
                    styles.wordChip,
                    { paddingHorizontal: s(14), paddingVertical: s(8) },
                    isHighlighted && styles.wordChipHighlight,
                    isShaking && styles.wordChipError,
                  ]}>
                    <Text style={[
                      styles.wordChipText,
                      { fontSize: s(15) },
                      isHighlighted && styles.wordChipTextHighlight,
                      isShaking && styles.wordChipTextError,
                    ]}>
                      {groupTexts[idx]}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
        <ScrollFadeOverlay />
      </View>

      <View style={styles.hintRow}>
        <Pressable style={[styles.hintButton, { paddingVertical: s(10), paddingHorizontal: s(18) }]} onPress={handleHint}>
          <View style={[styles.hintCircle, { width: s(28), height: s(28), borderRadius: s(14) }]}>
            <Icon name="help" size={s(16)} color={Colors.white} />
          </View>
          <Text style={[styles.hintButtonText, { fontSize: s(13) }]}>힌트 보기</Text>
        </Pressable>
      </View>

      <GameBottomBar
        currentGame={currentGame}
        canGoNext={canGoNext}
        onPrev={onPrev}
        onNext={onNext}
      />
    </View>
  );
}

function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const showSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setVisible(true));
    const hideSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setVisible(false));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);
  return visible;
}

function Game3FillBlanks({ words, weekNum, onComplete, currentGame, canGoNext, onPrev, onNext }: {
  words: string[];
  weekNum: number;
  onComplete: (mistakes: number, usedHint?: boolean) => void;
  currentGame: number;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { s } = useApp();
  const keyboardVisible = useKeyboardVisible();
  const [roundKey, setRoundKey] = useState(0);
  const [prevBlankIndices, setPrevBlankIndices] = useState<Set<number>>(new Set());
  const { display, blanks } = useMemo(() => createBlanks(words, 0.35, prevBlankIndices), [words, roundKey, prevBlankIndices]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [mistakes, setMistakes] = useState(0);
  const mistakesRef = React.useRef(0);
  const usedHintRef = React.useRef(false);
  const [hadMistake, setHadMistake] = useState(false);
  const [hints, setHints] = useState<Record<number, string>>({});
  const [errorIdx, setErrorIdx] = useState<number | null>(null);
  const inputRefs = React.useRef<Record<number, TextInput | null>>({});
  const blankYRefs = React.useRef<Record<number, number>>({});
  const scrollRef = React.useRef<ScrollView>(null);

  const blankIndices = useMemo(() => Array.from(blanks.keys()).sort((a, b) => a - b), [blanks]);

  const handleCheck = (idx: number, directAnswer?: string) => {
    const correct = blanks.get(idx);
    const answer = (directAnswer ?? (answers[idx] || '')).trim();
    if (answer === correct) {
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const newChecked = { ...checked, [idx]: true };
      setChecked(newChecked);
      setErrorIdx(null);

      const allChecked = blankIndices.every(i => i === idx || newChecked[i]);
      if (allChecked) {
        setTimeout(() => onComplete(mistakesRef.current, usedHintRef.current), 300);
      } else {
        const nextBlank = blankIndices.find(i => i !== idx && !newChecked[i]);
        if (nextBlank !== undefined) {
          setTimeout(() => {
            inputRefs.current[nextBlank]?.focus();
            const y = blankYRefs.current[nextBlank];
            if (y !== undefined && scrollRef.current) {
              scrollRef.current.scrollTo({ y: Math.max(0, y - 40), animated: true });
            }
          }, 150);
        }
      }
    } else {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      mistakesRef.current += 1;
      setMistakes(mistakesRef.current);
      setHadMistake(true);
      setErrorIdx(idx);
      setTimeout(() => setErrorIdx(null), 1000);
    }
  };

  const handleHint = () => {
    const nextBlank = blankIndices.find(i => !checked[i] && !hints[i]);
    if (nextBlank !== undefined) {
      const word = blanks.get(nextBlank) || '';
      setHints(prev => ({ ...prev, [nextBlank]: word[0] || '' }));
      usedHintRef.current = true;
      mistakesRef.current += 1;
      setMistakes(mistakesRef.current);
      setHadMistake(true);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.gameBody}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <Text style={[styles.stageDescription, { fontSize: fs(16) }]}>빈칸에 알맞은 단어를 입력하세요</Text>

      <View style={{ flex: 1 }}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.fillScrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.contentCard}>

            <View style={styles.fillVerseArea}>
              {display.map((word, idx) => {
                const isBlank = blanks.has(idx);
                if (!isBlank) {
                  return <Text key={`${roundKey}-${idx}`} style={[styles.fillWord, { fontSize: s(16), lineHeight: s(32) }]}>{word} </Text>;
                }
                const isCorrect = checked[idx];
                const isError = errorIdx === idx;
                const hint = hints[idx];
                const blankWord = blanks.get(idx) || '';
                const blankWidth = Math.max(s(40), blankWord.length * s(16) + s(16));
                return (
                  <View
                    key={`${roundKey}-${idx}`}
                    style={styles.blankInline}
                    onLayout={(e) => { blankYRefs.current[idx] = e.nativeEvent.layout.y; }}
                  >
                    {isCorrect ? (
                      <Animated.View entering={FadeIn.duration(300)}>
                        <Text style={[styles.blankCorrectText, { fontSize: s(16) }]}>{blankWord}</Text>
                      </Animated.View>
                    ) : (
                      <View style={[styles.blankRect, isError && styles.blankRectError, { width: blankWidth, height: s(36) }]}>
                        {(() => {
                          const currentAnswer = answers[idx] || '';
                          const isWrong = currentAnswer.length > 0 && !blankWord.startsWith(currentAnswer.trim());
                          return (
                            <TextInput
                              ref={el => { inputRefs.current[idx] = el; }}
                              style={[styles.blankInput, { fontSize: s(15) }, isWrong && { color: Colors.error }]}
                              value={currentAnswer}
                              onChangeText={text => {
                                setAnswers(prev => ({ ...prev, [idx]: text }));
                                const correct = blanks.get(idx);
                                if (correct && text.trim() === correct) {
                                  handleCheck(idx, text.trim());
                                }
                              }}
                              placeholder={hint ? hint : ''}
                              placeholderTextColor={hint ? Colors.secondary : Colors.textTertiary}
                              onSubmitEditing={() => handleCheck(idx)}
                              returnKeyType="done"
                              underlineColorAndroid="transparent"
                            />
                          );
                        })()}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>
        <ScrollFadeOverlay />
      </View>

      <View style={styles.hintRow}>
        <Pressable style={[styles.hintButton, { paddingVertical: s(10), paddingHorizontal: s(18) }]} onPress={handleHint}>
          <View style={[styles.hintCircle, { width: s(28), height: s(28), borderRadius: s(14) }]}>
            <Icon name="help" size={s(16)} color={Colors.white} />
          </View>
          <Text style={[styles.hintButtonText, { fontSize: s(13) }]}>힌트 보기</Text>
        </Pressable>
      </View>

      {!keyboardVisible && (
        <GameBottomBar
          currentGame={currentGame}
          canGoNext={canGoNext}
          onPrev={onPrev}
          onNext={onNext}
        />
      )}
    </KeyboardAvoidingView>
  );
}

function Game4Write({ originalText, weekNum, onComplete, currentGame, canGoNext, onPrev, onNext }: {
  originalText: string;
  weekNum: number;
  onComplete: (mistakes: number, usedHint?: boolean) => void;
  currentGame: number;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { s } = useApp();
  const [text, setText] = useState('');
  const keyboardVisible = useKeyboardVisible();
  const [showHint, setShowHint] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const mistakesRef = React.useRef(0);
  const usedHintRef = React.useRef(false);
  const hintTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const normalizedOriginal = normalizeText(originalText);

  const errorIndices = useMemo(() => {
    const errors = new Set<number>();
    const inputChars = text.split('');
    const originalChars = normalizedOriginal.split('');
    for (let i = 0; i < inputChars.length; i++) {
      if (i >= originalChars.length || inputChars[i] !== originalChars[i]) {
        errors.add(i);
      }
    }
    return errors;
  }, [text, normalizedOriginal]);

  const isComplete = text.length > 0 && text === normalizedOriginal;

  const handleTextChange = (newText: string) => {
    const prevLen = text.length;
    setText(newText);
    if (newText.length > prevLen) {
      const lastCharIdx = newText.length - 1;
      const origChar = normalizedOriginal[lastCharIdx];
      if (lastCharIdx >= normalizedOriginal.length || newText[lastCharIdx] !== origChar) {
        mistakesRef.current += 1;
        setMistakes(mistakesRef.current);
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    }
    if (newText === normalizedOriginal) {
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setTimeout(() => onComplete(0, usedHintRef.current), 500);
    }
  };

  const handleHint = () => {
    if (showHint) return;
    setShowHint(true);
    usedHintRef.current = true;
    mistakesRef.current += 1;
    setMistakes(mistakesRef.current);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    hintTimerRef.current = setTimeout(() => setShowHint(false), 2000);
  };

  const renderHighlightedText = () => {
    if (!text) return null;
    const chars = text.split('');
    return (
      <Text style={styles.writeOverlayText}>
        {chars.map((char, i) => (
          <Text
            key={i}
            style={{
              color: errorIndices.has(i) ? Colors.error : Colors.text,
              fontFamily: 'Pretendard-Regular',
              fontSize: s(16),
              lineHeight: s(26),
            }}
          >
            {char}
          </Text>
        ))}
      </Text>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.gameBody}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <Text style={[styles.stageDescription, { fontSize: fs(16) }]}>말씀을 처음부터 끝까지 직접 작성해 보세요</Text>

      <View style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.fillScrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.contentCard}>
            <View style={styles.writeContainer}>
              <TextInput
                style={[styles.writeInput, { color: 'transparent', fontSize: s(16), lineHeight: s(26) }]}
                multiline
                value={text}
                onChangeText={handleTextChange}
                placeholder={showHint ? '' : '여기에 말씀을 직접 써보세요.'}
                placeholderTextColor={Colors.textTertiary}
                textAlignVertical="top"
                underlineColorAndroid="transparent"
              />
              {!showHint && (
                <View style={styles.writeHighlightLayer} pointerEvents="none">
                  {renderHighlightedText()}
                </View>
              )}
              {showHint && (
                <View style={styles.writeHintOverlayContainer} pointerEvents="none">
                  <Text style={[styles.writeHintOverlay, { fontSize: s(16), lineHeight: s(26) }]}>{normalizedOriginal}</Text>
                </View>
              )}
            </View>
            {isComplete && (
              <Animated.View entering={FadeInDown.duration(300)} style={[styles.resultBadge, { backgroundColor: '#E8F5E9' }]}>
                <Icon name="check-circle" size={s(18)} color={Colors.secondary} />
                <Text style={[styles.resultBadgeText, { color: Colors.secondary, fontSize: s(14) }]}>
                  완벽합니다!
                </Text>
              </Animated.View>
            )}
          </View>
        </ScrollView>
        <ScrollFadeOverlay />
      </View>

      <View style={styles.hintRow}>
        <Pressable style={[styles.hintButton, { paddingVertical: s(10), paddingHorizontal: s(18) }]} onPress={handleHint}>
          <View style={[styles.hintCircle, { width: s(28), height: s(28), borderRadius: s(14) }]}>
            <Icon name="help" size={s(16)} color={Colors.white} />
          </View>
          <Text style={[styles.hintButtonText, { fontSize: s(13) }]}>힌트 보기</Text>
        </Pressable>
      </View>

      {!keyboardVisible && (
        <GameBottomBar
          currentGame={currentGame}
          canGoNext={canGoNext}
          onPrev={onPrev}
          onNext={onNext}
        />
      )}
    </KeyboardAvoidingView>
  );
}




const CONFETTI_COLORS = ['#5947E8', '#02CE83', '#FFD700', '#FF6B8A', '#C8E2F8', '#EFEBFF', '#A78BFA', '#34D399'];
const CONFETTI_COUNT = 50;

function ConfettiPiece({ index, active }: { index: number; active: boolean }) {
  const angle = useMemo(() => (index / CONFETTI_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.8, [index]);
  const radius = useMemo(() => 120 + Math.random() * 200, []);
  const duration = useMemo(() => 2000 + Math.random() * 1000, []);
  const delay = useMemo(() => Math.random() * 300, []);
  const size = useMemo(() => 5 + Math.random() * 7, []);
  const color = useMemo(() => CONFETTI_COLORS[index % CONFETTI_COLORS.length], [index]);
  const isRound = useMemo(() => Math.random() > 0.6, []);
  const spinSpeed = useMemo(() => 360 + Math.random() * 360, []);
  const gravity = useMemo(() => 80 + Math.random() * 160, []);

  const progress = useSharedValue(0);
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    if (active) {
      opacity.value = withDelay(delay, withTiming(1, { duration: 80 }));
      progress.value = withDelay(delay, withTiming(1, {
        duration,
        easing: Easing.out(Easing.quad),
      }));
    } else {
      progress.value = 0;
      opacity.value = 0;
    }
  }, [active]);

  const animatedStyle = useAnimatedStyle(() => {
    const t = progress.value;
    const burstX = Math.cos(angle) * radius * t;
    const burstY = Math.sin(angle) * radius * t + gravity * t * t;
    const fade = t > 0.6 ? 1 - ((t - 0.6) / 0.4) : 1;
    return {
      position: 'absolute' as const,
      top: '40%' as any,
      left: '50%' as any,
      opacity: opacity.value * Math.max(0, fade),
      transform: [
        { translateX: burstX },
        { translateY: burstY },
        { rotate: `${t * spinSpeed}deg` },
        { scale: 1 - t * 0.3 },
      ],
    };
  });

  return (
    <Animated.View style={animatedStyle}>
      <View style={{
        width: isRound ? size : size * 2,
        height: size,
        borderRadius: isRound ? size / 2 : 2,
        backgroundColor: color,
      }} />
    </Animated.View>
  );
}

function ConfettiAnimation({ active }: { active: boolean }) {
  const pieces = useMemo(() => Array.from({ length: CONFETTI_COUNT }, (_, i) => i), []);

  if (!active) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map(i => (
        <ConfettiPiece key={i} index={i} active={active} />
      ))}
    </View>
  );
}

const EMOJI_THUMBSUP = require('@/assets/images/emoji_thumbsup.png');
const EMOJI_CLAP = require('@/assets/images/emoji_clap.png');
const EMOJI_PARTY = require('@/assets/images/emoji_party_popper.png');

function RetryModal({ visible, mistakes, usedHint, score, onRetry, onNext, pointsClaimed }: {
  visible: boolean;
  mistakes: number;
  usedHint: boolean;
  score: number;
  onRetry: () => void;
  onNext: () => void;
  pointsClaimed?: boolean;
}) {
  const { s } = useApp();
  const getMessage = () => {
    if (pointsClaimed) {
      return '이미 추가 포인트를 획득했어요.\n한 번 더 도전해볼까요?';
    }
    if (usedHint && mistakes === 0) {
      return '힌트를 보지 않고 도전하면\n추가 포인트를 받을 수 있어요.';
    }
    return `아쉽지만 ${mistakes}개의 실수가 있었어요.\n다시 도전하면 추가 포인트를 받을 수 있어요.`;
  };
  const encouragements = ['암송력', '믿음 레벨', '말씀 근육', '말씀 내공', '영적 체력', '은혜 부스터'];
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <Animated.View entering={ZoomIn.duration(400)} style={[styles.completionCard, { padding: s(28) }]}>
          <Image source={EMOJI_THUMBSUP} style={{ width: s(48), height: s(48), marginBottom: 8 }} autoplay={true} cachePolicy="memory-disk" />
          <Text style={[styles.completionTitle, { fontSize: s(22) }]}>잘했어요!</Text>
          <Text style={[styles.completionMessage, { fontSize: s(15) }]}>
            {getMessage()}
          </Text>
          <View style={styles.scoreChipsRow}>
            <View style={styles.scoreChip}>
              {pointsClaimed ? (
                <Text style={[styles.scoreChipText, { fontSize: s(13) }]}>+{encouragements[Math.floor(Math.random() * encouragements.length)]} UP!</Text>
              ) : (
                <>
                  <View style={styles.coinIcon}>
                    <Text style={styles.coinText}>P</Text>
                  </View>
                  <Text style={[styles.scoreChipText, { fontSize: s(13) }]}>+{score}포인트</Text>
                </>
              )}
            </View>
          </View>
          <View style={styles.retryButtonsRow}>
            <Pressable
              style={({ pressed }) => [styles.retryOutlineBtn, pressed && { opacity: 0.85 }]}
              onPress={onRetry}
            >
              <Text style={[styles.retryOutlineBtnText, { fontSize: s(15) }]}>재도전</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.completionBtn, { flex: 1 }, pressed && { opacity: 0.85 }]}
              onPress={onNext}
            >
              <Text style={[styles.completionBtnText, { fontSize: s(15) }]}>다음 단계</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function CompletionModal({ visible, score, encouragement, isLastGame, isLastGameOfVerse, nextVerseRef, perfectBonus, gameStage, onClose }: {
  visible: boolean;
  score: number;
  encouragement: string;
  isLastGame: boolean;
  isLastGameOfVerse?: boolean;
  nextVerseRef?: string;
  perfectBonus?: boolean;
  gameStage: number;
  onClose: () => void;
}) {
  const { s } = useApp();
  const getTitle = () => {
    if (perfectBonus) return '완벽합니다!';
    if (isLastGame) return '축하합니다!';
    if (isLastGameOfVerse && nextVerseRef) return '잘 하셨어요!';
    return '잘 하셨어요!';
  };
  const getMessage = () => {
    if (perfectBonus) return '모든 단계를 실수 없이 통과했어요!\n퍼펙트 보너스 50점 추가!';
    if (isLastGame) return '이번주 심비에 새기는 말씀을\n성공적으로 암송하셨어요!';
    if (isLastGameOfVerse && nextVerseRef) return `첫 번째 구절을 완료했어요!\n다음 구절로 넘어갑니다.\n${nextVerseRef}`;
    return encouragement;
  };
  const getButtonText = () => {
    if (isLastGame || perfectBonus) return '메인으로 돌아가기';
    if (isLastGameOfVerse && nextVerseRef) return '다음 구절 시작';
    return '다음 단계';
  };
  const emojiSource = gameStage === 4 ? EMOJI_PARTY : EMOJI_CLAP;
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <ConfettiAnimation active={visible} />
        <Animated.View entering={ZoomIn.duration(400)} style={[styles.completionCard, { padding: s(28) }]}>
          <Image source={emojiSource} style={{ width: s(48), height: s(48), marginBottom: 8 }} autoplay={true} cachePolicy="memory-disk" />
          <Text style={[styles.completionTitle, { fontSize: s(22) }]}>
            {getTitle()}
          </Text>
          <Text style={[styles.completionMessage, { fontSize: s(15) }]}>
            {getMessage()}
          </Text>
          <View style={styles.scoreChipsRow}>
            <View style={styles.scoreChip}>
              {score > 0 ? (
                <>
                  <View style={styles.coinIcon}>
                    <Text style={styles.coinText}>P</Text>
                  </View>
                  <Text style={[styles.scoreChipText, { fontSize: s(13) }]}>+{score}포인트</Text>
                </>
              ) : (
                <Text style={[styles.scoreChipText, { fontSize: s(13) }]}>+{['암송력', '믿음 레벨', '말씀 근육', '말씀 내공', '영적 체력', '은혜 부스터'][Math.floor(Math.random() * 6)]} UP!</Text>
              )}
            </View>
            {perfectBonus && (
              <View style={styles.bonusChip}>
                <View style={[styles.coinIcon, { width: s(16), height: s(16), borderRadius: s(8), backgroundColor: Colors.secondary }]}>
                  <Text style={[styles.coinText, { fontSize: s(9) }]}>P</Text>
                </View>
                <Text style={[styles.scoreChipText, { fontSize: s(12), color: Colors.secondary }]}>BONUS +50포인트</Text>
              </View>
            )}
          </View>
          <Pressable
            style={({ pressed }) => [styles.completionBtn, { paddingVertical: s(16), width: '100%' }, pressed && { opacity: 0.85 }]}
            onPress={onClose}
          >
            <Text style={[styles.completionBtnText, { fontSize: s(17) }]}>
              {getButtonText()}
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

export default function LearnScreen() {
  const { week, verseIdx: verseIdxParam } = useLocalSearchParams<{ week: string; verseIdx?: string }>();
  const weekNum = parseInt(week || '1', 10);
  const fixedVerseIdx = verseIdxParam !== undefined ? parseInt(verseIdxParam, 10) : undefined;
  const { verses, completeGame, getWeekProgress } = useApp();
  const verse = verses.find(v => v.week === weekNum);
  const weekProg = getWeekProgress(weekNum);

  const hasSubVerses = !!(verse?.subVerses && verse.subVerses.length > 1);
  const verseCount = hasSubVerses ? verse!.subVerses!.length : 1;
  const isSingleVerseMode = fixedVerseIdx !== undefined && hasSubVerses;
  const GAMES_PER_VERSE = 4;
  const totalGamesForWeek = isSingleVerseMode ? GAMES_PER_VERSE + 1 : verseCount * (GAMES_PER_VERSE + 1);

  const [currentVerseIdx, setCurrentVerseIdx] = useState(() => {
    if (isSingleVerseMode) return fixedVerseIdx;
    if (!weekProg || !hasSubVerses) return 0;
    const completedGames = weekProg.gameResults?.map(r => r.game) || [];
    const verse1Done = [1, 2, 3, 4].every(g => completedGames.includes(g));
    const verse2Done = [5, 6, 7, 8].every(g => completedGames.includes(g));
    if (verse1Done && !verse2Done) return 1;
    return 0;
  });

  const [currentGame, setCurrentGame] = useState(() => {
    if (!weekProg) return 0;
    const completedGames = weekProg.gameResults?.map(r => r.game) || [];
    if (isSingleVerseMode) {
      const offset = fixedVerseIdx * GAMES_PER_VERSE;
      for (let g = 1; g <= GAMES_PER_VERSE; g++) {
        if (!completedGames.includes(offset + g)) {
          return g === 1 ? 0 : g;
        }
      }
      return 1;
    }
    if (hasSubVerses) {
      const verse1Done = [1, 2, 3, 4].every(g => completedGames.includes(g));
      if (verse1Done) {
        for (let g = GAMES_PER_VERSE + 1; g <= GAMES_PER_VERSE * 2; g++) {
          if (!completedGames.includes(g)) {
            const local = g - GAMES_PER_VERSE;
            return local === 1 ? 0 : local;
          }
        }
        return 1;
      }
      for (let g = 1; g <= GAMES_PER_VERSE; g++) {
        if (!completedGames.includes(g)) {
          return g === 1 ? 0 : g;
        }
      }
      return 1;
    }
    for (let g = 1; g <= GAMES_PER_VERSE; g++) {
      if (!completedGames.includes(g)) {
        return g === 1 ? 0 : g;
      }
    }
    return 1;
  });

  const activeVerseText = useMemo(() => {
    if (!verse) return '';
    if (hasSubVerses) return verse.subVerses![currentVerseIdx].text;
    return verse.text;
  }, [verse, hasSubVerses, currentVerseIdx]);

  const activeVerseRef = useMemo(() => {
    if (!verse) return '';
    if (hasSubVerses) return verse.subVerses![currentVerseIdx].reference;
    return verse.reference;
  }, [verse, hasSubVerses, currentVerseIdx]);

  const trackedGame = currentGame;
  const globalGameNum = hasSubVerses ? currentVerseIdx * GAMES_PER_VERSE + trackedGame : trackedGame;
  const displayStep = isSingleVerseMode
    ? currentGame + 1
    : (hasSubVerses ? currentVerseIdx * (GAMES_PER_VERSE + 1) + currentGame + 1 : currentGame + 1);

  const [showCompletion, setShowCompletion] = useState(false);
  const [completionData, setCompletionData] = useState<{ score: number; encouragement: string; perfectBonus?: boolean }>({ score: 0, encouragement: '' });
  const [showRetry, setShowRetry] = useState(false);
  const [retryMistakes, setRetryMistakes] = useState(0);
  const [retryKey, setRetryKey] = useState(0);
  const [gameRetryCount, setGameRetryCount] = useState(0);
  const [showReadingModal, setShowReadingModal] = useState(false);

  const words = useMemo(() => splitIntoWords(activeVerseText), [activeVerseText]);

  const [retryUsedHint, setRetryUsedHint] = useState(false);
  const [retryScore, setRetryScore] = useState(0);
  const [hasRetried, setHasRetried] = useState(false);
  const [firstAttemptDeduction, setFirstAttemptDeduction] = useState(0);
  const [retryPointsClaimed, setRetryPointsClaimed] = useState(false);

  const isReviewMode = useMemo(() => {
    if (!weekProg) return false;
    const completedGames = weekProg.gameResults?.map(r => r.game) || [];
    if (isSingleVerseMode) {
      const offset = fixedVerseIdx * GAMES_PER_VERSE;
      return [1, 2, 3, 4].every(g => completedGames.includes(offset + g));
    }
    if (hasSubVerses) {
      const offset = currentVerseIdx * GAMES_PER_VERSE;
      return [1, 2, 3, 4].every(g => completedGames.includes(offset + g));
    }
    return [1, 2, 3, 4].every(g => completedGames.includes(g));
  }, [weekProg, isSingleVerseMode, hasSubVerses, currentVerseIdx, fixedVerseIdx]);

  const handleGameComplete = useCallback(async (mistakes: number, usedHint?: boolean) => {
    if (!verse) return;

    if (isReviewMode) {
      const result = await completeGame(weekNum, globalGameNum, 0);
      result.perfectBonus = false;
      setCompletionData(result);
      setShowCompletion(true);
      return;
    }

    if (!hasRetried && (mistakes > 0 || usedHint)) {
      const penaltyCount = mistakes + (usedHint ? 1 : 0);
      const deductedScore = Math.max(10, 100 - penaltyCount * 10);
      const deduction = 100 - deductedScore;
      setRetryMistakes(mistakes);
      setRetryUsedHint(!!usedHint);
      setRetryScore(deductedScore);
      setFirstAttemptDeduction(deduction);
      setShowCompletion(false);
      setShowRetry(true);
      return;
    }
    if (hasRetried && !retryPointsClaimed) {
      setRetryPointsClaimed(true);
      const retryPenalty = mistakes + (usedHint ? 1 : 0);
      const result = await completeGame(weekNum, globalGameNum, Math.max(1, retryPenalty));
      result.perfectBonus = false;
      result.score = firstAttemptDeduction;
      setShowRetry(false);
      setCompletionData(result);
      setShowCompletion(true);
      return;
    }
    if (hasRetried && retryPointsClaimed) {
      if (mistakes > 0 || usedHint) {
        setRetryMistakes(mistakes);
        setRetryUsedHint(!!usedHint);
        setRetryScore(0);
        setShowCompletion(false);
        setShowRetry(true);
        return;
      }
      const result = await completeGame(weekNum, globalGameNum, 1);
      result.perfectBonus = false;
      result.score = 0;
      setShowRetry(false);
      setCompletionData(result);
      setShowCompletion(true);
      return;
    }
    const result = await completeGame(weekNum, globalGameNum, 0);
    setShowRetry(false);
    setCompletionData(result);
    setShowCompletion(true);
  }, [weekNum, globalGameNum, verse, completeGame, hasRetried, retryPointsClaimed, firstAttemptDeduction, isReviewMode]);

  const handleRetry = useCallback(() => {
    setShowRetry(false);
    setGameRetryCount(c => c + 1);
    setHasRetried(true);
    setRetryKey(k => k + 1);
  }, []);

  const isLastGameOverall = trackedGame === GAMES_PER_VERSE;

  const handleRetryNext = useCallback(async () => {
    if (!verse) return;
    const penaltyCount = retryMistakes + (retryUsedHint ? 1 : 0);
    await completeGame(weekNum, globalGameNum, penaltyCount);
    setShowRetry(false);
    setGameRetryCount(0);
    setHasRetried(false);
    setFirstAttemptDeduction(0);
    setRetryPointsClaimed(false);
    if (isLastGameOverall) {
      router.back();
      return;
    }
    setTimeout(() => {
      if (trackedGame < GAMES_PER_VERSE) {
        setCurrentGame(trackedGame + 1);
      } else {
        router.back();
      }
    }, 50);
  }, [weekNum, globalGameNum, retryMistakes, retryUsedHint, verse, completeGame, isLastGameOverall, trackedGame]);

  const handleNextGame = useCallback(() => {
    setShowCompletion(false);
    setGameRetryCount(0);
    setHasRetried(false);
    setFirstAttemptDeduction(0);
    setRetryPointsClaimed(false);
    if (isLastGameOverall) {
      router.back();
      return;
    }
    setTimeout(() => {
      if (trackedGame < GAMES_PER_VERSE) {
        setCurrentGame(trackedGame + 1);
      } else {
        router.back();
      }
    }, 50);
  }, [trackedGame, isLastGameOverall]);

  const handleReadingComplete = useCallback(() => {
    setShowReadingModal(true);
  }, []);

  const handleReadAgain = useCallback(() => {
    setShowReadingModal(false);
    setRetryKey(k => k + 1);
  }, []);

  const handleReadingNext = useCallback(() => {
    setShowReadingModal(false);
    setCurrentGame(1);
  }, []);

  const completedGames = useMemo(() => {
    return weekProg?.gameResults?.map(r => r.game) || [];
  }, [weekProg]);

  const canGoNext = currentGame < GAMES_PER_VERSE && currentGame > 0 && completedGames.includes(globalGameNum);

  const handlePrevGame = useCallback(() => {
    setGameRetryCount(0);
    if (currentGame > 0) {
      setCurrentGame(currentGame - 1);
    } else if (!isSingleVerseMode && hasSubVerses && currentVerseIdx > 0) {
      setCurrentVerseIdx(currentVerseIdx - 1);
      setCurrentGame(GAMES_PER_VERSE);
      setRetryKey(k => k + 1);
    }
  }, [currentGame, currentVerseIdx, hasSubVerses, isSingleVerseMode]);

  const handleNavNext = useCallback(() => {
    if (canGoNext) {
      setGameRetryCount(0);
      setCurrentGame(currentGame + 1);
    }
  }, [currentGame, canGoNext]);

  const verseLabel = isSingleVerseMode
    ? activeVerseRef
    : hasSubVerses
      ? `구절 ${currentVerseIdx + 1}/${verseCount} · ${activeVerseRef}`
      : undefined;

  if (!verse) {
    return (
      <View style={styles.errorContainer}>
        <Icon name="error-outline" size={48} color={Colors.textTertiary} />
        <Text style={styles.errorText}>말씀을 찾을 수 없습니다</Text>
        <Pressable
          style={({ pressed }) => [styles.errorBtn, pressed && { opacity: 0.85 }]}
          onPress={() => router.back()}
        >
          <Text style={styles.errorBtnText}>돌아가기</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <GameHeader game={displayStep} onClose={() => router.back()} totalGames={totalGamesForWeek} verseLabel={verseLabel} />

      {currentGame === 0 && <Game0Read key={`read-${currentVerseIdx}-${retryKey}`} words={words} reference={activeVerseRef} currentGame={currentGame} canGoNext={false} onPrev={handlePrevGame} onNext={handleNavNext} onReadingComplete={handleReadingComplete} />}
      {currentGame === 1 && <Game2GroupScramble key={`grp-${currentVerseIdx}-${retryKey}`} words={words} weekNum={weekNum} onComplete={handleGameComplete} currentGame={currentGame} canGoNext={canGoNext} onPrev={handlePrevGame} onNext={handleNavNext} />}
      {currentGame === 2 && <Game1Scramble key={`${currentVerseIdx}-${retryKey}`} words={words} weekNum={weekNum} onComplete={handleGameComplete} currentGame={currentGame} canGoNext={canGoNext} onPrev={handlePrevGame} onNext={handleNavNext} />}
      {currentGame === 3 && <Game3FillBlanks key={`${currentVerseIdx}-${retryKey}`} words={words} weekNum={weekNum} onComplete={handleGameComplete} currentGame={currentGame} canGoNext={canGoNext} onPrev={handlePrevGame} onNext={handleNavNext} />}
      {currentGame === 4 && <Game4Write key={`${currentVerseIdx}-${retryKey}`} originalText={activeVerseText} weekNum={weekNum} onComplete={handleGameComplete} currentGame={currentGame} canGoNext={canGoNext} onPrev={handlePrevGame} onNext={handleNavNext} />}

      <ReadingCompletionModal
        visible={showReadingModal}
        onReadAgain={handleReadAgain}
        onNext={handleReadingNext}
      />

      <RetryModal
        visible={showRetry}
        mistakes={retryMistakes}
        usedHint={retryUsedHint}
        score={retryScore}
        onRetry={handleRetry}
        onNext={handleRetryNext}
        pointsClaimed={retryPointsClaimed}
      />

      <CompletionModal
        visible={showCompletion}
        score={completionData.score}
        encouragement={completionData.encouragement}
        isLastGame={isLastGameOverall}
        isLastGameOfVerse={false}
        perfectBonus={completionData.perfectBonus}
        gameStage={trackedGame}
        onClose={handleNextGame}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  errorContainer: { flex: 1, backgroundColor: Colors.background, justifyContent: 'center', alignItems: 'center', gap: rs(12) },
  errorText: { fontFamily: 'Pretendard-Medium', fontSize: fs(16), color: Colors.textTertiary },
  errorBtn: {
    marginTop: vs(8),
    paddingHorizontal: rs(28),
    paddingVertical: vs(12),
    backgroundColor: Colors.primary,
    borderRadius: rs(14),
  },
  errorBtnText: { fontFamily: 'Pretendard-Bold', fontSize: fs(15), color: Colors.white },

  gameHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rs(16),
    paddingBottom: vs(12),
    gap: rs(12),
    backgroundColor: Colors.background,
  },
  headerBackBtn: {
    width: rs(36),
    height: rs(36),
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'stretch',
    gap: vs(4),
  },
  headerProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(8),
  },
  headerVerseLabel: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(12),
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  headerStepText: { fontFamily: 'Pretendard-Bold', fontSize: fs(13), color: Colors.primary },
  headerTrack: {
    flex: 1,
    height: vs(10),
    borderRadius: rs(5),
    backgroundColor: '#EFEBFF',
    overflow: 'hidden',
  },
  headerFill: {
    height: vs(10),
    borderRadius: rs(5),
    backgroundColor: Colors.primary,
  },

  gameBody: { flex: 1 },

  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: rs(20),
    paddingTop: vs(12),
    paddingBottom: vs(8),
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(4),
    backgroundColor: Colors.primary,
    paddingHorizontal: rs(12),
    paddingVertical: vs(6),
    borderRadius: rs(20),
  },
  levelBadgeText: { fontFamily: 'Pretendard-Bold', fontSize: fs(12), color: Colors.white },
  stageDescription: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(16),
    color: Colors.text,
    textAlign: 'center',
    marginTop: vs(12),
    marginBottom: vs(14),
  },
  newBadge: {
    backgroundColor: Colors.badge,
    paddingHorizontal: rs(10),
    paddingVertical: vs(4),
    borderRadius: rs(12),
  },
  newBadgeText: { fontFamily: 'Pretendard-Bold', fontSize: fs(11), color: Colors.white },

  contentCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(20),
    marginHorizontal: rs(16),
    padding: rs(20),
    ...(Platform.OS === 'web' ? { boxShadow: '0 2px 12px rgba(0,0,0,0.06)' } : {}),
  },
  cardInstruction: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(14),
    color: Colors.textSecondary,
    marginBottom: vs(16),
    textAlign: 'center',
  },
  sentenceArea: {
    minHeight: vs(80),
    justifyContent: 'center',
    paddingVertical: vs(12),
  },
  sentenceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rs(6) },
  sentenceWord: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(17),
    color: Colors.primary,
    lineHeight: fs(28),
  },
  placeholderText: { fontFamily: 'Pretendard-Regular', fontSize: fs(15), color: Colors.textTertiary, textAlign: 'center' },
  underlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(8),
    marginTop: vs(10),
  },
  underlineTrack: {
    flex: 1,
    height: vs(4),
    borderRadius: rs(2),
    backgroundColor: '#EFEBFF',
    overflow: 'hidden',
  },
  underlineFill: {
    height: vs(4),
    borderRadius: rs(2),
    backgroundColor: Colors.primary,
  },
  underlineLabel: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(12),
    color: Colors.primary,
  },

  slotArea: {
    paddingHorizontal: rs(20),
    paddingVertical: vs(12),
  },
  slotRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rs(8),
    justifyContent: 'center',
  },
  slotBox: {
    paddingHorizontal: rs(16),
    paddingVertical: vs(10),
    borderRadius: rs(8),
    borderWidth: 1.5,
    borderStyle: 'dashed' as any,
    borderColor: 'rgba(89,71,232,0.25)',
    backgroundColor: 'transparent',
    minWidth: rs(44),
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  slotBoxFilled: {
    borderStyle: 'solid' as any,
    borderColor: Colors.primary,
    backgroundColor: '#EFEBFF',
  },
  slotBoxText: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(15),
    color: Colors.primary,
  },
  slotBoxPlaceholder: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(13),
    color: 'rgba(89,71,232,0.2)',
  },

  chipsArea: { padding: rs(16), paddingBottom: vs(48) },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rs(8), justifyContent: 'center' },
  wordChip: {
    backgroundColor: '#EFEBFF',
    paddingHorizontal: rs(16),
    paddingVertical: vs(10),
    borderRadius: rs(8),
    borderWidth: 1,
    borderColor: 'rgba(89,71,232,0.12)',
  },
  wordChipHighlight: {
    borderColor: Colors.warning,
    backgroundColor: Colors.warningLight,
  },
  wordChipError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorLight,
  },
  wordChipText: { fontFamily: 'Pretendard-Medium', fontSize: fs(15), color: Colors.primary },
  wordChipTextHighlight: { color: Colors.warning },
  wordChipTextError: { color: Colors.error },

  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rs(16),
    paddingTop: vs(12),
    backgroundColor: Colors.surface,
    gap: rs(12),
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  bottomBarCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rs(16),
    paddingTop: vs(12),
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  fadeOverlayWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: vs(40),
  },
  fadeOverlay: {
    flex: 1,
  },
  floatingNavContainer: {
    paddingHorizontal: rs(20),
    paddingTop: vs(8),
  },
  floatingNavRow: {
    flexDirection: 'row',
    gap: rs(12),
    marginTop: vs(10),
  },
  floatingNavBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs(4),
    minHeight: vs(44),
    borderRadius: rs(14),
  },
  floatingNavBtnPrev: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  floatingNavBtnNext: {
    backgroundColor: Colors.primary,
  },
  floatingNavBtnDisabled: {
    opacity: 0.4,
  },
  floatingNavBtnText: {
    fontFamily: 'Pretendard-SemiBold',
    fontSize: fs(15),
    color: Colors.text,
  },
  floatingNavBtnTextNext: {
    color: Colors.white,
  },
  floatingNavBtnTextDisabled: {
    color: Colors.textTertiary,
  },
  hintRow: {
    alignItems: 'center',
    paddingVertical: vs(10),
  },
  hintButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(8),
  },
  hintCircle: {
    width: rs(32),
    height: rs(32),
    borderRadius: rs(16),
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hintButtonText: { fontFamily: 'Pretendard-Medium', fontSize: fs(13), color: Colors.primary },
  confirmButton: {
    flex: 1,
    paddingVertical: vs(14),
    borderRadius: rs(12),
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmButtonDisabled: {
    backgroundColor: '#EFEBFF',
  },
  confirmButtonActive: {
    backgroundColor: Colors.primary,
  },
  confirmButtonText: { fontFamily: 'Pretendard-Bold', fontSize: fs(16), color: 'rgba(89,71,232,0.4)' },
  confirmButtonTextActive: { color: Colors.white },

  instructionBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(6),
    backgroundColor: '#EFEBFF',
    paddingHorizontal: rs(14),
    paddingVertical: vs(10),
    borderRadius: rs(12),
    marginBottom: vs(16),
  },
  instructionBubbleText: { fontFamily: 'Pretendard-Medium', fontSize: fs(13), color: Colors.primary, flex: 1 },

  fillScrollContent: { paddingBottom: vs(20) },
  fillVerseArea: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: rs(4),
  },
  fillWord: { fontFamily: 'Pretendard-Medium', fontSize: fs(16), color: Colors.text, lineHeight: fs(32) },
  blankInline: { marginVertical: vs(2) },
  blankCorrectText: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(16),
    color: Colors.primary,
    lineHeight: fs(32),
  },
  blankRect: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFEBFF',
    borderRadius: rs(8),
    borderWidth: 1,
    borderColor: 'rgba(89,71,232,0.15)',
    paddingHorizontal: rs(4),
  },
  blankRectError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorLight,
  },
  blankInput: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(14),
    color: Colors.text,
    paddingVertical: vs(6),
    paddingHorizontal: rs(6),
    flex: 1,
    minWidth: rs(50),
  },
  blankCheckBtn: {
  },

  writeContainer: {
    position: 'relative' as const,
  },
  writeInput: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(16),
    color: Colors.text,
    minHeight: vs(160),
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: rs(12),
    paddingHorizontal: rs(16),
    paddingTop: Platform.OS === 'android' ? rs(14) : rs(16),
    paddingBottom: rs(16),
    backgroundColor: Colors.surface,
    lineHeight: fs(26),
  },
  writeHintOverlayContainer: {
    position: 'absolute' as const,
    top: 1,
    left: 1,
    right: 1,
    bottom: 1,
    padding: rs(16),
    backgroundColor: Colors.surface,
    borderRadius: rs(12),
    zIndex: 5,
  },
  writeHintOverlay: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(16),
    lineHeight: fs(26),
    color: Colors.textTertiary,
  },
  writeHighlightLayer: {
    position: 'absolute' as const,
    top: 1,
    left: 1,
    right: 1,
    paddingHorizontal: rs(16),
    paddingTop: Platform.OS === 'android' ? rs(14) : rs(16),
    zIndex: 2,
  },
  writeOverlayText: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(16),
    lineHeight: fs(26),
  },
  writeBottomButtons: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: rs(20),
  },
  resultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(8),
    marginTop: vs(12),
    paddingHorizontal: rs(14),
    paddingVertical: vs(10),
    backgroundColor: Colors.errorLight,
    borderRadius: rs(10),
  },
  resultBadgeText: { fontFamily: 'Pretendard-Medium', fontSize: fs(13), color: Colors.error, flex: 1 },

  voiceCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: rs(24),
    gap: vs(16),
  },
  voiceCircleOuter: {
    width: rs(130),
    height: rs(130),
    borderRadius: rs(65),
    backgroundColor: '#EFEBFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  voiceCircle: {
    width: rs(100),
    height: rs(100),
    borderRadius: rs(50),
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? { boxShadow: '0 2px 12px rgba(0,0,0,0.08)' } : {}),
  },
  voiceInstructionText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(14),
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: vs(8),
  },
  voiceRef: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(15),
    color: Colors.primary,
    textAlign: 'center',
  },
  voiceQuestion: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(15),
    color: Colors.text,
    textAlign: 'center',
    marginTop: vs(12),
  },
  voiceButtons: {
    flexDirection: 'row',
    gap: rs(12),
    marginTop: vs(8),
  },
  voiceBtnNo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(6),
    paddingHorizontal: rs(20),
    paddingVertical: vs(12),
    borderRadius: rs(12),
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  voiceBtnNoText: { fontFamily: 'Pretendard-Medium', fontSize: fs(14), color: Colors.textSecondary },
  voiceBtnYes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(6),
    paddingHorizontal: rs(24),
    paddingVertical: vs(12),
    borderRadius: rs(12),
    backgroundColor: Colors.primary,
  },
  voiceBtnYesText: { fontFamily: 'Pretendard-Bold', fontSize: fs(14), color: Colors.white },

  voiceScrollContent: {
    paddingBottom: vs(20),
    flexGrow: 1,
  },
  analyzingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(10),
    marginTop: vs(12),
    paddingHorizontal: rs(16),
    paddingVertical: vs(10),
    backgroundColor: '#EFEBFF',
    borderRadius: rs(12),
  },
  analyzingText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(13),
    color: Colors.primary,
  },
  transcriptCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(16),
    padding: rs(16),
    marginTop: vs(12),
    width: '100%',
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  transcriptLabel: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(12),
    color: Colors.textTertiary,
    marginBottom: vs(6),
    textTransform: 'uppercase' as const,
  },
  transcriptText: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(15),
    color: Colors.text,
    lineHeight: fs(24),
  },
  analysisBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(8),
    marginTop: vs(12),
    paddingHorizontal: rs(14),
    paddingVertical: vs(10),
    borderRadius: rs(10),
    width: '100%',
  },
  analysisBadgeSuccess: {
    backgroundColor: '#E8F5E9',
  },
  analysisBadgeError: {
    backgroundColor: Colors.errorLight,
  },
  analysisBadgeText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(13),
    flex: 1,
  },
  errorListCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(12),
    padding: rs(14),
    marginTop: vs(8),
    width: '100%',
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  errorListTitle: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(12),
    color: Colors.error,
    marginBottom: vs(8),
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(8),
    paddingVertical: vs(4),
  },
  errorWord: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(14),
    color: Colors.error,
    textDecorationLine: 'line-through' as const,
  },
  expectedWord: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(14),
    color: Colors.secondary,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: rs(24),
  },
  completionCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(24),
    padding: rs(32),
    alignItems: 'center',
    width: '100%',
    maxWidth: rs(340),
    ...(Platform.OS === 'web' ? { boxShadow: '0 4px 24px rgba(0,0,0,0.12)' } : {}),
  },
  retryIconWrap: {
    width: rs(64),
    height: rs(64),
    borderRadius: rs(32),
    backgroundColor: '#EFEBFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: vs(16),
  },
  completionStars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: rs(4),
    marginBottom: vs(16),
  },
  completionTitle: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(22),
    color: Colors.textDark,
    marginBottom: vs(8),
    textAlign: 'center',
  },
  completionMessage: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(14),
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: vs(16),
    lineHeight: fs(22),
  },
  scoreChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs(8),
    marginBottom: vs(24),
  },
  scoreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(6),
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: rs(16),
    paddingVertical: vs(8),
    borderRadius: rs(20),
  },
  bonusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(6),
    backgroundColor: Colors.secondarySoft,
    paddingHorizontal: rs(16),
    paddingVertical: vs(8),
    borderRadius: rs(20),
  },
  retryButtonsRow: {
    flexDirection: 'row',
    gap: rs(10),
    width: '100%',
  },
  retryOutlineBtn: {
    flex: 1,
    borderWidth: 2,
    borderColor: Colors.primary,
    borderRadius: rs(14),
    paddingVertical: vs(16),
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  retryOutlineBtnText: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(16),
    color: Colors.primary,
    textAlign: 'center' as const,
  },
  scoreChipText: { fontFamily: 'Pretendard-Bold', fontSize: fs(16), color: Colors.primary },
  coinIcon: {
    width: rs(20),
    height: rs(20),
    borderRadius: rs(10),
    backgroundColor: Colors.primary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  coinText: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(11),
    color: Colors.white,
    marginTop: -1,
  },
  completionBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: vs(14),
    borderRadius: rs(14),
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  completionBtnText: { fontFamily: 'Pretendard-Bold', fontSize: fs(16), color: Colors.white, textAlign: 'center' as const },

  readingVerseArea: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rs(6),
    justifyContent: 'center',
    paddingVertical: vs(8),
  },
  readingWordWrap: {
    paddingHorizontal: rs(4),
    paddingVertical: vs(2),
    borderRadius: rs(6),
  },
  readingWordTouched: {
    backgroundColor: 'rgba(2, 206, 131, 0.30)',
  },
  readingWord: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(25.5),
    color: Colors.text,
    lineHeight: fs(40),
  },
  readingInstruction: {
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(13),
    color: Colors.textTertiary,
    textAlign: 'center',
    marginTop: vs(12),
  },
});
