import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { BRAND_ASSETS } from '../data/syltourData';
import { ApprovalStatus, UserProfile, UserRole } from '../types/syltour';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const ADMIN_BOOTSTRAP_EMAIL = 'hmemonef2003@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function getFriendlyAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address (for example, name@example.com).';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'The email or password you entered does not match our records. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in or resetting your password.';
    case 'auth/weak-password':
      return 'Your password needs at least 8 characters including uppercase, lowercase, a number, and a symbol.';
    case 'auth/too-many-requests':
      return 'Too many attempts in a short time. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network connection lost. Please check your internet connection and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled before finishing. Please try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in window. Please allow popups for this site and retry.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Domain "${host}" is not yet authorized in Firebase Authentication. Add "${host}" under Firebase Console > Authentication > Settings > Authorized domains, or sign up with Email & Password.`;
    }
    case 'auth/account-exists-with-different-credential':
      return 'An account with this email already exists with a different sign-in method. Please sign in using your original method.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not yet enabled in the Firebase Console for this project. Enable Email/Password or Google under Authentication > Sign-in method.';
    case 'auth/user-disabled':
      return 'This account has been suspended. Please contact SylTour support.';
    case 'auth/internal-error':
      return 'Firebase authentication encountered an internal error. Please try Email & Password sign-in or refresh the page.';
    default:
      if (error instanceof Error) {
        if (error.message.includes('offline')) {
          return 'Unable to reach SylTour authentication servers right now. Please check your connection.';
        }
        if (error.message.includes('permission-denied') || error.message.includes('PERMISSION_DENIED')) {
          return 'Your account signed in, but Firestore profile permissions rejected the request. Please verify your email and retry.';
        }
        if (code) {
          return `Authentication could not be completed (${code}). Please try again or use Email & Password sign-in.`;
        }
        try {
          const parsed = JSON.parse(error.message) as { error?: string; path?: string };
          if (parsed && parsed.error) {
            return `Account profile sync failed (${parsed.path || 'firestore'}): ${parsed.error}`;
          }
        } catch {
          // Not JSON error info
        }
        if (error.message) {
          return `Sign-in error: ${error.message}`;
        }
      }
      return 'We could not complete your request right now. Please review your details and try again.';
  }
}

export type SelectableRole = 'tourist' | 'hotel_manager' | 'tour_guide';

interface StoredUserDoc {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  avatar: string;
  role: UserRole;
  approvalStatus: ApprovalStatus;
  authProvider: 'password' | 'google';
}

function deriveRoleDefaults(requestedRole: SelectableRole): {
  role: UserRole;
  approvalStatus: ApprovalStatus;
} {
  if (requestedRole === 'hotel_manager' || requestedRole === 'tour_guide') {
    return { role: requestedRole, approvalStatus: 'pending' };
  }
  return { role: 'tourist', approvalStatus: 'approved' };
}

let activeAuthProfileHint: {
  fullName?: string;
  phone?: string;
  requestedRole?: SelectableRole;
  authProvider?: 'password' | 'google';
} | null = null;

const inFlightProfileRequests = new Map<string, Promise<UserProfile>>();

function mapStoredUserToProfile(
  data: StoredUserDoc,
  firebaseUser: User,
  isTrustedAdmin: boolean
): UserProfile {
  return {
    uid: data.uid || firebaseUser.uid,
    name: data.fullName || firebaseUser.displayName || 'SylTour Explorer',
    email: data.email || firebaseUser.email || '',
    phone: data.phone || '',
    avatar: data.avatar || firebaseUser.photoURL || BRAND_ASSETS.defaultAvatar,
    role: isTrustedAdmin ? 'admin' : data.role || 'tourist',
    approvalStatus: isTrustedAdmin ? 'approved' : data.approvalStatus || 'approved',
    emailVerified: Boolean(firebaseUser.emailVerified),
    authProvider: data.authProvider || 'password',
  };
}

