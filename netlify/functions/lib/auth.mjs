import { jwtVerify, SignJWT } from 'jose';
import { ObjectId } from 'mongodb';
import { HttpError } from './errors.mjs';

function getSigningKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret || new TextEncoder().encode(secret).length < 32) {
    throw new HttpError(503, 'Authentication is not configured for this deployment.');
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(userId) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId.toString())
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSigningKey());
}

export async function requireUserId(request) {
  const cookies = request.headers.get('cookie') || '';
  const match = cookies.match(/(?:^|;\s*)pockit_session=([^;]+)/);
  if (!match) throw new HttpError(401, 'Sign in to continue.');

  const key = getSigningKey();
  try {
    const { payload } = await jwtVerify(match[1], key, {
      algorithms: ['HS256'],
    });
    if (typeof payload.sub !== 'string' || !ObjectId.isValid(payload.sub)) {
      throw new Error('Invalid session subject');
    }
    return new ObjectId(payload.sub);
  } catch {
    throw new HttpError(401, 'Your session is invalid or has expired. Please sign in again.');
  }
}
