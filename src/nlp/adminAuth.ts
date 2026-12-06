import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

interface StoredAdminCredentials {
  username: string;
  salt: string;
  hash: string;
  createdAt: string;
}

interface AdminSession {
  username: string;
  expiresAt: number;
}

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

function sha256Digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function safeCompareStrings(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Digest(a), sha256Digest(b));
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

export class AdminAuthManager {
  private readonly credentialsPath: string;
  private readonly sessions = new Map<string, AdminSession>();

  constructor(credentialsPath?: string) {
    this.credentialsPath =
      credentialsPath ?? path.resolve(process.cwd(), 'backend', 'admin_credentials.json');
  }

  private getEnvPassword(): string {
    return (process.env.ADMIN_PASSWORD ?? '').trim();
  }

  private getEnvUsername(): string {
    return (process.env.ADMIN_USERNAME ?? 'admin').trim() || 'admin';
  }

  private readStoredCredentials(): StoredAdminCredentials | null {
    try {
      if (!fs.existsSync(this.credentialsPath)) return null;
      const raw = fs.readFileSync(this.credentialsPath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoredAdminCredentials>;
      if (
        typeof parsed.username === 'string' &&
        typeof parsed.salt === 'string' &&
        typeof parsed.hash === 'string'
      ) {
        return {
          username: parsed.username,
          salt: parsed.salt,
          hash: parsed.hash,
          createdAt: parsed.createdAt ?? new Date().toISOString(),
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  public isUsingEnvPassword(): boolean {
    return this.getEnvPassword().length > 0;
  }

  public isConfigured(): boolean {
    return this.isUsingEnvPassword() || this.readStoredCredentials() !== null;
  }

  public setupFirstAdmin(usernameRaw: string, password: string): { token: string; username: string } {
    if (this.isConfigured()) {
      throw new Error('Admin account is already configured. Please sign in instead.');
    }

    const username = usernameRaw.trim();
    if (username.length < 3 || username.length > 40) {
      throw new Error('Admin username must be between 3 and 40 characters.');
    }
    if (password.length < 8) {
      throw new Error('Admin password must be at least 8 characters long.');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    const record: StoredAdminCredentials = {
      username,
      salt,
      hash,
      createdAt: new Date().toISOString(),
    };

    fs.mkdirSync(path.dirname(this.credentialsPath), { recursive: true });
    // Atomic create ('wx') so two concurrent setup calls cannot overwrite each other
    fs.writeFileSync(this.credentialsPath, `${JSON.stringify(record, null, 2)}\n`, {
      encoding: 'utf-8',
      flag: 'wx',
      mode: 0o600,
    });

    const token = this.createSession(username);
    return { token, username };
  }

  public login(usernameRaw: string, password: string): { token: string; username: string } | null {
    const username = usernameRaw.trim();
    if (!username || !password) return null;

    const envPassword = this.getEnvPassword();
    if (envPassword.length > 0) {
      const envUser = this.getEnvUsername();
      const userMatch = safeCompareStrings(username.toLowerCase(), envUser.toLowerCase());
      const passMatch = safeCompareStrings(password, envPassword);
      if (userMatch && passMatch) {
        return { token: this.createSession(envUser), username: envUser };
      }
      return null;
    }

    const stored = this.readStoredCredentials();
    if (!stored) return null;

    const userMatch = safeCompareStrings(username.toLowerCase(), stored.username.toLowerCase());
    const computedHash = hashPassword(password, stored.salt);
    const passMatch = safeCompareStrings(computedHash, stored.hash);

    if (userMatch && passMatch) {
      return { token: this.createSession(stored.username), username: stored.username };
    }
    return null;
  }

  private createSession(username: string): string {
    this.pruneExpiredSessions();
    const token = crypto.randomBytes(32).toString('hex');
    this.sessions.set(token, {
      username,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    return token;
  }

  private pruneExpiredSessions(): void {
    const now = Date.now();
    for (const [token, session] of this.sessions.entries()) {
      if (session.expiresAt <= now) {
        this.sessions.delete(token);
      }
    }
  }

  public verifyToken(token: string | null | undefined): AdminSession | null {
    if (!token) return null;
    const session = this.sessions.get(token);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      this.sessions.delete(token);
      return null;
    }
    return session;
  }

  public revokeToken(token: string | null | undefined): void {
    if (token) {
      this.sessions.delete(token);
    }
  }
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}
