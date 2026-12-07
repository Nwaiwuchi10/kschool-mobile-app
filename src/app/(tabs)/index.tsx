import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Image, Modal, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useAuth } from '@/store/AuthContext';
import { useClass } from '@/store/ClassContext';
import { useAppTheme } from '@/hooks/useAppTheme';
import { studentDashboardService, StudentDashboardData, AnnouncementItem } from '@/services/dashboard.service';
import { storageService } from '@/services/storage.service';

export default function HomeScreen() {
  const { user } = useAuth();
  const { classes, selectedClass, hasActiveSubscription, selectClass } = useClass();
  const { colors, isDark } = useAppTheme();
  const pathname = usePathname();
  const isHomeScreen = pathname === '/' || pathname === '/(tabs)' || pathname === '/(tabs)/index';
  const currentClass = selectedClass || user?.class || 'JSS 1';

  // Class switcher dropdown state — includes ALL classes so students can switch freely
  const [showClassDropdown, setShowClassDropdown] = useState(false);
  const availableClasses = Array.from(
    new Set([
      ...(classes || []).map((c) => c.name),
      ...(user?.class ? [user.class] : []),
      currentClass,
    ].filter(Boolean))
  );

  const [dashboardData, setDashboardData] = useState<StudentDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Announcements popup modal and unread badge count
  const [unreadAnnouncementCount, setUnreadAnnouncementCount] = useState<number>(0);
  const [announcementModalItem, setAnnouncementModalItem] = useState<AnnouncementItem | null>(null);

  const displayName = dashboardData?.student.firstName || user?.firstName || 'Student';
  const initial = displayName.charAt(0).toUpperCase();

  const getSubjectIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('math')) return 'calculator-outline' as const;
    if (lower.includes('english')) return 'book-outline' as const;
    if (lower.includes('science') || lower.includes('physics') || lower.includes('chemistry') || lower.includes('biology')) return 'flask-outline' as const;
    if (lower.includes('tech') || lower.includes('computer')) return 'hardware-chip-outline' as const;
    if (lower.includes('civic')) return 'shield-outline' as const;
    if (lower.includes('social')) return 'globe-outline' as const;
    if (lower.includes('business')) return 'briefcase-outline' as const;
    if (lower.includes('agric')) return 'leaf-outline' as const;
    if (lower.includes('health') || lower.includes('physical')) return 'pulse-outline' as const;
    return 'school-outline' as const;
  };

  const checkAnnouncementsAndBadge = useCallback(async () => {
    try {
      const [announcements, readIds, dismissedIds] = await Promise.all([
        studentDashboardService.getAnnouncements(),
        storageService.getReadAnnouncementIds(),
        storageService.getDismissedModalAnnouncementIds(),
      ]);

      if (Array.isArray(announcements) && announcements.length > 0) {
        const readSet = new Set(readIds || []);
        const dismissedSet = new Set(dismissedIds || []);

        // Filter unread count for badge
        const unreadList = announcements.filter((a) => !readSet.has(a._id));
        setUnreadAnnouncementCount(unreadList.length);

        // Check for new, undismissed announcement to pop up modal
        const latestUndismissed = announcements.find((a) => !dismissedSet.has(a._id));
        if (latestUndismissed && isHomeScreen) {
          setAnnouncementModalItem(latestUndismissed);
        }
      } else {
        setUnreadAnnouncementCount(0);
      }
    } catch (err) {
      console.warn('Failed checking announcements:', err);
    }
  }, [isHomeScreen]);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await studentDashboardService.getDashboardData(currentClass, user?.id);
      setDashboardData(data);
      await checkAnnouncementsAndBadge();
    } catch (err) {
      console.warn('Failed to load live student dashboard data:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [currentClass, user?.id, checkAnnouncementsAndBadge]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Refresh announcement badge whenever returning to Home Screen
  useEffect(() => {
    if (isHomeScreen) {
      checkAnnouncementsAndBadge();
    }
  }, [isHomeScreen, checkAnnouncementsAndBadge]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadDashboard();
  };

  const handleDismissModal = async () => {
    if (announcementModalItem) {
      await storageService.dismissModalAnnouncement(announcementModalItem._id);
      setAnnouncementModalItem(null);
    }
  };

  const handleOpenNotificationFromModal = async () => {
    if (announcementModalItem) {
      await storageService.dismissModalAnnouncement(announcementModalItem._id);
      await storageService.markAnnouncementAsRead(announcementModalItem._id);
      setAnnouncementModalItem(null);
      setUnreadAnnouncementCount((prev) => Math.max(0, prev - 1));
      router.push('/notifications');
    }
  };

  const overallProgress = Math.min(100, Math.max(0, dashboardData?.overallProgress.percentage || 0));
  const completedTopics = dashboardData?.overallProgress.completedTopics || 0;
  const totalTopics = dashboardData?.overallProgress.totalTopics || 0;
  const currentLearning = dashboardData?.currentLearning;
  const subjects = (dashboardData?.subjects || []).map((s) => ({
    ...s,
    progress: Math.min(100, Math.max(0, s.progress || 0)),
  }));
  const recentQuizResults = dashboardData?.recentQuizResults || [];

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView 
        contentContainerStyle={styles.container} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} colors={[colors.primary]} />
        }
      >
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.profileSection}
            onPress={() => router.push('/profile')}
            activeOpacity={0.8}
          >
            <View style={[styles.avatar, { backgroundColor: colors.primaryMint, borderColor: colors.primary, overflow: 'hidden' }]}>
              {user?.avatar ? (
                <Image
                  source={{ uri: user.avatar }}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                />
              ) : (
                <Text style={[styles.avatarText, { color: colors.primary }]}>{initial}</Text>
              )}
            </View>
            <View>
              <Text style={[styles.greeting, { color: colors.text }]}>Good day, {displayName}</Text>
              <TouchableOpacity
                onPress={() => setShowClassDropdown(true)}
                activeOpacity={0.7}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}
              >
                <Text style={[styles.subGreeting, { color: colors.textSecondary }]}>
                  Enrolled in <Text style={{ fontWeight: '700', color: colors.primary }}>{currentClass}</Text>
                </Text>
                <Ionicons name="chevron-down" size={14} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.notificationBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} 
            onPress={() => router.push('/notifications')}
            activeOpacity={0.7}
          >
            <Ionicons name="notifications-outline" size={24} color={colors.text} />
            {unreadAnnouncementCount > 0 && (
              <View style={[styles.notificationBadge, { backgroundColor: colors.danger }]}>
                <Text style={styles.notificationBadgeText}>
                  {unreadAnnouncementCount > 9 ? '9+' : unreadAnnouncementCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading curriculum data...</Text>
          </View>
        ) : (
          <>
            {/* Highlight Card */}
            {currentLearning ? (
              <View style={[styles.highlightCard, { backgroundColor: colors.cardHighlightBg, borderColor: colors.cardHighlightBorder }]}>
                <View style={styles.highlightHeader}>
                  <View style={[styles.highlightIcon, { backgroundColor: colors.primary }]}>
                    <Ionicons name="book" size={24} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.highlightTitle, { color: colors.text }]}>{currentLearning.subjectName}</Text>
                    <Text style={[styles.highlightSub, { color: colors.textSecondary }]}>Current Topic: {currentLearning.topicTitle}</Text>
                  </View>
                </View>

                <View style={styles.progressRow}>
                  <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>Status</Text>
                  <Text style={[styles.progressValue, { color: colors.primary }]}>
                    {currentLearning.totalLessons > 0 ? `${currentLearning.totalLessons} Lessons Available` : 'Ready to Start'}
                  </Text>
                </View>
                <View style={[styles.progressBarBg, { backgroundColor: isDark ? colors.surfaceAlt : '#FFFFFF' }]}>
                  <View style={[styles.progressBarFill, { backgroundColor: colors.primary, width: currentLearning.totalLessons > 0 ? '40%' : '10%' }]} />
                </View>

                <TouchableOpacity 
                  style={[styles.continueBtn, { backgroundColor: colors.primary }]} 
                  onPress={() => {
                    router.push({
                      pathname: '/(tabs)/topic-details',
                      params: {
                        id: currentLearning.subjectId,
                        subjectId: currentLearning.subjectId,
                        name: currentLearning.subjectName,
                        subjectName: currentLearning.subjectName,
                        topicId: currentLearning.topicId,
                        topicTitle: currentLearning.topicTitle,
                      },
                    });
                  }}
                >
                  <Text style={styles.continueBtnText}>Continue Learning</Text>
                </TouchableOpacity>
              </View>
            ) : subjects.length > 0 ? (
              <View style={[styles.highlightCard, { backgroundColor: colors.cardHighlightBg, borderColor: colors.cardHighlightBorder }]}>
                <View style={styles.highlightHeader}>
                  <View style={[styles.highlightIcon, { backgroundColor: colors.primary }]}>
                    <Ionicons name="school" size={24} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.highlightTitle, { color: colors.text }]}>{subjects[0].name}</Text>
                    <Text style={[styles.highlightSub, { color: colors.textSecondary }]}>Explore {currentClass} Curriculum</Text>
                  </View>
                </View>

                <TouchableOpacity 
                  style={[styles.continueBtn, { backgroundColor: colors.primary }]} 
                  onPress={() => {
                    router.push({
                      pathname: '/(tabs)/topic-details',
                      params: { id: subjects[0]._id, subjectId: subjects[0]._id, name: subjects[0].name, subjectName: subjects[0].name },
                    });
                  }}
                >
                  <Text style={styles.continueBtnText}>Start Learning</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Overall Progress */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Overall Progress</Text>
            <View style={[styles.overallCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.circularProgressContainer}>
                <View style={[styles.circularProgressOuter, { borderColor: colors.border }]}>
                  <View style={[styles.circularProgressInner, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.circularProgressText, { color: colors.text }]}>{overallProgress}%</Text>
                  </View>
                </View>
                {overallProgress > 0 && <View style={[styles.arcRight, { borderColor: colors.primary }]} />}
              </View>
              <Text style={[styles.overallText, { color: colors.textSecondary }]}>
                {totalTopics > 0 
                  ? `${completedTopics} of ${totalTopics} topics completed` 
                  : 'Enrollment active - 0 topics completed'}
              </Text>
              <View style={[styles.smallProgressBarBg, { backgroundColor: colors.surfaceAlt }]}>
                <View style={[styles.smallProgressBarFill, { backgroundColor: colors.primary, width: `${Math.max(5, overallProgress)}%` }]} />
              </View>
            </View>

            {/* My Subjects */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>My Subjects ({subjects.length})</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/subjects')}>
                <Text style={[styles.seeAll, { color: colors.primary }]}>See All</Text>
              </TouchableOpacity>
            </View>

            {subjects.length === 0 ? (
              <View style={[styles.emptySubjectsBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="folder-open-outline" size={32} color={colors.textMuted} />
                <Text style={[styles.emptySubjectsText, { color: colors.textSecondary }]}>No subjects uploaded for {currentClass} yet.</Text>
              </View>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.subjectsScroll}>
                {subjects.map((subj) => (
                  <TouchableOpacity
                    key={subj._id}
                    style={[styles.subjectCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    onPress={() => {
                      router.push({
                        pathname: '/(tabs)/topic-details',
                        params: { id: subj._id, subjectId: subj._id, name: subj.name, subjectName: subj.name },
                      });
                    }}
                  >
                    <View style={[styles.subjectIconBox, { backgroundColor: colors.primaryMint }]}>
                      <Ionicons name={getSubjectIcon(subj.name)} size={20} color={colors.primary} />
                    </View>
                    <Text style={[styles.subjectName, { color: colors.text }]} numberOfLines={1}>{subj.name}</Text>
                    <Text style={[styles.subjectCount, { color: colors.textSecondary }]}>{subj.totalTopics} topics</Text>
                    <View style={[styles.tinyProgressBarBg, { backgroundColor: colors.surfaceAlt }]}>
                      <View style={[styles.tinyProgressBarFill, { backgroundColor: colors.primary, width: `${Math.max(4, subj.progress)}%` }]} />
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Current Learning Section */}
            {currentLearning && (
              <>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Current Learning</Text>
                <TouchableOpacity 
                  style={[styles.currentCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={() => {
                    router.push({
                      pathname: '/(tabs)/topic-details',
                      params: {
                        id: currentLearning.subjectId,
                        subjectId: currentLearning.subjectId,
                        name: currentLearning.subjectName,
                        subjectName: currentLearning.subjectName,
                        topicId: currentLearning.topicId,
                        topicTitle: currentLearning.topicTitle,
                      },
                    });
                  }}
                >
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.currentSubject, { color: colors.primary }]}>{currentLearning.subjectName.toUpperCase()}</Text>
                    <Text style={[styles.currentTopic, { color: colors.text }]}>{currentLearning.topicTitle}</Text>
                  </View>
                  <View style={[styles.inProgressBadge, { backgroundColor: colors.badgeYellowBg }]}>
                    <View style={[styles.inProgressDot, { backgroundColor: colors.badgeYellowText }]} />
                    <Text style={[styles.inProgressText, { color: colors.badgeYellowText }]}>{currentLearning.status}</Text>
                  </View>
                </TouchableOpacity>
              </>
            )}

            {/* Recent Activity / Results */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Activity</Text>
            {recentQuizResults.length > 0 ? (
              recentQuizResults.map((result) => (
                <View key={result.id} style={[styles.activityCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <View style={styles.activityLeft}>
                    <View style={result.passed ? [styles.activityIconCompleted, { backgroundColor: colors.successBg }] : [styles.activityIconProgress, { backgroundColor: colors.warningBg }]}>
                      <Ionicons 
                        name={result.passed ? 'checkmark' : 'time-outline'} 
                        size={16} 
                        color={result.passed ? colors.success : colors.warning} 
                      />
                    </View>
                    <View>
                      <Text style={[styles.activityName, { color: colors.text }]}>{result.title}</Text>
                      <Text style={{ fontSize: 12, color: colors.textSecondary }}>Score: {result.score}</Text>
                    </View>
                  </View>
                  <Text style={result.passed ? styles.activityStatusCompleted : styles.activityStatusProgress}>
                    {result.passed ? 'Passed' : 'Needs Review'}
                  </Text>
                </View>
              ))
            ) : subjects.length > 0 ? (
              <View style={[styles.activityCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.activityLeft}>
                  <View style={[styles.activityIconCompleted, { backgroundColor: colors.successBg }]}>
                    <Ionicons name="checkmark" size={16} color={colors.success} />
                  </View>
                  <View>
                    <Text style={[styles.activityName, { color: colors.text }]}>Enrolled in {currentClass}</Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>{subjects.length} Subjects Ready</Text>
                  </View>
                </View>
                <Text style={styles.activityStatusCompleted}>Active</Text>
              </View>
            ) : (
              <View style={[styles.emptyActivityCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.emptyActivityText, { color: colors.textSecondary }]}>No recent activities yet. Start a lesson to see your progress here!</Text>
              </View>
            )}
          </>
        )}

      </ScrollView>

      {/* Subscribed Classes Dropdown Modal */}
      <Modal
        visible={showClassDropdown}
        transparent
        animationType="fade"
        onRequestClose={() => setShowClassDropdown(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowClassDropdown(false)}
        >
          <View
            style={[
              styles.dropdownCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.dropdownHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="school" size={20} color={colors.primary} />
                <Text style={[styles.dropdownTitle, { color: colors.text }]}>
                  Switch Class Curriculum
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowClassDropdown(false)}
                style={styles.dropdownCloseBtn}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.dropdownSubtitle, { color: colors.textSecondary }]}>
              {hasActiveSubscription
                ? 'Your annual subscription unlocks all classes. Tap any class below to switch and view its subjects and lessons instantly.'
                : 'Select any class below to explore its subjects and lessons. One annual subscription unlocks all classes for 1 year.'}
            </Text>

            <ScrollView style={{ maxHeight: 300 }} showsVerticalScrollIndicator={false}>
              {availableClasses.map((clsName) => {
                const isSelected = clsName.toLowerCase() === currentClass.toLowerCase();

                return (
                  <TouchableOpacity
                    key={clsName}
                    style={[
                      styles.dropdownItem,
                      {
                        backgroundColor: isSelected ? colors.cardHighlightBg : colors.surfaceAlt,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={async () => {
                      setShowClassDropdown(false);
                      if (!isSelected) {
                        try {
                          await selectClass(clsName);
                        } catch (err: any) {
                          Alert.alert('Selection Notice', err?.message || 'Could not switch class. Please check your network connection.');
                        }
                      }
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Ionicons
                        name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                        size={18}
                        color={isSelected ? colors.primary : colors.textMuted}
                      />
                      <Text
                        style={[
                          styles.dropdownItemText,
                          {
                            color: isSelected ? colors.primary : colors.text,
                            fontWeight: isSelected ? '800' : '600',
                          },
                        ]}
                      >
                        {clsName}
                      </Text>
                    </View>
                    {hasActiveSubscription ? (
                      <View style={[styles.subscribedBadge, { backgroundColor: '#D1FAE5' }]}>
                        <Ionicons name="shield-checkmark" size={12} color="#059669" />
                        <Text style={styles.subscribedBadgeText}>Unlocked</Text>
                      </View>
                    ) : isSelected ? (
                      <View style={[styles.subscribedBadge, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.subscribedBadgeText, { color: colors.textSecondary }]}>Selected</Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[
                styles.addNewClassBtn,
                { borderColor: colors.primary, backgroundColor: colors.cardHighlightBg },
              ]}
              onPress={() => {
                setShowClassDropdown(false);
                router.push(hasActiveSubscription ? '/switch-class' : '/choose-plan');
              }}
            >
              <Ionicons
                name={hasActiveSubscription ? 'grid-outline' : 'sparkles-outline'}
                size={18}
                color={colors.primary}
              />
              <Text style={[styles.addNewClassText, { color: colors.primary }]}>
                {hasActiveSubscription ? 'View All Classes' : 'Unlock All Classes (Annual)'}
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Admin Announcement Popup Modal for Students */}
      <Modal
        visible={!!announcementModalItem}
        transparent
        animationType="fade"
        onRequestClose={handleDismissModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.announcementModalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {/* Modal Header */}
            <View style={styles.announcementModalHeader}>
              <View style={[styles.announcementIconBox, { backgroundColor: colors.primaryMint }]}>
                <Ionicons name="megaphone" size={24} color={colors.primary} />
              </View>
              <TouchableOpacity
                style={[styles.modalCloseIconBtn, { backgroundColor: colors.surfaceAlt }]}
                onPress={handleDismissModal}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Announcement Audience and Label */}
            <View style={styles.announcementMetaBadgeRow}>
              <View style={[styles.announcementAudienceBadge, { backgroundColor: colors.primaryMint }]}>
                <Text style={[styles.announcementAudienceText, { color: colors.primary }]}>
                  {announcementModalItem?.audience || 'Announcement'}
                </Text>
              </View>
              {announcementModalItem?.pinned && (
                <View style={[styles.announcementAudienceBadge, { backgroundColor: '#FEE2E2' }]}>
                  <Text style={[styles.announcementAudienceText, { color: '#DC2626' }]}>
                    Important
                  </Text>
                </View>
              )}
            </View>

            {/* Title */}
            <Text style={[styles.announcementModalTitle, { color: colors.text }]}>
              {announcementModalItem?.title}
            </Text>

            {/* Author and Date */}
            <View style={styles.announcementAuthorRow}>
              <Ionicons name="person-circle-outline" size={15} color={colors.textSecondary} />
              <Text style={[styles.announcementAuthorText, { color: colors.textSecondary }]}>
                {announcementModalItem?.authorName || 'School Administrator'}
              </Text>
            </View>

            {/* Content Body */}
            <ScrollView style={styles.announcementBodyScroll} showsVerticalScrollIndicator={false}>
              <Text style={[styles.announcementModalBody, { color: colors.textSecondary }]}>
                {announcementModalItem?.content}
              </Text>
            </ScrollView>

            {/* Actions */}
            <View style={styles.announcementModalActions}>
              <TouchableOpacity
                style={[styles.announcementViewAllBtn, { backgroundColor: colors.primary }]}
                onPress={handleOpenNotificationFromModal}
                activeOpacity={0.85}
              >
                <Text style={styles.announcementViewAllText}>View All Announcements</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.announcementDismissBtn, { borderColor: colors.border }]}
                onPress={handleDismissModal}
                activeOpacity={0.7}
              >
                <Text style={[styles.announcementDismissText, { color: colors.textSecondary }]}>Dismiss</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  container: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#D1FAE5', // Light mint
    borderWidth: 2,
    borderColor: '#127A71',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#127A71',
  },
  greeting: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  subGreeting: {
    fontSize: 14,
    color: '#6B7280',
  },
  notificationBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  highlightCard: {
    backgroundColor: '#E0F2F1', // Light teal
    borderRadius: 20,
    padding: 20,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: '#127A71',
  },
  highlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  highlightIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#127A71',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  highlightTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  highlightSub: {
    fontSize: 14,
    color: '#4B5563',
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  progressValue: {
    fontSize: 14,
    color: '#127A71',
    fontWeight: '700',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
    marginBottom: 20,
  },
  progressBarFill: {
    height: 8,
    backgroundColor: '#127A71',
    borderRadius: 4,
  },
  continueBtn: {
    backgroundColor: '#127A71',
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  continueBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1A1A1A',
    marginBottom: 16,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '700',
    color: '#127A71',
  },
  overallCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 32,
  },
  circularProgressContainer: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  circularProgressOuter: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 8,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'absolute',
  },
  arcRight: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 8,
    borderColor: '#127A71',
    borderLeftColor: 'transparent',
    borderBottomColor: 'transparent',
    transform: [{ rotate: '45deg' }],
    position: 'absolute',
  },
  circularProgressInner: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circularProgressText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  overallText: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
  },
  smallProgressBarBg: {
    width: '60%',
    height: 6,
    backgroundColor: '#F3F4F6',
    borderRadius: 3,
  },
  smallProgressBarFill: {
    height: 6,
    backgroundColor: '#127A71',
    borderRadius: 3,
  },
  subjectsScroll: {
    marginLeft: -24,
    paddingLeft: 24,
    marginBottom: 32,
  },
  subjectCard: {
    width: 130,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 16,
    marginRight: 12,
  },
  subjectIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  subjectName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  subjectCount: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 12,
  },
  tinyProgressBarBg: {
    height: 4,
    backgroundColor: '#F3F4F6',
    borderRadius: 2,
  },
  tinyProgressBarFill: {
    height: 4,
    backgroundColor: '#127A71',
    borderRadius: 2,
  },
  currentCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 32,
  },
  currentSubject: {
    fontSize: 12,
    fontWeight: '700',
    color: '#127A71',
    marginBottom: 4,
  },
  currentTopic: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  inProgressBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  inProgressDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D97706',
    marginRight: 6,
  },
  inProgressText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D97706',
  },
  activityCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  activityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activityIconCompleted: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityIconProgress: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  activityStatusCompleted: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10B981',
  },
  activityStatusProgress: {
    fontSize: 14,
    fontWeight: '600',
    color: '#127A71',
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '600',
  },
  emptySubjectsBox: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  emptySubjectsText: {
    marginTop: 8,
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
  },
  emptyActivityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActivityText: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  announcementModalCard: {
    width: '100%',
    maxHeight: '80%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  announcementModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  announcementIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  announcementMetaBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  announcementAudienceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  announcementAudienceText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  announcementModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 24,
    marginBottom: 6,
  },
  announcementAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
  },
  announcementAuthorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  announcementBodyScroll: {
    maxHeight: 200,
    marginVertical: 8,
  },
  announcementModalBody: {
    fontSize: 14,
    lineHeight: 22,
  },
  announcementModalActions: {
    gap: 8,
    marginTop: 16,
  },
  announcementViewAllBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  announcementViewAllText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  announcementDismissBtn: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  announcementDismissText: {
    fontSize: 14,
    fontWeight: '600',
  },
  dropdownCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  dropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dropdownTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  dropdownCloseBtn: {
    padding: 4,
  },
  dropdownSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 10,
  },
  dropdownItemText: {
    fontSize: 15,
  },
  subscribedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  subscribedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  addNewClassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    marginTop: 12,
  },
  addNewClassText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
