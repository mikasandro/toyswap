import { create } from "zustand";

export type InAppAlertKind = "exchange_request" | "match";

export interface InAppAlertPayload {
  id: string;
  kind: InAppAlertKind;
  emoji: string;
  title: string;
  body: string;
  imageUrl?: string;
  primaryLabel: string;
  secondaryLabel?: string;
  route: string;
  notificationId?: string;
}

interface InAppAlertState {
  alert: InAppAlertPayload | null;
  show: (payload: InAppAlertPayload) => void;
  dismiss: () => void;
}

export const useInAppAlertStore = create<InAppAlertState>((set) => ({
  alert: null,
  show: (payload) => set({ alert: payload }),
  dismiss: () => set({ alert: null }),
}));
