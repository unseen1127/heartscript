import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Platform, KeyboardAvoidingView, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { router } from 'expo-router';
import { useApp } from '@/lib/AppContext';
import { rs, vs, ms, fs } from '@/lib/responsive';
import Colors from '@/constants/colors';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';

const SIM_LOGO = require('@/assets/images/sim_logo.png');

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { createProfile, s } = useApp();
  const [step, setStep] = useState(0);
  const [realName, setRealName] = useState('');
  const [group, setGroup] = useState('');

  const handleNext = async () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (step === 0) {
      setStep(1);
    } else {
      await createProfile(realName, realName, group.trim());
      router.replace('/(tabs)');
    }
  };

  const canProceed = step === 0 ? realName.trim().length >= 2 : true;

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: Platform.OS === 'web' ? 67 : insets.top }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <Animated.View entering={FadeInDown.delay(200).duration(600)} style={styles.header}>
          <Image source={SIM_LOGO} style={styles.logo} contentFit="contain" />
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(400).duration(600)} style={styles.formContainer}>
          <View style={styles.card}>
            {step === 0 ? (
              <>
                <Text style={[styles.label, { fontSize: s(18) }]}>이름을 알려주세요</Text>
                <View style={styles.inputWrapper}>
                  <Icon name="person-outline" size={20} color={Colors.textTertiary} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={realName}
                    onChangeText={setRealName}
                    placeholder="이름 입력"
                    placeholderTextColor={Colors.textTertiary}
                    autoFocus
                    onSubmitEditing={canProceed ? handleNext : undefined}
                  />
                </View>
              </>
            ) : (
              <>
                <Text style={[styles.label, { fontSize: s(18) }]}>어느 공동체에 속해 계시나요?</Text>
                <View style={styles.inputWrapper}>
                  <Icon name="groups" size={20} color={Colors.textTertiary} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={group}
                    onChangeText={setGroup}
                    placeholder="예) 1교구 / 믿음마을 / 중등부"
                    placeholderTextColor={Colors.textTertiary}
                    autoFocus
                    onSubmitEditing={handleNext}
                  />
                </View>
              </>
            )}
          </View>
        </Animated.View>
      </ScrollView>

      <View style={[styles.bottomArea, { paddingBottom: Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 20) }]}>
        <Pressable
          style={({ pressed }) => [
            styles.button,
            !canProceed && styles.buttonDisabled,
            pressed && canProceed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
          ]}
          onPress={handleNext}
          disabled={!canProceed}
        >
          <Text style={[styles.buttonText, { fontSize: s(17) }]}>{step === 0 ? '다음' : '시작하기'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    alignItems: 'center',
    paddingTop: vs(40),
    paddingBottom: vs(24),
  },
  logo: {
    width: rs(130),
    height: rs(130),
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: rs(20),
    paddingTop: vs(8),
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: rs(18),
    padding: rs(24),
  },
  label: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(19),
    color: Colors.textDark,
    marginBottom: vs(6),
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: rs(12),
    marginTop: vs(12),
    paddingHorizontal: rs(14),
  },
  inputIcon: {
    marginRight: rs(8),
  },
  input: {
    flex: 1,
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(16),
    color: Colors.textDark,
    paddingVertical: vs(14),
  },
  bottomArea: {
    paddingHorizontal: rs(20),
    paddingTop: vs(16),
  },
  button: {
    backgroundColor: Colors.primary,
    borderRadius: rs(14),
    paddingVertical: vs(16),
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    backgroundColor: Colors.borderLight,
  },
  buttonText: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(16),
    color: Colors.white,
  },
});
