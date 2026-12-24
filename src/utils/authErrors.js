import { validateEmail } from './validation.js';

export const ALLOWED_ROLES = ['employee', 'engineer', 'admin'];

/**
 * Maps Firebase Auth error codes into safe, plain-language user messages.
 * Never exposes raw auth metadata, tokens, user IDs, or email addresses.
 */
export function friendlyAuthError(err) {
  const code = String(err?.code || '').toLowerCase();

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Console. Use "Continue with Google" or enable Email/Password under Authentication > Sign-in method.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please double-check and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists in Firebase Authentication. Sign in with this email (or Google), or reset your password.';
    case 'auth/account-exists-with-different-credential':
      return 'This email is already linked to another sign-in method. Use your original email/password or Google sign-in method.';
    case 'auth/invalid-email':
      return 'Please enter a valid work email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact your IT administrator.';
    case 'auth/user-token-expired':
    case 'auth/requires-recent-login':
      return 'Your session has expired. Please sign in again to continue.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled. Please try again.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Allow pop-ups for this site and try again.';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'This link is invalid or has expired. Please request a new password reset email.';
    case 'auth/missing-email':
      return 'Please enter your work email address.';
    default:
      if (code === 'permission-denied' || code === 'auth/missing-membership') {
        return 'Your organization membership could not be verified. Contact your IT administrator.';
      }
      return 'Unable to complete authentication right now. Please check your details and try again.';
  }
}

/**
 * Validates login, registration, and password reset inputs.
 */
export function validateAuthForm({ mode, name = '', email = '', password = '', confirmPassword = '' }) {
  if (!validateEmail(email)) {
    return { valid: false, error: 'Please enter a valid work email address.' };
  }
  if (mode === 'reset') {
    return { valid: true, error: '' };
  }
  if (mode === 'register') {
    const trimmedName = String(name || '').trim();
    if (trimmedName.length < 2) {
      return { valid: false, error: 'Please enter your full name (at least 2 characters).' };
    }
    if (trimmedName.length > 120) {
      return { valid: false, error: 'Full name must be 120 characters or fewer.' };
    }
  }
  if (!password || password.length < 6) {
    return { valid: false, error: 'Password must be at least 6 characters long.' };
  }
  if (mode === 'register' && password !== confirmPassword) {
    return { valid: false, error: 'Password and confirm password do not match.' };
  }
  return { valid: true, error: '' };
}

/**
 * Resolves the post-login landing route for a verified role.
 */
export function getHomeRouteForRole(role) {
  if (!ALLOWED_ROLES.includes(role)) return '/dashboard';
  return '/dashboard';
}

/**
 * Extracts a safe role value from trusted membership data or verified custom claims.
 * Defaults strictly to 'employee' when unrecognized.
 */
export function resolveTrustedRole({ memberRole, claimRole }) {
  if (ALLOWED_ROLES.includes(memberRole)) return memberRole;
  if (ALLOWED_ROLES.includes(claimRole)) return claimRole;
  return 'employee';
}
