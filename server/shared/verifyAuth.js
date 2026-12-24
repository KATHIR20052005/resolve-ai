import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

let cachedCerts = null;
let certsExpiresAt = 0;

function getProjectId() {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID;
  if (process.env.VITE_FIREBASE_PROJECT_ID) return process.env.VITE_FIREBASE_PROJECT_ID;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (cfg.projectId) return cfg.projectId;
    }
  } catch {
    // ignore
  }
  return '';
}

async function fetchGoogleCerts() {
  const now = Date.now();
  if (cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase public signing certificates.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = await res.json();
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4;
  const full = pad ? padded + '='.repeat(4 - pad) : padded;
  return Buffer.from(full, 'base64');
}

/**
 * Verifies a Firebase ID token RS256 JWT against Google's public x509 certs.
 * Requires no IAM permissions or private service account keys.
 */
export async function verifyFirebaseIdToken(authHeader) {
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return { valid: false, status: 401, error: 'Sign in with your organization account to use Resolve AI.' };
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    return { valid: false, status: 401, error: 'Invalid authentication token format.' };
  }

  const projectId = getProjectId();
  if (!projectId) {
    return { valid: false, status: 500, error: 'Firebase project ID is not configured on the server.' };
  }

  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8'));

    if (header.alg !== 'RS256' || !header.kid) {
      return { valid: false, status: 401, error: 'Unsupported token algorithm or key.' };
    }

    let certs = await fetchGoogleCerts();
    let cert = certs[header.kid];
    if (!cert) {
      cachedCerts = null;
      certsExpiresAt = 0;
      certs = await fetchGoogleCerts();
      cert = certs[header.kid];
    }
    if (!cert) {
      return { valid: false, status: 401, error: 'Token signing key not recognized.' };
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signatureOk = verifier.verify(cert, base64UrlDecode(parts[2]));
    if (!signatureOk) {
      return { valid: false, status: 401, error: 'Token signature verification failed.' };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < nowSec) {
      return { valid: false, status: 401, error: 'Session expired. Please sign in again.' };
    }
    if (payload.aud !== projectId) {
      return { valid: false, status: 401, error: 'Token audience mismatch.' };
    }
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
      return { valid: false, status: 401, error: 'Token issuer mismatch.' };
    }
    if (!payload.sub || typeof payload.sub !== 'string') {
      return { valid: false, status: 401, error: 'Token missing subject.' };
    }

    const validRoles = ['employee', 'engineer', 'admin'];
    const claimRole = validRoles.includes(payload.role) ? payload.role : undefined;

    return {
      valid: true,
      user: {
        uid: payload.sub,
        email: payload.email || '',
        emailVerified: Boolean(payload.email_verified),
        name: payload.name || '',
        ...(claimRole ? { role: claimRole } : {}),
      },
    };
  } catch {
    return {
      valid: false,
      status: 401,
      error: 'Unable to verify authentication token. Please sign in again.',
    };
  }
}