export async function fetchOrCreateUserProfile(
  firebaseUser: User,
  overrides?: {
    fullName?: string;
    phone?: string;
    requestedRole?: SelectableRole;
    authProvider?: 'password' | 'google';
  }
): Promise<UserProfile> {
  const existingFlight = inFlightProfileRequests.get(firebaseUser.uid);
  if (existingFlight) {
    return existingFlight;
  }

  const effectiveOverrides = overrides ?? activeAuthProfileHint ?? undefined;

  const task = (async (): Promise<UserProfile> => {
    const userPath = `users/${firebaseUser.uid}`;
    const userRef = doc(db, 'users', firebaseUser.uid);

    let existingSnap;
    try {
      existingSnap = await getDoc(userRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }

    let isTrustedAdmin =
      Boolean(firebaseUser.emailVerified) && firebaseUser.email === ADMIN_BOOTSTRAP_EMAIL;

    if (!isTrustedAdmin && firebaseUser.emailVerified) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        if (adminSnap.exists()) {
          isTrustedAdmin = true;
        }
      } catch {
        // Non-admin users may receive permission denied when reading missing admin markers; treat as non-admin.
      }
    }

    if (existingSnap.exists()) {
      return mapStoredUserToProfile(
        existingSnap.data() as StoredUserDoc,
        firebaseUser,
        isTrustedAdmin
      );
    }

    const chosenRole = effectiveOverrides?.requestedRole || 'tourist';
    const { role, approvalStatus } = deriveRoleDefaults(chosenRole);
    const rawFullName =
      effectiveOverrides?.fullName?.trim() ||
      firebaseUser.displayName?.trim() ||
      (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'SylTour Explorer');
    const fullName = rawFullName.length >= 2 ? rawFullName : 'SylTour Explorer';
    const avatar = firebaseUser.photoURL || BRAND_ASSETS.defaultAvatar;
    const authProvider =
      effectiveOverrides?.authProvider ||
      (firebaseUser.providerData.some((p) => p.providerId === 'google.com') ? 'google' : 'password');

    const payload = {
      uid: firebaseUser.uid,
      fullName: fullName.slice(0, 100),
      email: (firebaseUser.email || '').slice(0, 160),
      phone: (effectiveOverrides?.phone || '').slice(0, 32),
      avatar: avatar.slice(0, 512),
      role,
      approvalStatus,
      authProvider,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, payload);
    } catch (err) {
      // If another listener already created the document concurrently, read and return it cleanly.
      try {
        const raceCheck = await getDoc(userRef);
        if (raceCheck.exists()) {
          return mapStoredUserToProfile(
            raceCheck.data() as StoredUserDoc,
            firebaseUser,
            isTrustedAdmin
          );
        }
      } catch {
        // Ignore secondary read failure and surface original error
      }
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }

    return {
      uid: firebaseUser.uid,
      name: payload.fullName,
      email: payload.email,
      phone: payload.phone,
      avatar: payload.avatar,
      role: isTrustedAdmin ? 'admin' : role,
      approvalStatus: isTrustedAdmin ? 'approved' : approvalStatus,
      emailVerified: Boolean(firebaseUser.emailVerified),
      authProvider,
    };
  })();

  inFlightProfileRequests.set(firebaseUser.uid, task);
  try {
    return await task;
  } finally {
    inFlightProfileRequests.delete(firebaseUser.uid);
  }
}

export async function loginWithEmail(
  email: string,
  password: string,
  rememberMe: boolean
): Promise<{ user: User; profile: UserProfile }> {
  await setPersistence(
    auth,
    rememberMe ? browserLocalPersistence : browserSessionPersistence
  );
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await fetchOrCreateUserProfile(cred.user, { authProvider: 'password' });
  return { user: cred.user, profile };
}

export async function registerWithEmail(params: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  requestedRole: SelectableRole;
}): Promise<{ user: User; profile: UserProfile }> {
  activeAuthProfileHint = {
    fullName: params.fullName.trim(),
    phone: params.phone.trim(),
    requestedRole: params.requestedRole,
    authProvider: 'password',
  };
  try {
    const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
    await updateProfile(cred.user, {
      displayName: params.fullName.trim(),
    });
    const profile = await fetchOrCreateUserProfile(cred.user, {
      fullName: params.fullName.trim(),
      phone: params.phone.trim(),
      requestedRole: params.requestedRole,
      authProvider: 'password',
    });
    await sendEmailVerification(cred.user);
    return { user: cred.user, profile };
  } finally {
    activeAuthProfileHint = null;
  }
}

export async function signInWithGoogle(
  requestedRole: SelectableRole = 'tourist'
): Promise<{ user: User; profile: UserProfile }> {
  activeAuthProfileHint = {
    requestedRole,
    authProvider: 'google',
  };
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const profile = await fetchOrCreateUserProfile(cred.user, {
      requestedRole,
      authProvider: 'google',
    });
    return { user: cred.user, profile };
  } finally {
    activeAuthProfileHint = null;
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('No active registration session found. Please sign in again.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function checkEmailVerified(): Promise<{
  verified: boolean;
  profile: UserProfile | null;
}> {
  if (!auth.currentUser) {
    return { verified: false, profile: null };
  }
  await auth.currentUser.reload();
  if (!auth.currentUser.emailVerified) {
    return { verified: false, profile: null };
  }
  const profile = await fetchOrCreateUserProfile(auth.currentUser);
  return { verified: true, profile };
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function fetchPendingPartnerAccounts(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), where('approvalStatus', '==', 'pending'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as StoredUserDoc;
      return {
        uid: data.uid,
        name: data.fullName,
        email: data.email,
        phone: data.phone,
        avatar: data.avatar || BRAND_ASSETS.defaultAvatar,
        role: data.role,
        approvalStatus: data.approvalStatus,
        emailVerified: true,
        authProvider: data.authProvider,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updatePartnerApproval(
  targetUid: string,
  approvalStatus: ApprovalStatus
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      approvalStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
