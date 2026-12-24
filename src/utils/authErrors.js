import { validateEmail } from './validation.js';

export const ALLOWED_ROLES = ['employee', 'engineer', 'admin'];

/**
 * Maps Firebase Auth error codes into safe, plain-language user messages.
 * Never exposes raw auth metadata, tokens, user IDs, or email addresses.
 */
export function friendlyAuthError(err) {
  const code = String(err?.code || '').toLowerCase();

  switch (code) {
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for sign-in. Add this domain (for example, resolveaidesk.netlify.app) in Firebase Console under Authentication > Settings > Authorized domains.';
    case 'auth/unauthorized-continue-uri':
    case 'auth/invalid-continue-uri':
    case 'auth/missing-continue-uri':
      return 'The redirect URL for this authentication action is not authorized. Contact your IT administrator.';
    case 'auth/invalid-api-key':
      return 'Firebase authentication configuration is invalid. Contact your IT administrator.';
    case 'auth/configuration-not-found':
      return 'Authentication is not fully configured for this Firebase project. Contact your IT administrator.';
    case 'auth/admin-restricted-operation':
      return 'This sign-in operation is restricted by your organization settings.';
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
    case 'auth/missing-password':
      return 'Please enter your password.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact your IT administrator.';
    case 'auth/user-token-expired':
    case 'auth/requires-recent-login':
      return 'Your session has expired. Please sign in again to continue.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/quota-exceeded':
      return 'Authentication quota temporarily exceeded. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    case 'auth/internal-error':
      return 'Authentication service encountered a temporary error. Please try again.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage is unavailable or blocked. Enable cookies and site storage to sign in.';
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
 * Returns both a summary `error` string and per-field `fieldErrors` for inline display.
 */
export function validateAuthForm({ mode, name = '', email = '', password = '', confirmPassword = '' }) {
  const fieldErrors = {
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  };

  const trimmedEmail = String(email || '').trim();
  if (!trimmedEmail) {
    fieldErrors.email = 'Work email is required.';
  } else if (!validateEmail(trimmedEmail)) {
    fieldErrors.email = 'Please enter a valid work email address.';
  }

  if (mode === 'reset') {
    const firstError = fieldErrors.email;
    return { valid: !firstError, error: firstError, fieldErrors };
  }

  if (mode === 'register') {
    const trimmedName = String(name || '').trim();
    if (!trimmedName) {
      fieldErrors.name = 'Full name is required.';
    } else if (trimmedName.length < 2) {
      fieldErrors.name = 'Please enter your full name (at least 2 characters).';
    } else if (trimmedName.length > 120) {
      fieldErrors.name = 'Full name must be 120 characters or fewer.';
    }
  }

  if (!password) {
    fieldErrors.password = 'Password is required.';
  } else if (password.length < 6) {
    fieldErrors.password = 'Password must be at least 6 characters long.';
  }

  if (mode === 'register') {
    if (!confirmPassword) {
      fieldErrors.confirmPassword = 'Please confirm your password.';
    } else if (password && password !== confirmPassword) {
      fieldErrors.confirmPassword = 'Password and confirm password do not match.';
    }
  }

  const firstError =
    fieldErrors.name ||
    fieldErrors.email ||
    fieldErrors.password ||
    fieldErrors.confirmPassword ||
    '';

  return { valid: !firstError, error: firstError, fieldErrors };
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
