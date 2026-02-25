/**
 * ProfileContext - User profile data
 *
 * This context provides:
 * - patientProfile: Patient's profile data (if user is a patient)
 * - doctorProfile: Doctor's profile data (if user is a doctor)
 *
 * Components that need profile data should use this context.
 * Profile data is loaded asynchronously after authentication.
 */

import { createContext, useContext } from "react";
import type { ProfileState } from "./types";

const defaultProfile: ProfileState = {
  patientProfile: null,
  doctorProfile: null,
};

export const ProfileContext = createContext<ProfileState>(defaultProfile);

/**
 * Hook to access user profile data
 *
 * Use this when you need patient or doctor profile information.
 * Profile data is only available after successful authentication.
 *
 * @example
 * const { patientProfile, doctorProfile } = useProfile();
 * if (patientProfile) {
 *   console.log(patientProfile.first_name);
 * }
 */
export function useProfile(): ProfileState {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error("useProfile must be used within AuthProvider");
  }
  return context;
}
