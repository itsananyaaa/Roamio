"use client";

const DRAFT_KEY = "roamio:pending_trip_draft";

export interface GuestTripDraft {
  id: string;
  title: string;
  destination: {
    name: string;
    slug: string;
    lat: number;
    lng: number;
  };
  startDate?: string;
  endDate?: string;
  travelers: number;
  budgetTier: string;
  currency: string;
  style: string;
  pace: string;
  days: unknown[];
  createdAt: string;
}

export function saveGuestTripDraft(draft: GuestTripDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGuestTripDraft(): GuestTripDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GuestTripDraft;
  } catch {
    return null;
  }
}

export function clearGuestTripDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore
  }
}
