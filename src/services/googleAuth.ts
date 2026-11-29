import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  signInWithPopup,
  reauthenticateWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  type User,
} from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

export const DRIVE_SCOPES = ["https://www.googleapis.com/auth/drive.file"];

const KEEP_SESSION_KEY = "usmle_colab_keep_google_session_v1";

const provider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  provider.addScope(scope);
}

// Drive OAuth access token cached strictly in memory (never in localStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedAccessTokenIssuedAt: number | null = null;
const DRIVE_TOKEN_TTL_MS = 55 * 60 * 1000;
const driveListeners = new Set<(hasDrive: boolean) => void>();

function setCachedDriveToken(token: string | null) {
  cachedAccessToken = token;
  cachedAccessTokenIssuedAt = token ? Date.now() : null;
}

function notifyDriveListeners() {
  const has = Boolean(cachedAccessToken);
  for (const cb of driveListeners) {
    cb(has);
  }
}

export function subscribeDriveTokenState(
  cb: (hasDrive: boolean) => void
): () => void {
  driveListeners.add(cb);
  return () => {
    driveListeners.delete(cb);
  };
}

export function getKeepGoogleSession(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(KEEP_SESSION_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

export async function setKeepGoogleSession(keep: boolean): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KEEP_SESSION_KEY, keep ? "true" : "false");
    } catch {
      // Ignore storage errors
    }
  }
  await setPersistence(
    auth,
    keep ? browserLocalPersistence : browserSessionPersistence
  );
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  // Apply stored persistence preference on startup
  const keep = getKeepGoogleSession();
  void setPersistence(
    auth,
    keep ? browserLocalPersistence : browserSessionPersistence
  );

  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (isSigningIn) return;
      // Session persists across app restarts via Firebase Auth IndexedDB persistence
      onAuthSuccess?.(user, cachedAccessToken || "");
      notifyDriveListeners();
    } else {
      setCachedDriveToken(null);
      notifyDriveListeners();
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (
  keepSession?: boolean
): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    if (typeof keepSession === "boolean") {
      await setKeepGoogleSession(keepSession);
    } else {
      await setKeepGoogleSession(getKeepGoogleSession());
    }
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      setCachedDriveToken(credential.accessToken);
    }
    notifyDriveListeners();
    const bearer =
      cachedAccessToken || (await result.user.getIdToken());
    return { user: result.user, accessToken: bearer };
  } finally {
    isSigningIn = false;
  }
};

export const ensureDriveAccessToken = async (): Promise<string> => {
  if (
    cachedAccessToken &&
    cachedAccessTokenIssuedAt &&
    Date.now() - cachedAccessTokenIssuedAt < DRIVE_TOKEN_TTL_MS
  ) {
    return cachedAccessToken;
  }
  try {
    isSigningIn = true;
    const current = auth.currentUser;
    const result = current
      ? await reauthenticateWithPopup(current, provider)
      : await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Could not obtain Google Drive access token.");
    }
    setCachedDriveToken(credential.accessToken);
    notifyDriveListeners();
    return cachedAccessToken!;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  if (
    cachedAccessToken &&
    cachedAccessTokenIssuedAt &&
    Date.now() - cachedAccessTokenIssuedAt >= DRIVE_TOKEN_TTL_MS
  ) {
    setCachedDriveToken(null);
    notifyDriveListeners();
    return null;
  }
  return cachedAccessToken;
};

export const hasDriveAccessToken = (): boolean => Boolean(getAccessToken());

export const getDriveTokenInfo = (): {
  connected: boolean;
  expiresInMinutes: number | null;
} => {
  const token = getAccessToken();
  if (!token || !cachedAccessTokenIssuedAt) {
    return { connected: false, expiresInMinutes: null };
  }
  const remainingMs = Math.max(
    0,
    DRIVE_TOKEN_TTL_MS - (Date.now() - cachedAccessTokenIssuedAt)
  );
  return {
    connected: true,
    expiresInMinutes: Math.max(1, Math.round(remainingMs / 60000)),
  };
};

export async function getApiBearerToken(
  forceRefresh = false
): Promise<string | null> {
  if (!forceRefresh && getAccessToken()) {
    return cachedAccessToken;
  }
  const user = auth.currentUser;
  if (user) {
    try {
      return await user.getIdToken(forceRefresh);
    } catch {
      return cachedAccessToken;
    }
  }
  return null;
}

export const logout = async () => {
  setCachedDriveToken(null);
  notifyDriveListeners();
  await auth.signOut();
};

export interface ActiveAiRoutingPrefs {
  provider: "auto" | "gemini" | "openai" | "claude";
  autoFallback: boolean;
  fallbackOrder: Array<"gemini" | "openai" | "claude">;
}

let activeAiRoutingPrefs: ActiveAiRoutingPrefs = {
  provider: "auto",
  autoFallback: true,
  fallbackOrder: ["gemini", "openai", "claude"],
};

export function setActiveAiRoutingPrefs(
  partial: Partial<ActiveAiRoutingPrefs>
): void {
  activeAiRoutingPrefs = {
    provider: partial.provider ?? activeAiRoutingPrefs.provider,
    autoFallback:
      partial.autoFallback !== undefined
        ? partial.autoFallback
        : activeAiRoutingPrefs.autoFallback,
    fallbackOrder:
      Array.isArray(partial.fallbackOrder) && partial.fallbackOrder.length > 0
        ? partial.fallbackOrder
        : activeAiRoutingPrefs.fallbackOrder,
  };
}

export function getActiveAiRoutingPrefs(): ActiveAiRoutingPrefs {
  return activeAiRoutingPrefs;
}

function applyAiRoutingHeaders(headers: Headers) {
  if (!headers.has("X-AI-Provider")) {
    headers.set("X-AI-Provider", activeAiRoutingPrefs.provider);
  }
  if (!headers.has("X-AI-Fallback")) {
    headers.set(
      "X-AI-Fallback",
      activeAiRoutingPrefs.autoFallback ? "true" : "false"
    );
  }
  if (!headers.has("X-AI-Fallback-Order")) {
    headers.set(
      "X-AI-Fallback-Order",
      activeAiRoutingPrefs.fallbackOrder.join(",")
    );
  }
}

export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  let token = await getApiBearerToken(false);
  if (!token) {
    throw new Error("Google sign-in required to use AI or Cloud Sync features.");
  }
  const headers = new Headers(init.headers || {});
  headers.set("Authorization", `Bearer ${token}`);
  applyAiRoutingHeaders(headers);
  let res = await fetch(input, { ...init, headers });

  if (res.status === 401 && auth.currentUser) {
    // Fallback / refresh via Firebase ID token if OAuth access token expired after 1h
    setCachedDriveToken(null);
    notifyDriveListeners();
    token = await getApiBearerToken(true);
    if (token) {
      const retryHeaders = new Headers(init.headers || {});
      retryHeaders.set("Authorization", `Bearer ${token}`);
      applyAiRoutingHeaders(retryHeaders);
      res = await fetch(input, { ...init, headers: retryHeaders });
    }
  }
  return res;
}
