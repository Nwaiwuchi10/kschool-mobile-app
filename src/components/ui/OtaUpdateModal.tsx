import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  AppState,
  AppStateStatus,
  Platform,
} from 'react-native';
import * as Updates from 'expo-updates';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/hooks/useAppTheme';

export default function OtaUpdateModal() {
  const { colors, isDark } = useAppTheme();
  const [visible, setVisible] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isReadyToRestart, setIsReadyToRestart] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const isCheckingRef = useRef(false);
  const dismissedForSessionRef = useRef(false);
  const lastCheckAtRef = useRef(0);

  const checkForOtaUpdate = useCallback(async () => {
    if (__DEV__ || Platform.OS === 'web') return;
    if (!Updates.isEnabled) return;
    if (isCheckingRef.current || dismissedForSessionRef.current) return;

    const now = Date.now();
    // Avoid checking more than once every 60 seconds
    if (now - lastCheckAtRef.current < 60_000) return;

    try {
      isCheckingRef.current = true;
      lastCheckAtRef.current = now;

      const check = await Updates.checkForUpdateAsync();
      if (check.isAvailable) {
        setErrorText(null);
        setVisible(true);

        // Pre-download in the background so "Update Now" applies almost instantly
        try {
          const fetched = await Updates.fetchUpdateAsync();
          if (fetched.isNew) {
            setIsReadyToRestart(true);
          }
        } catch (fetchErr) {
          console.warn('Background OTA prefetch skipped:', fetchErr);
        }
      }
    } catch (err) {
      console.warn('OTA update check failed:', err);
    } finally {
      isCheckingRef.current = false;
    }
  }, []);

  useEffect(() => {
    // Check shortly after launch so splash and initial screen mount smoothly
    const timer = setTimeout(() => {
      checkForOtaUpdate();
    }, 1800);

    // Also check when user returns to the app from background
    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        checkForOtaUpdate();
      }
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [checkForOtaUpdate]);

  const handleUpdateNow = async () => {
    if (isUpdating) return;
    try {
      setIsUpdating(true);
      setErrorText(null);
      if (!isReadyToRestart) {
        await Updates.fetchUpdateAsync();
      }
      await Updates.reloadAsync();
    } catch (err: any) {
      setIsUpdating(false);
      setErrorText(err?.message || 'Unable to apply update right now. Please try again.');
    }
  };

  const handleLater = () => {
    if (isUpdating) return;
    dismissedForSessionRef.current = true;
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleLater}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: isDark ? colors.border : '#E2F1EC',
            },
          ]}
        >
          {/* Compact Top Row: Icon + Title + Close */}
          <View style={styles.topRow}>
            <View
              style={[
                styles.iconBadge,
                { backgroundColor: isDark ? '#123A36' : '#E6F6F2' },
              ]}
            >
              <Ionicons name="cloud-download-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.titleBlock}>
              <Text style={[styles.title, { color: colors.text }]}>Update Available</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                A newer version of KSCHOOLMATE is ready with the latest improvements.
              </Text>
            </View>
            {!isUpdating && (
              <TouchableOpacity
                onPress={handleLater}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {errorText ? (
            <Text style={[styles.errorText, { color: colors.danger }]}>{errorText}</Text>
          ) : null}

          {/* Action Buttons */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[
                styles.laterBtn,
                {
                  backgroundColor: isDark ? colors.surfaceAlt : '#F3F6F5',
                  borderColor: colors.border,
                },
              ]}
              onPress={handleLater}
              disabled={isUpdating}
              activeOpacity={0.75}
            >
              <Text style={[styles.laterText, { color: colors.textSecondary }]}>Later</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.updateBtn,
                { backgroundColor: colors.primary, opacity: isUpdating ? 0.85 : 1 },
              ]}
              onPress={handleUpdateNow}
              disabled={isUpdating}
              activeOpacity={0.85}
            >
              {isUpdating ? (
                <>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.updateText}>Updating...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="refresh" size={15} color="#FFFFFF" />
                  <Text style={styles.updateText}>Update Now</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 24, 22, 0.45)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 34,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 3,
  },
  subtitle: {
    fontSize: 12.5,
    lineHeight: 17.5,
  },
  closeBtn: {
    padding: 2,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 10,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  laterBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  laterText: {
    fontSize: 13,
    fontWeight: '700',
  },
  updateBtn: {
    flex: 1.4,
    height: 40,
    borderRadius: 11,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  updateText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});
