import { SafeAreaView } from 'react-native-safe-area-context';
import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import PrimaryButton from '@/components/ui/PrimaryButton';
import { useClass } from '@/store/ClassContext';
import { storageService, LearningContextData } from '@/services/storage.service';

export default function PaymentSuccessScreen() {
  const params = useLocalSearchParams<{
    reference?: string;
    packageName?: string;
    academicSession?: string;
    amount?: string;
    classLevel?: string;
    topicId?: string;
    topicTitle?: string;
    subjectId?: string;
    subjectName?: string;
  }>();

  const { selectedClass, refreshClassStatus } = useClass();
  const currentClass = params.classLevel || selectedClass || 'JSS 1';
  const [savedContext, setSavedContext] = React.useState<LearningContextData | null>(null);

  const packageName = params.packageName || 'Annual All-Classes Learning Plan';
  const academicSession = params.academicSession || '2026/2027';
  const amountPaid = params.amount || '₦25,000';
  const reference = params.reference || `KSM-${Math.floor(10000000 + Math.random() * 90000000)}`;

  React.useEffect(() => {
    refreshClassStatus().catch(() => { });
    storageService
      .getLastLearningContext()
      .then((ctx) => {
        if (ctx) setSavedContext(ctx);
      })
      .catch(() => { });
  }, []);

  const handleContinueLearning = async () => {
    const ctx = savedContext || (await storageService.getLastLearningContext().catch(() => null));
    const targetTopicId = params.topicId || ctx?.topicId;
    const targetTopicTitle = params.topicTitle || ctx?.topicTitle;
    const targetSubjectId = params.subjectId || ctx?.subjectId;
    const targetSubjectName = params.subjectName || ctx?.subjectName;

    // Navigate back to the lessons list page (/topic-details) of the particular subject they were in before payment
    if (targetTopicId) {
      router.replace({
        pathname: '/topic-details',
        params: {
          topicId: targetTopicId,
          topicTitle: targetTopicTitle || 'Topic Details',
          subjectName: targetSubjectName || 'Subject',
          subjectId: targetSubjectId,
        },
      });
      return;
    }

    if (targetSubjectId) {
      router.replace({
        pathname: '/subject-details',
        params: {
          id: targetSubjectId,
          name: targetSubjectName || 'Subject Curriculum',
        },
      });
      return;
    }

    router.replace('/(tabs)/subjects');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              handleContinueLearning();
            }
          }}
        >
          <Ionicons name="arrow-back" size={24} color="#1A1A1A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Subscription Confirmation</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Success Icon */}
        <View style={styles.statusContainer}>
          <View style={styles.successIconCircle}>
            <Ionicons name="checkmark" size={44} color="#10B981" />
          </View>

          <Text style={styles.title}>Subscription Verified!</Text>
          <Text style={styles.subtitle}>
            Your annual Paystack payment ({packageName}) has been verified. You now have full 1-year access to ALL classes, subjects, lessons, and quizzes — switch freely between classes anytime!
          </Text>
        </View>

        {/* Receipt Card */}
        <View style={styles.receiptCard}>
          <View style={styles.receiptHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.receiptTitle}>{packageName}</Text>
              <Text style={styles.receiptSubtitle}>{academicSession} Academic Session</Text>
            </View>
            <View style={styles.activePill}>
              <Text style={styles.activePillText}>Verified & Active</Text>
            </View>
          </View>

          <View style={styles.separator} />

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Unlocked Coverage</Text>
            <Text style={styles.detailValue}>All Classes (Primary 1 – SS 3)</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Validity</Text>
            <Text style={styles.detailValue}>1 Full Year (Annual)</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Amount paid</Text>
            <Text style={styles.detailValue}>{amountPaid}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Payment Method</Text>
            <View style={styles.badgeRow}>
              <Ionicons name="card-outline" size={14} color="#0D9488" style={{ marginRight: 4 }} />
              <Text style={styles.badgeText}>Paystack</Text>
            </View>
          </View>

          {/* <View style={[styles.detailRow, styles.refDetailRow]}>
            <Text style={styles.detailLabel}>Paystack Reference</Text>
            <View style={styles.refContainer}>
              <Text
                style={styles.refValue}
                selectable={true}
                numberOfLines={2}
                ellipsizeMode="middle"
              >
                {reference}
              </Text>
            </View>
          </View> */}
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <PrimaryButton title="Continue Learning" onPress={handleContinueLearning} />
        <Text style={styles.footerText}>A payment receipt has been sent to your email.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  backButton: {
    padding: 8,
    marginRight: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#1A1A1A',
  },
  container: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    alignItems: 'center',
  },
  statusContainer: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 32,
  },
  successIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#D1FAE5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: '#1A1A1A',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 16,
  },
  receiptCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 24,
    padding: 24,
  },
  receiptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  receiptTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  receiptSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  activePill: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  activePillText: {
    color: '#059669',
    fontSize: 12,
    fontWeight: '700',
  },
  separator: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 18,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    gap: 12,
  },
  refDetailRow: {
    alignItems: 'flex-start',
    marginTop: 2,
    marginBottom: 6,
  },
  detailLabel: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
    flexShrink: 0,
  },
  detailValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1A1A1A',
    textAlign: 'right',
    flexShrink: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0D9488',
  },
  refContainer: {
    flex: 1,
    alignItems: 'flex-end',
    justifyContent: 'center',
    maxWidth: '65%',
  },
  refValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'right',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    overflow: 'hidden',
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 32,
    paddingTop: 16,
  },
  footerText: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 16,
  },
});
