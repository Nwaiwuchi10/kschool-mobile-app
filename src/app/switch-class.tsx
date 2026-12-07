import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import PrimaryButton from '@/components/ui/PrimaryButton';
import ResponseMessageModal from '@/components/ui/ResponseMessageModal';
import { useResponseModal } from '@/hooks/useResponseModal';
import { useClass } from '@/store/ClassContext';
import { useAppTheme } from '@/hooks/useAppTheme';

export default function SwitchClassScreen() {
  const { colors, isDark } = useAppTheme();
  const { classes, selectedClass, hasActiveSubscription, isLoadingClasses, selectClass } = useClass();
  const { modalConfig, showError, hideModal } = useResponseModal();
  
  const [currentSelected, setCurrentSelected] = useState<string>(selectedClass || 'JSS 1');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (selectedClass) {
      setCurrentSelected(selectedClass);
    }
  }, [selectedClass]);

  const handleClassPress = (className: string) => {
    setCurrentSelected(className);
  };

  const handleContinue = async () => {
    if (!currentSelected) {
      showError('Class Required', 'Please select a class to continue.');
      return;
    }

    // Students can switch freely to any class to browse its subjects & lessons.
    // An active annual subscription unlocks ALL classes, subjects, and lessons automatically.
    try {
      setIsLoading(true);
      await selectClass(currentSelected);
      router.replace('/(tabs)/subjects');
    } catch (err: any) {
      showError('Selection Error', err.message || 'Failed to switch class. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
          <Text style={[styles.backText, { color: colors.text }]}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.container}>
        {/* Title */}
        <Text style={[styles.title, { color: colors.text }]}>Switch Class</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Select any class below to instantly view its subjects, lessons, and practice quizzes.
        </Text>

        {/* All-Classes Annual Subscription Banner */}
        {hasActiveSubscription ? (
          <View style={[styles.lockedBanner, { backgroundColor: colors.cardHighlightBg, borderColor: colors.cardHighlightBorder }]}>
            <Ionicons name="shield-checkmark" size={18} color={colors.primary} />
            <Text style={[styles.lockedBannerText, { color: colors.primary, flex: 1 }]}>
              <Text style={{ fontWeight: '800' }}>All Classes Unlocked!</Text> Your annual subscription gives you full access to every class curriculum and lesson.
            </Text>
          </View>
        ) : (
          <View style={[styles.lockedBanner, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
            <Ionicons name="sparkles-outline" size={18} color={colors.primary} />
            <Text style={[styles.lockedBannerText, { color: colors.textSecondary, flex: 1 }]}>
              One annual payment unlocks <Text style={{ fontWeight: '800', color: colors.text }}>all classes &amp; lessons</Text> for 1 full year.
            </Text>
          </View>
        )}

        {/* Classes Grid */}
        {isLoadingClasses ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading curriculum classes...</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.gridContainer} showsVerticalScrollIndicator={false}>
            {classes.map((cls) => {
              const isSelected = currentSelected === cls.name;
              const isUnlocked = hasActiveSubscription;

              return (
                <TouchableOpacity
                  key={cls._id || cls.code || cls.name}
                  style={[
                    styles.classPill,
                    {
                      backgroundColor: isSelected ? colors.cardHighlightBg : colors.surface,
                      borderColor: isSelected ? colors.primary : colors.border,
                      borderWidth: isSelected ? 2 : 1,
                    },
                  ]}
                  onPress={() => handleClassPress(cls.name)}
                >
                  <Text style={[
                    styles.classText,
                    { color: isSelected ? colors.primary : colors.text },
                    isUnlocked && { color: colors.primary },
                  ]}>
                    {cls.name}
                  </Text>
                  {isUnlocked && (
                    <View style={styles.badgeContainer}>
                      <Ionicons name="shield-checkmark" size={12} color={colors.primary} />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Actions */}
        <View style={styles.actionsContainer}>
          <PrimaryButton 
            title={`Switch to ${currentSelected}`} 
            loading={isLoading}
            onPress={handleContinue} 
          />
          {!hasActiveSubscription && (
            <TouchableOpacity
              onPress={() => router.push({ pathname: '/choose-plan', params: { class: currentSelected } })}
              style={{
                marginTop: 12,
                paddingVertical: 12,
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: colors.primary,
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.primary }}>
                Unlock All Classes (Annual Subscription)
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ResponseMessageModal
        visible={modalConfig.visible}
        type={modalConfig.type}
        title={modalConfig.title}
        message={modalConfig.message}
        primaryButtonText={modalConfig.primaryButtonText}
        secondaryButtonText={modalConfig.secondaryButtonText}
        onPrimaryPress={modalConfig.onPrimaryPress}
        onSecondaryPress={modalConfig.onSecondaryPress}
        onClose={hideModal}
        timeoutMs={modalConfig.timeoutMs}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    marginBottom: 20,
    lineHeight: 21,
  },
  lockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 20,
    gap: 8,
  },
  lockedBannerText: {
    fontSize: 14,
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    justifyContent: 'space-between',
    paddingBottom: 20,
  },
  classPill: {
    width: '30%',
    height: 58,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  classText: {
    fontSize: 15,
    fontWeight: '700',
  },
  badgeContainer: {
    position: 'absolute',
    top: 4,
    right: 4,
  },
  actionsContainer: {
    marginTop: 'auto',
    marginBottom: 40,
    paddingTop: 16,
  },
});

