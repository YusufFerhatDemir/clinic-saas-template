/**
 * Translation key structure reference
 *
 * Use this file as a template when adding new languages.
 * Copy this file, rename to your language code (e.g., de.ts, es.ts),
 * and translate all string values.
 *
 * Keys should match the structure in en.ts exactly.
 */
export type TranslationKeys = {
  login: {
    title: string;
    subtitle: string;
    email: string;
    password: string;
    login: string;
    forgotPassword: string;
    noAccount: string;
    signUp: string;
    or: string;
    signInWithPasskey: string;
    passkeyNotSupported: string;
    passkeyFailed: string;
    passkeySuccess: string;
    passkeyNoPasskeys: string;
    passkeyCancelled: string;
    signingIn: string;
  };
  register: {
    createAccount: string;
    allFieldsRequired: string;
    passwordsMismatch: string;
    termsRequired: string;
    backToLogin: string;
  };
  nav: {
    dashboard: string;
    profile: string;
    treatments: string;
    vitals: string;
    payments: string;
    appointments: string;
    communication: string;
    legal: string;
    support: string;
    settings: string;
    patientPortal: string;
    doctorPortal: string;
    adminPortal: string;
  };
  header: {
    welcomeBack: string;
    subtitle: string;
    logout: string;
  };
  doctor: Record<string, string>;
  admin: Record<string, string>;
  communication: { title: string };
  license: { uploadRequired: string };
  security: Record<string, string>;
  common: Record<string, string>;
};
