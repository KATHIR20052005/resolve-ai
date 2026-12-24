import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  reload,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured, testConnection } from '../services/firebase.js';
import { ensureUserWorkspace, updateUserProfileAndMember } from '../services/helpdeskService.js';
import { BOOTSTRAPPED_ADMIN_EMAIL, DEFAULT_ORG_ID } from '../constants/helpdesk.js';
import { friendlyAuthError, resolveTrustedRole } from '../utils/authErrors.js';

const DEMO_USERS = {
  admin: {
    uid: 'demo-admin',
    displayName: 'Maya Patel',
    email: 'maya.patel@demo.internal',
    role: 'admin',
    orgId: 'demo-org',
    department: 'IT Support',
    jobTitle: 'IT Operations Manager',
    emailVerified: true,
    isDemo: true,
  },
  engineer: {
    uid: 'demo-eng-1',
    displayName: 'Daniel Brooks',
    email: 'daniel.brooks@demo.internal',
    role: 'engineer',
    orgId: 'demo-org',
    department: 'IT Support',
    jobTitle: 'Senior Network Engineer',
    emailVerified: true,
    isDemo: true,
  },
  employee: {
    uid: 'demo-emp-1',
    displayName: 'Priya Nair',
    email: 'priya.nair@demo.internal',
    role: 'employee',
    orgId: 'demo-org',
    department: 'Finance',
    jobTitle: 'Senior Financial Analyst',
    emailVerified: true,
    isDemo: true,
  },
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authReady, setAuthReady] = useState(false);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [membership, setMembership] = useState(null);
  const [orgId, setOrgId] = useState(DEFAULT_ORG_ID);
  const [demoRole, setDemoRole] = useState(null);
  const [authError, setAuthError] = useState('');
  const pendingDisplayNameRef = useRef('');
  const disabledBlockedRef = useRef(false);

  const initWorkspace = useCallback(async (fbUser) => {
    const nameOverride = pendingDisplayNameRef.current;
    pendingDisplayNameRef.current = '';
    setWorkspaceLoading(true);
    try {
      const { profile, member, orgId: resolvedOrg } = await ensureUserWorkspace(fbUser, {
        displayNameOverride: nameOverride,
      });

      const emailLower = (fbUser.email || '').toLowerCase();
      const isBootAdmin = emailLower === BOOTSTRAPPED_ADMIN_EMAIL && Boolean(fbUser.emailVerified);
      if (!isBootAdmin && (member?.active === false || profile?.active === false)) {
        disabledBlockedRef.current = true;
        setUserProfile(null);
        setMembership(null);
        setAuthError(friendlyAuthError({ code: 'auth/user-disabled' }));
        await signOut(auth).catch(() => {});
        return;
      }

      const tokenResult = await fbUser.getIdTokenResult().catch(() => null);
      const claimRole = tokenResult?.claims?.role;
      const trustedRole = isBootAdmin
        ? 'admin'
        : resolveTrustedRole({ memberRole: member?.role, claimRole });

      disabledBlockedRef.current = false;
      setOrgId(resolvedOrg);
      setMembership(member || null);
      setUserProfile({
        ...profile,
        role: trustedRole,
        department: member?.department || profile?.department || 'Operations',
        jobTitle: member?.jobTitle || profile?.jobTitle || '',
        teamId: member?.teamId || '',
        availability: member?.availability || 'Available',
        active: member?.active !== false,
        emailVerified: fbUser.emailVerified,
        photoURL: fbUser.photoURL || profile?.photoURL || '',
        isDemo: false,
      });
      setAuthError('');
    } catch (err) {
      setMembership(null);
      setAuthError(
        err?.code === 'auth/user-disabled'
          ? friendlyAuthError(err)
          : friendlyAuthError({ code: 'auth/missing-membership' })
      );
      setUserProfile({
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: nameOverride || fbUser.displayName || 'User',
        role: 'employee',
        orgId: DEFAULT_ORG_ID,
        active: true,
        emailVerified: fbUser.emailVerified,
        isDemo: false,
      });
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  const retryWorkspaceInit = useCallback(async () => {
    if (auth.currentUser) {
      await initWorkspace(auth.currentUser);
    }
  }, [initWorkspace]);

  useEffect(() => {
    testConnection();
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        setDemoRole(null);
        await initWorkspace(fbUser);
      } else {
        setUserProfile(null);
        setMembership(null);
        setWorkspaceLoading(false);
        if (!disabledBlockedRef.current) {
          setAuthError('');
        }
      }
      setAuthReady(true);
    });
    return unsub;
  }, [initWorkspace]);

  const applyPersistence = useCallback(async (rememberMe = true) => {
    await setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence
    );
  }, []);

  const signInWithGoogle = useCallback(async ({ rememberMe = true } = {}) => {
    disabledBlockedRef.current = false;
    setAuthError('');
    await applyPersistence(rememberMe);
    await signInWithPopup(auth, googleProvider);
  }, [applyPersistence]);

  const loginWithEmail = useCallback(async (email, password, { rememberMe = true } = {}) => {
    disabledBlockedRef.current = false;
    setAuthError('');
    await applyPersistence(rememberMe);
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, [applyPersistence]);

  const registerWithEmail = useCallback(async ({ name, email, password }) => {
    disabledBlockedRef.current = false;
    setAuthError('');
    const trimmedName = (name || '').trim();
    pendingDisplayNameRef.current = trimmedName;
    try {
      await applyPersistence(true);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (trimmedName) {
        await updateProfile(cred.user, { displayName: trimmedName }).catch(() => {});
      }
      await sendEmailVerification(cred.user).catch(() => {});
      return cred.user;
    } catch (err) {
      pendingDisplayNameRef.current = '';
      throw err;
    }
  }, [applyPersistence]);

  const resetPassword = useCallback(async (email) => {
    const trimmed = String(email || '').trim();
    if (!trimmed) {
      throw { code: 'auth/missing-email' };
    }
    setAuthError('');
    await sendPasswordResetEmail(auth, trimmed);
  }, []);

  const resendVerification = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const verified = Boolean(auth.currentUser.emailVerified);
    setUserProfile((prev) => (prev ? { ...prev, emailVerified: verified } : prev));
    if (verified) {
      await auth.currentUser.getIdToken(true).catch(() => {});
    }
    return verified;
  }, []);

  const updateOwnProfile = useCallback(async ({ displayName, department, jobTitle, availability }) => {
    const cleanName = String(displayName || '').trim();
    if (!cleanName) {
      throw new Error('Display name cannot be empty.');
    }
    if (demoRole) {
      setDemoRole((prev) => prev);
      return;
    }
    if (!auth.currentUser) {
      throw { code: 'auth/user-token-expired' };
    }
    const updated = await updateUserProfileAndMember({
      orgId,
      uid: auth.currentUser.uid,
      updates: { displayName: cleanName, department, jobTitle, availability },
    });
    await updateProfile(auth.currentUser, { displayName: cleanName }).catch(() => {});
    setUserProfile((prev) => (prev ? { ...prev, ...updated } : prev));
    setMembership((prev) => (prev ? { ...prev, ...updated } : prev));
    return updated;
  }, [demoRole, orgId]);

  const enterDemoMode = useCallback((role = 'admin') => {
    setAuthError('');
    setDemoRole(DEMO_USERS[role] ? role : 'admin');
  }, []);

  const switchDemoRole = useCallback((role) => {
    if (DEMO_USERS[role]) {
      setDemoRole(role);
    }
  }, []);

  const logout = useCallback(async () => {
    disabledBlockedRef.current = false;
    pendingDisplayNameRef.current = '';
    setAuthError('');
    if (demoRole) {
      setDemoRole(null);
      return;
    }
    setUserProfile(null);
    setMembership(null);
    await signOut(auth);
  }, [demoRole]);

  const currentUser = demoRole ? DEMO_USERS[demoRole] : userProfile;
  const isDemoMode = Boolean(demoRole);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        workspaceLoading,
        firebaseUser,
        user: currentUser,
        membership: isDemoMode ? null : membership,
        orgId: isDemoMode ? 'demo-org' : orgId,
        isDemoMode,
        authError,
        setAuthError,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        resendVerification,
        refreshVerificationStatus,
        updateOwnProfile,
        enterDemoMode,
        switchDemoRole,
        retryWorkspaceInit,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
