/**
 * Auth State Manager
 *
 * Singleton class that provides centralized management of authentication state.
 * Implements dual-write strategy for backwards compatibility with legacy localStorage keys.
 *
 * Manages three state domains:
 * - Two-Factor Authentication (MFA factor IDs, setup state)
 * - Demo Mode (dev-only demo sessions)
 * - Registration (pending approval state)
 *
 * Usage:
 *   import { authStateManager } from '@/lib/auth-state-manager';
 *   authStateManager.setTwoFactorId('factor-123');
 *   const factorId = authStateManager.getTwoFactorId();
 */

import {
  AuthStateData,
  DemoState,
  RegistrationState,
  TwoFactorState,
  DEFAULT_AUTH_STATE,
  AUTH_STATE_KEY,
  LEGACY_KEYS,
  AUTH_STATE_VERSION,
} from "./auth-state-types";

class AuthStateManager {
  private static instance: AuthStateManager | null = null;
  private state: AuthStateData;

  private constructor() {
    this.state = this.loadState();
  }

  /**
   * Get the singleton instance of AuthStateManager
   */
  public static getInstance(): AuthStateManager {
    if (!AuthStateManager.instance) {
      AuthStateManager.instance = new AuthStateManager();
    }
    return AuthStateManager.instance;
  }

  /**
   * Load state from localStorage, merging legacy keys if needed
   */
  private loadState(): AuthStateData {
    try {
      const storedState = localStorage.getItem(AUTH_STATE_KEY);
      if (storedState) {
        const parsed = JSON.parse(storedState) as AuthStateData;
        if (parsed.version === AUTH_STATE_VERSION) {
          return parsed;
        }
      }
    } catch {
      // Invalid JSON, start fresh
    }

    return this.createStateFromLegacyKeys();
  }

  /**
   * Create initial state by reading legacy localStorage keys
   */
  private createStateFromLegacyKeys(): AuthStateData {
    const state: AuthStateData = { ...DEFAULT_AUTH_STATE };

    try {
      const legacyDemo = localStorage.getItem(LEGACY_KEYS.DEMO_MODE);
      if (legacyDemo === "true") {
        const legacyUser = localStorage.getItem(LEGACY_KEYS.DEMO_USER);
        const userData = legacyUser ? JSON.parse(legacyUser) : null;
        state.demo = {
          isActive: true,
          role: userData?.role || null,
          email: userData?.email || null,
          startedAt: Date.now(),
        };
      }
    } catch {
      // Ignore legacy parse errors
    }

    try {
      const legacyReg = localStorage.getItem(LEGACY_KEYS.REGISTRATION_PENDING);
      if (legacyReg) {
        const regData = JSON.parse(legacyReg);
        state.registration = {
          isPending: true,
          email: regData?.email || null,
          submittedAt: regData?.timestamp || Date.now(),
        };
      }
    } catch {
      // Ignore legacy parse errors
    }

    try {
      const legacyFactorId = localStorage.getItem(LEGACY_KEYS.TWO_FACTOR_ID);
      if (legacyFactorId) {
        state.twoFactor = {
          factorId: legacyFactorId,
          setupStartedAt: Date.now(),
          isConfiguring: true,
        };
      }
    } catch {
      // Ignore legacy errors
    }

    state.lastUpdatedAt = Date.now();
    return state;
  }

  /**
   * Save state to localStorage with dual-write for backwards compatibility
   */
  private saveState(): void {
    this.state.lastUpdatedAt = Date.now();
    localStorage.setItem(AUTH_STATE_KEY, JSON.stringify(this.state));
    this.writeLegacyKeys();
  }

  /**
   * Write to legacy localStorage keys for backwards compatibility
   */
  private writeLegacyKeys(): void {
    if (this.state.demo.isActive) {
      localStorage.setItem(LEGACY_KEYS.DEMO_MODE, "true");
      localStorage.setItem(
        LEGACY_KEYS.DEMO_USER,
        JSON.stringify({
          email: this.state.demo.email,
          role: this.state.demo.role,
        }),
      );
    } else {
      localStorage.removeItem(LEGACY_KEYS.DEMO_MODE);
      localStorage.removeItem(LEGACY_KEYS.DEMO_USER);
    }

    if (this.state.registration.isPending) {
      localStorage.setItem(
        LEGACY_KEYS.REGISTRATION_PENDING,
        JSON.stringify({
          email: this.state.registration.email,
          timestamp: this.state.registration.submittedAt,
        }),
      );
    } else {
      localStorage.removeItem(LEGACY_KEYS.REGISTRATION_PENDING);
    }

    if (this.state.twoFactor.factorId) {
      localStorage.setItem(
        LEGACY_KEYS.TWO_FACTOR_ID,
        this.state.twoFactor.factorId,
      );
    } else {
      localStorage.removeItem(LEGACY_KEYS.TWO_FACTOR_ID);
    }
  }

  // ============================================
  // Two-Factor Authentication Methods
  // ============================================

  public getTwoFactorId(): string | null {
    return this.state.twoFactor.factorId;
  }

  public setTwoFactorId(factorId: string): void {
    this.state.twoFactor = {
      factorId,
      setupStartedAt: Date.now(),
      isConfiguring: true,
    };
    this.saveState();
  }

  public clearTwoFactor(): void {
    this.state.twoFactor = {
      factorId: null,
      setupStartedAt: null,
      isConfiguring: false,
    };
    this.saveState();
  }

  public getTwoFactorState(): TwoFactorState {
    return { ...this.state.twoFactor };
  }

  // ============================================
  // Demo Mode Methods
  // ============================================

  public isDemoMode(): boolean {
    return this.state.demo.isActive;
  }

  public startDemoMode(email: string, role: string): void {
    this.state.demo = {
      isActive: true,
      email,
      role,
      startedAt: Date.now(),
    };
    this.saveState();
  }

  public endDemoMode(): void {
    this.state.demo = {
      isActive: false,
      email: null,
      role: null,
      startedAt: null,
    };
    this.saveState();
  }

  public getDemoState(): DemoState {
    return { ...this.state.demo };
  }

  // ============================================
  // Registration Methods
  // ============================================

  public isRegistrationPending(): boolean {
    return this.state.registration.isPending;
  }

  public setRegistrationPending(email: string): void {
    this.state.registration = {
      isPending: true,
      email,
      submittedAt: Date.now(),
    };
    this.saveState();
  }

  public clearRegistration(): void {
    this.state.registration = {
      isPending: false,
      email: null,
      submittedAt: null,
    };
    this.saveState();
  }

  public getRegistrationState(): RegistrationState {
    return { ...this.state.registration };
  }

  // ============================================
  // General Methods
  // ============================================

  public getState(): AuthStateData {
    return JSON.parse(JSON.stringify(this.state)) as AuthStateData;
  }

  public clearAll(): void {
    this.state = { ...DEFAULT_AUTH_STATE };
    this.saveState();

    Object.values(LEGACY_KEYS).forEach((key) => {
      localStorage.removeItem(key);
    });

    // Clear passkey refresh tokens
    localStorage.removeItem("{{APP_SLUG}}-passkey-refresh-token");
    localStorage.removeItem("{{APP_SLUG}}-passkey-session-expiry");
  }

  public reload(): void {
    this.state = this.loadState();
  }

  /** Reset singleton instance (for testing only) @internal */
  public static resetInstance(): void {
    AuthStateManager.instance = null;
  }
}

/** Singleton instance for application use */
export const authStateManager = AuthStateManager.getInstance();

/** Export class for testing */
export { AuthStateManager };
