import { OAuth2Client } from 'google-auth-library';

const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
let client = null;

export function isGoogleConfigured() {
  return Boolean(clientId);
}

/** The client ID is public by design (it ships to the browser). */
export function getGoogleClientId() {
  return clientId;
}

function authError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

/**
 * Validates a Google ID token (the `credential` returned by Google Identity
 * Services). The signature and audience are checked against Google's keys, so a
 * forged token cannot create an account.
 */
export async function verifyGoogleCredential(credential) {
  if (!isGoogleConfigured()) {
    throw authError('Google sign-in is not configured on this server.', 503);
  }

  if (!client) client = new OAuth2Client(clientId);

  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
    payload = ticket.getPayload();
  } catch {
    throw authError('Google sign-in failed. Please try again.', 401);
  }

  if (!payload?.sub || !payload.email) {
    throw authError('Google did not return an email address.', 401);
  }

  if (payload.email_verified !== true) {
    throw authError('Your Google email address is not verified.', 403);
  }

  return {
    googleId: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: (payload.name || '').trim().slice(0, 80),
  };
}
