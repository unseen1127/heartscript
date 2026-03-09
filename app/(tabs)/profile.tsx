import React, { useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, Platform, TextInput, Alert, Switch, Modal, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, MaterialIconName } from '@/components/Icon';
import { router } from 'expo-router';
import { useApp } from '@/lib/AppContext';
import Colors from '@/constants/colors';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { scheduleAllNotifications } from '@/lib/notifications';
import { rs, vs, fs } from '@/lib/responsive';

function SettingRow({ icon, label, sublabel, value, onPress, rightElement, danger, active, s }: {
  icon: MaterialIconName;
  label: string;
  sublabel?: string;
  value?: string;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  danger?: boolean;
  active?: boolean;
  s: (size: number) => number;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.settingRow, pressed && onPress && { opacity: 0.8 }]}
      onPress={onPress}
      disabled={!onPress && !rightElement}
    >
      <View style={[styles.settingIconBg, danger && { backgroundColor: Colors.errorLight }, active && { backgroundColor: Colors.primary }]}>
        <Icon name={icon} size={rs(20)} color={danger ? Colors.error : active ? Colors.white : Colors.primary} />
      </View>
      <View style={[styles.settingContent, { flex: 1 }]}>
        <Text style={[styles.settingLabel, { fontSize: s(14) }]}>{label}</Text>
        {sublabel && <Text style={[styles.settingSublabel, { fontSize: s(12) }]}>{sublabel}</Text>}
        {value && <Text style={[styles.settingValue, { fontSize: s(12) }]}>{value}</Text>}
      </View>
      {rightElement || (onPress && <Icon name="chevron-right" size={rs(20)} color={Colors.textTertiary} />)}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, progress, alarmSettings, updateProfile, updateAlarmSettings, removeAccount, s } = useApp();
  const [editingField, setEditingField] = useState<'nickname' | 'realName' | 'group' | null>(null);
  const [editValue, setEditValue] = useState('');
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [tempHour, setTempHour] = useState(9);
  const [tempMinute, setTempMinute] = useState(0);

  if (!profile) return null;

  const handlePickImage = async () => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('권한 필요', '프로필 사진을 변경하려면 사진 접근 권한이 필요합니다.');
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const uri = asset.base64
        ? `data:image/jpeg;base64,${asset.base64}`
        : asset.uri;
      await updateProfile({ profileImage: uri });
    }
  };

  const handleStartEdit = (field: 'nickname' | 'realName' | 'group') => {
    if (field === 'nickname') setEditValue(profile.nickname);
    else if (field === 'realName') setEditValue(profile.realName);
    else setEditValue(profile.group || '');
    setEditingField(field);
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleSaveEdit = async () => {
    if (editingField === 'group') {
      await updateProfile({ group: editValue.trim() });
    } else if (editValue.trim() && editingField) {
      if (editingField === 'realName') {
        await updateProfile({ realName: editValue.trim(), nickname: editValue.trim() });
      } else {
        await updateProfile({ [editingField]: editValue.trim() });
      }
    }
    setEditingField(null);
  };

  const handleCancelEdit = () => {
    setEditingField(null);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      '계정 삭제',
      '모든 학습 데이터가 삭제됩니다. 정말 탈퇴하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '탈퇴하기',
          style: 'destructive',
          onPress: async () => {
            await removeAccount();
            router.replace('/onboarding');
          },
        },
      ]
    );
  };

  const handleToggleAlarm = async (key: 'newContentAlarm' | 'reminderAlarm' | 'saturdayAlarm', value: boolean) => {
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const updated = { ...alarmSettings, [key]: value };
    await updateAlarmSettings({ [key]: value });
    scheduleAllNotifications(updated).catch(() => {});
  };

  const handleOpenTimePicker = () => {
    const [h, m] = alarmSettings.alarmTime.split(':').map(Number);
    setTempHour(h);
    setTempMinute(m);
    setShowTimePicker(true);
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleSaveTime = async () => {
    const timeStr = `${String(tempHour).padStart(2, '0')}:${String(tempMinute).padStart(2, '0')}`;
    const updated = { ...alarmSettings, alarmTime: timeStr };
    await updateAlarmSettings({ alarmTime: timeStr });
    setShowTimePicker(false);
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    scheduleAllNotifications(updated).catch(() => {});
  };


  const joinDate = new Date(profile.createdAt);
  const joinDateStr = `${joinDate.getFullYear()}.${String(joinDate.getMonth() + 1).padStart(2, '0')}.${String(joinDate.getDate()).padStart(2, '0')}`;

  return (
    <View style={[styles.container, { paddingTop: Platform.OS === 'web' ? 67 : insets.top }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Platform.OS === 'web' ? 84 + 34 : vs(100) }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeInDown.delay(100).duration(400)}>
          <Text style={[styles.title, { fontSize: s(26) }]}>마이페이지</Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.profileCard}>
          <Pressable style={styles.avatarContainer} onPress={handlePickImage}>
            <View style={[styles.avatar, { width: rs(56), height: rs(56), borderRadius: rs(28) }]}>
              {profile.profileImage ? (
                <Image source={{ uri: profile.profileImage }} style={{ width: rs(56), height: rs(56), borderRadius: rs(28) }} />
              ) : (
                <Icon name="person" size={rs(32)} color={Colors.white} />
              )}
            </View>
            <View style={styles.cameraIcon}>
              <Icon name="camera-alt" size={rs(14)} color={Colors.white} />
            </View>
          </Pressable>
          <View style={styles.profileInfo}>
            <Text style={[styles.nickname, { fontSize: s(20) }]}>{profile.nickname}</Text>
            <Text style={[styles.realName, { fontSize: s(13) }]}>{profile.group || '소속 없음'}</Text>
            <Text style={[styles.joinDate, { fontSize: s(11) }]}>{joinDateStr} 가입</Text>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(250).duration(400)}>
          <Text style={[styles.sectionTitle, { fontSize: s(15) }]}>회원정보</Text>
          <View style={styles.settingsCard}>
            {editingField === 'realName' ? (
              <View style={styles.editRow}>
                <TextInput
                  style={styles.editInput}
                  value={editValue}
                  onChangeText={setEditValue}
                  placeholder="이름 입력"
                  placeholderTextColor={Colors.textTertiary}
                  autoFocus
                  onSubmitEditing={handleSaveEdit}
                />
                <Pressable onPress={handleSaveEdit} style={styles.editSaveBtn}>
                  <Icon name="check" size={rs(20)} color={Colors.white} />
                </Pressable>
                <Pressable onPress={handleCancelEdit} style={styles.editCancelBtn}>
                  <Icon name="close" size={rs(20)} color={Colors.textSecondary} />
                </Pressable>
              </View>
            ) : (
              <SettingRow
                icon="person"
                label="이름"
                value={profile.realName}
                onPress={() => handleStartEdit('realName')}
                s={s}
              />
            )}
            <View style={styles.settingDivider} />
            {editingField === 'group' ? (
              <View style={styles.editRow}>
                <TextInput
                  style={styles.editInput}
                  value={editValue}
                  onChangeText={setEditValue}
                  placeholder="소속 입력 (예: 1교구)"
                  placeholderTextColor={Colors.textTertiary}
                  autoFocus
                  onSubmitEditing={handleSaveEdit}
                />
                <Pressable onPress={handleSaveEdit} style={styles.editSaveBtn}>
                  <Icon name="check" size={rs(20)} color={Colors.white} />
                </Pressable>
                <Pressable onPress={handleCancelEdit} style={styles.editCancelBtn}>
                  <Icon name="close" size={rs(20)} color={Colors.textSecondary} />
                </Pressable>
              </View>
            ) : (
              <SettingRow
                icon="groups"
                label="소속"
                value={profile.group || '미설정'}
                onPress={() => handleStartEdit('group')}
                s={s}
              />
            )}
            <View style={styles.settingDivider} />
            <SettingRow
              icon="calendar-today"
              label="가입일"
              value={joinDateStr}
              s={s}
            />
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300).duration(400)}>
          <Text style={[styles.sectionTitle, { fontSize: s(15) }]}>알림 설정</Text>
          <View style={styles.settingsCard}>
            <SettingRow
              icon="notifications"
              label="새 말씀 도착 알림 (주일)"
              sublabel="이번 주 새롭게 암송할 말씀을 보내드려요."
              active={alarmSettings.newContentAlarm}
              s={s}
              rightElement={
                <Switch
                  value={alarmSettings.newContentAlarm}
                  onValueChange={(v) => handleToggleAlarm('newContentAlarm', v)}
                  trackColor={{ false: Colors.borderLight, true: Colors.primary }}
                  thumbColor={alarmSettings.newContentAlarm ? Colors.white : Colors.textTertiary}
                  {...(Platform.OS === 'web' ? { activeThumbColor: Colors.white } : {})}
                />
              }
            />
            <View style={styles.settingDivider} />
            <SettingRow
              icon="access-alarm"
              label="암송 시작 리마인드 (수요일)"
              sublabel="아직 암송 전이라면 잊지 않게 챙겨드려요."
              active={alarmSettings.reminderAlarm}
              s={s}
              rightElement={
                <Switch
                  value={alarmSettings.reminderAlarm}
                  onValueChange={(v) => handleToggleAlarm('reminderAlarm', v)}
                  trackColor={{ false: Colors.borderLight, true: Colors.primary }}
                  thumbColor={alarmSettings.reminderAlarm ? Colors.white : Colors.textTertiary}
                  {...(Platform.OS === 'web' ? { activeThumbColor: Colors.white } : {})}
                />
              }
            />
            <View style={styles.settingDivider} />
            <SettingRow
              icon="today"
              label="주말 복습 알림 (토요일)"
              sublabel="외운 말씀을 잊지 않도록 복습을 도와드려요."
              active={alarmSettings.saturdayAlarm}
              s={s}
              rightElement={
                <Switch
                  value={alarmSettings.saturdayAlarm}
                  onValueChange={(v) => handleToggleAlarm('saturdayAlarm', v)}
                  trackColor={{ false: Colors.borderLight, true: Colors.primary }}
                  thumbColor={alarmSettings.saturdayAlarm ? Colors.white : Colors.textTertiary}
                  {...(Platform.OS === 'web' ? { activeThumbColor: Colors.white } : {})}
                />
              }
            />
            <View style={styles.settingDivider} />
            <SettingRow
              icon="schedule"
              label="알림 시간"
              value={alarmSettings.alarmTime}
              onPress={handleOpenTimePicker}
              s={s}
            />
          </View>
        </Animated.View>


      </ScrollView>

      <Modal
        visible={showTimePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTimePicker(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowTimePicker(false)}>
          <Pressable style={styles.timePickerCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.timePickerTitle}>알림 시간 설정</Text>
            <View style={styles.timePickerRow}>
              <View style={styles.timeColumn}>
                <Pressable onPress={() => setTempHour((h) => (h + 1) % 24)} style={styles.timeArrowBtn}>
                  <Icon name="keyboard-arrow-up" size={rs(28)} color={Colors.primary} />
                </Pressable>
                <Text style={styles.timeValue}>{String(tempHour).padStart(2, '0')}</Text>
                <Pressable onPress={() => setTempHour((h) => (h - 1 + 24) % 24)} style={styles.timeArrowBtn}>
                  <Icon name="keyboard-arrow-down" size={rs(28)} color={Colors.primary} />
                </Pressable>
              </View>
              <Text style={styles.timeColon}>:</Text>
              <View style={styles.timeColumn}>
                <Pressable onPress={() => setTempMinute((m) => (m + 5) % 60)} style={styles.timeArrowBtn}>
                  <Icon name="keyboard-arrow-up" size={rs(28)} color={Colors.primary} />
                </Pressable>
                <Text style={styles.timeValue}>{String(tempMinute).padStart(2, '0')}</Text>
                <Pressable onPress={() => setTempMinute((m) => (m - 5 + 60) % 60)} style={styles.timeArrowBtn}>
                  <Icon name="keyboard-arrow-down" size={rs(28)} color={Colors.primary} />
                </Pressable>
              </View>
            </View>
            <View style={styles.timePickerButtons}>
              <Pressable style={styles.timeCancelBtn} onPress={() => setShowTimePicker(false)}>
                <Text style={styles.timeCancelText}>취소</Text>
              </Pressable>
              <Pressable style={styles.timeSaveBtn} onPress={handleSaveTime}>
                <Text style={styles.timeSaveText}>확인</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
  profileCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(18),
    padding: rs(20),
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(16),
    marginBottom: vs(16),
  },
  avatarContainer: { position: 'relative' as const },
  cameraIcon: {
    position: 'absolute' as const,
    bottom: rs(-2),
    right: rs(-2),
    width: rs(24),
    height: rs(24),
    borderRadius: rs(12),
    backgroundColor: Colors.primary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: rs(2),
    borderColor: Colors.surface,
  },
  avatar: {
    width: rs(56),
    height: rs(56),
    borderRadius: rs(28),
    backgroundColor: '#E0E0E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: { flex: 1 },
  nickname: { fontFamily: 'Pretendard-Bold', fontSize: fs(20), color: Colors.textDark },
  realName: { fontFamily: 'Pretendard-Regular', fontSize: fs(13), color: Colors.textSecondary, marginTop: vs(2) },
  joinDate: { fontFamily: 'Pretendard-Regular', fontSize: fs(11), color: Colors.textTertiary, marginTop: vs(2) },

  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rs(8),
    marginBottom: vs(24),
  },
  statItem: {
    width: '47%' as any,
    backgroundColor: Colors.surface,
    borderRadius: rs(14),
    padding: rs(16),
    alignItems: 'center',
    gap: vs(4),
  },
  statValue: { fontFamily: 'Pretendard-Bold', fontSize: fs(20), color: Colors.textDark },
  statLabel: { fontFamily: 'Pretendard-Regular', fontSize: fs(11), color: Colors.textSecondary },

  sectionTitle: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(15),
    color: Colors.textSecondary,
    marginBottom: vs(8),
    marginLeft: rs(4),
  },
  settingsCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(14),
    overflow: 'hidden',
    marginBottom: vs(20),
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rs(16),
    paddingVertical: vs(14),
    gap: rs(12),
  },
  settingIconBg: {
    width: rs(34),
    height: rs(34),
    borderRadius: rs(10),
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingContent: { flex: 1 },
  settingLabel: { fontFamily: 'Pretendard-Medium', fontSize: fs(14), color: Colors.textDark },
  settingSublabel: { fontFamily: 'Pretendard-Regular', fontSize: fs(12), color: Colors.textSecondary, marginTop: vs(1) },
  settingValue: { fontFamily: 'Pretendard-Regular', fontSize: fs(12), color: Colors.textSecondary, marginTop: vs(1) },
  settingDivider: { height: 1, backgroundColor: Colors.borderLight, marginLeft: rs(62) },

  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rs(16),
    paddingVertical: vs(10),
    gap: rs(8),
  },
  editInput: {
    flex: 1,
    fontFamily: 'Pretendard-Regular',
    fontSize: fs(15),
    color: Colors.textDark,
    backgroundColor: Colors.background,
    borderRadius: rs(10),
    paddingHorizontal: rs(14),
    paddingVertical: vs(10),
  },
  editSaveBtn: {
    width: rs(36),
    height: rs(36),
    borderRadius: rs(10),
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editCancelBtn: {
    width: rs(36),
    height: rs(36),
    borderRadius: rs(10),
    backgroundColor: Colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timePickerCard: {
    backgroundColor: Colors.surface,
    borderRadius: rs(20),
    padding: rs(28),
    width: rs(280),
    alignItems: 'center',
  },
  timePickerTitle: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(17),
    color: Colors.textDark,
    marginBottom: vs(20),
  },
  timePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs(12),
    marginBottom: vs(24),
  },
  timeColumn: {
    alignItems: 'center',
  },
  timeArrowBtn: {
    width: rs(44),
    height: rs(44),
    borderRadius: rs(12),
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeValue: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(36),
    color: Colors.textDark,
    marginVertical: vs(4),
    minWidth: rs(60),
    textAlign: 'center',
  },
  timeColon: {
    fontFamily: 'Pretendard-Bold',
    fontSize: fs(36),
    color: Colors.textDark,
    marginBottom: vs(4),
  },
  timePickerButtons: {
    flexDirection: 'row',
    gap: rs(10),
    width: '100%',
  },
  timeCancelBtn: {
    flex: 1,
    paddingVertical: vs(12),
    borderRadius: rs(12),
    backgroundColor: Colors.background,
    alignItems: 'center',
  },
  timeCancelText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(15),
    color: Colors.textSecondary,
  },
  timeSaveBtn: {
    flex: 1,
    paddingVertical: vs(12),
    borderRadius: rs(12),
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  timeSaveText: {
    fontFamily: 'Pretendard-Medium',
    fontSize: fs(15),
    color: Colors.white,
  },
});
