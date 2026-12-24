/**
 * Converts Firebase/Firestore/API errors into safe, plain-language user messages.
 * Never exposes raw JSON payloads, auth metadata, user IDs, or email addresses.
 */

const PERMISSION_MESSAGE =
  'You do not have permission to perform this action. Confirm you are signed in with an active organization account, or contact your IT administrator.';

const UNAUTH_MESSAGE =
  'Your session has expired or you are not signed in. Please sign in again and retry.';

const OFFLINE_MESSAGE =
  'Unable to reach the service right now. Check your internet connection and try again.';

const QUOTA_MESSAGE =
  'Daily service quota has been reached. Please try again later or contact your IT administrator.';

const DEFAULT_FALLBACK = 'Something went wrong while saving your request. Please try again.';

export function looksLikeRawJsonOrSensitive(text) {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) return true;
  if (/"authInfo"|"operationType"|"userId"|"providerInfo"/.test(trimmed)) return true;
  return false;
}

export function getFriendlyFirestoreMessage(error, operationType = '') {
  const code = String(error?.code || '').toLowerCase();
  const raw = String(error?.message || error || '').toLowerCase();

  if (
    code === 'permission-denied' ||
    raw.includes('missing or insufficient permissions') ||
    raw.includes('permission-denied')
  ) {
    if (operationType === 'create') {
      return 'Unable to create this record due to missing permissions. Please refresh your session or confirm your organization membership is active.';
    }
    if (operationType === 'update' || operationType === 'write') {
      return 'Unable to save changes due to missing permissions. Please verify your account role and try again.';
    }
    if (operationType === 'delete') {
      return 'You do not have permission to delete this item.';
    }
    return PERMISSION_MESSAGE;
  }

  if (code === 'unauthenticated' || raw.includes('unauthenticated')) {
    return UNAUTH_MESSAGE;
  }

  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    raw.includes('client is offline') ||
    raw.includes('network error')
  ) {
    return OFFLINE_MESSAGE;
  }

  if (code === 'resource-exhausted' || raw.includes('quota exceeded')) {
    return QUOTA_MESSAGE;
  }

  if (code === 'not-found') {
    return 'The requested record could not be found. It may have been moved or removed.';
  }

  if (code === 'already-exists') {
    return 'This record already exists. Please refresh the page and try again.';
  }

  if (code === 'failed-precondition') {
    return 'This action could not be completed because the workspace is not ready yet. Please refresh and retry.';
  }

  return DEFAULT_FALLBACK;
}

export function getUserFriendlyError(err, fallback = DEFAULT_FALLBACK) {
  if (!err) return fallback;
  if (typeof err === 'string') {
    if (looksLikeRawJsonOrSensitive(err)) {
      return getFriendlyFirestoreMessage({ message: err });
    }
    return err.slice(0, 220);
  }
  if (err.userMessage && !looksLikeRawJsonOrSensitive(err.userMessage)) {
    return err.userMessage;
  }
  const msg = String(err.message || '');
  if (
    looksLikeRawJsonOrSensitive(msg) ||
    /missing or insufficient permissions|permission-denied|permission denied|insufficient permissions/i.test(msg)
  ) {
    return getFriendlyFirestoreMessage(err);
  }
  if (!msg) return fallback;
  return msg.slice(0, 220);
}
