import React, { createContext, useContext, useEffect, useState } from 'react';
import { classService, SchoolClass } from '../services/class.service';
import { storageService } from '../services/storage.service';
import { useAuth } from './AuthContext';

export const FALLBACK_CLASSES: SchoolClass[] = [
  { _id: '1', name: 'Primary 1', code: 'primary-1', category: 'Primary', order: 1, isActive: true },
  { _id: '2', name: 'Primary 2', code: 'primary-2', category: 'Primary', order: 2, isActive: true },
  { _id: '3', name: 'Primary 3', code: 'primary-3', category: 'Primary', order: 3, isActive: true },
  { _id: '4', name: 'Primary 4', code: 'primary-4', category: 'Primary', order: 4, isActive: true },
  { _id: '5', name: 'Primary 5', code: 'primary-5', category: 'Primary', order: 5, isActive: true },
  { _id: '6', name: 'Primary 6', code: 'primary-6', category: 'Primary', order: 6, isActive: true },
  { _id: '7', name: 'JSS 1', code: 'jss-1', category: 'Junior Secondary', order: 7, isActive: true },
  { _id: '8', name: 'JSS 2', code: 'jss-2', category: 'Junior Secondary', order: 8, isActive: true },
  { _id: '9', name: 'JSS 3', code: 'jss-3', category: 'Junior Secondary', order: 9, isActive: true },
  { _id: '10', name: 'SS 1', code: 'ss-1', category: 'Senior Secondary', order: 10, isActive: true },
  { _id: '11', name: 'SS 2', code: 'ss-2', category: 'Senior Secondary', order: 11, isActive: true },
  { _id: '12', name: 'SS 3', code: 'ss-3', category: 'Senior Secondary', order: 12, isActive: true },
];

interface ClassContextType {
  classes: SchoolClass[];
  selectedClass: string;
  paidClass: string | null;
  paidClasses: string[];
  hasActiveSubscription: boolean;
  isClassLocked: boolean;
  isCurrentClassSubscribed: boolean;
  isLoadingClasses: boolean;
  selectClass: (className: string) => Promise<void>;
  refreshClasses: () => Promise<void>;
  refreshClassStatus: () => Promise<void>;
}

const ClassContext = createContext<ClassContextType | undefined>(undefined);

export const ClassProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token, updateUserData } = useAuth();
  const [classes, setClasses] = useState<SchoolClass[]>(FALLBACK_CLASSES);
  const [selectedClass, setSelectedClassState] = useState<string>('JSS 1');
  const [paidClass, setPaidClass] = useState<string | null>(null);
  const [paidClasses, setPaidClasses] = useState<string[]>([]);
  const [hasActiveSubscription, setHasActiveSubscription] = useState<boolean>(false);
  const [isClassLocked, setIsClassLocked] = useState<boolean>(false);
  const [isCurrentClassSubscribed, setIsCurrentClassSubscribed] = useState<boolean>(false);
  const [isLoadingClasses, setIsLoadingClasses] = useState<boolean>(true);

  const normalizeClass = (c: string) =>
    c.trim().toLowerCase().replace(/^sss\s+/, 'ss ');

  // Fetch classes from backend on mount
  const refreshClasses = async () => {
    try {
      setIsLoadingClasses(true);
      const data = await classService.getClasses();
      if (Array.isArray(data) && data.length > 0) {
        setClasses(data);
      }
    } catch (err) {
      console.warn('Could not load classes from backend, using fallback:', err);
    } finally {
      setIsLoadingClasses(false);
    }
  };

  const refreshClassStatus = async () => {
    if (!token) {
      setPaidClass(null);
      setPaidClasses([]);
      setHasActiveSubscription(false);
      setIsClassLocked(false);
      setIsCurrentClassSubscribed(false);
      return;
    }

    try {
      const status = await classService.getMyClassStatus();
      const activeSubExists = Boolean(
        status.hasActiveSubscription ||
          status.allClassesUnlocked ||
          status.activeSubscription ||
          (Array.isArray(status.paidClasses) && status.paidClasses.length > 0) ||
          status.paidClass
      );

      setHasActiveSubscription(activeSubExists);
      setPaidClass(activeSubExists ? (status.selectedClass || status.paidClass || 'All Classes') : null);
      const classesList = activeSubExists
        ? classes.map((c) => c.name)
        : [];
      setPaidClasses(classesList);
      setIsClassLocked(false);

      // Check saved class in local storage first to respect user's active session switch
      const saved = await storageService.getSelectedClass();
      const effectiveSelected = saved || status.selectedClass || selectedClass;
      if (effectiveSelected) {
        setSelectedClassState(effectiveSelected);
      }

      // One annual payment unlocks ALL classes
      setIsCurrentClassSubscribed(activeSubExists);
    } catch (err) {
      console.warn('Failed to fetch class lock status:', err);
    }
  };

  useEffect(() => {
    refreshClasses();
  }, []);

  // Restore selected class & check subscription status when auth state changes
  useEffect(() => {
    const syncClassState = async () => {
      // 1. Check local storage first (user's explicit selection)
      const saved = await storageService.getSelectedClass();
      if (saved) {
        setSelectedClassState(saved);
      } else if (user?.class) {
        setSelectedClassState(user.class);
      }

      // 2. If authenticated, fetch subscription class status
      await refreshClassStatus();
    };

    syncClassState();
  }, [user?.class, token]);

  const selectClass = async (className: string) => {
    const trimmed = className.trim();

    // Update local state and storage
    setSelectedClassState(trimmed);
    await storageService.setSelectedClass(trimmed);
    setIsCurrentClassSubscribed(hasActiveSubscription);

    // If authenticated, sync with backend
    if (token) {
      try {
        await classService.selectClass(trimmed);
        updateUserData({ class: trimmed });
        await refreshClassStatus();
      } catch (err: any) {
        throw err;
      }
    }
  };

  return (
    <ClassContext.Provider
      value={{
        classes,
        selectedClass,
        paidClass,
        paidClasses,
        hasActiveSubscription,
        isClassLocked,
        isCurrentClassSubscribed,
        isLoadingClasses,
        selectClass,
        refreshClasses,
        refreshClassStatus,
      }}
    >
      {children}
    </ClassContext.Provider>
  );
};

export const useClass = () => {
  const context = useContext(ClassContext);
  if (!context) {
    throw new Error('useClass must be used within a ClassProvider');
  }
  return context;
};
