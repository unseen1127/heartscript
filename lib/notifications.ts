import { AlarmSettings } from './storage';

export async function requestNotificationPermissions(): Promise<boolean> {
  return false;
}

export async function scheduleAllNotifications(_settings: AlarmSettings): Promise<void> {
}
