import { router } from "expo-router";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import type { AppNotification } from "@loopi/shared";
import { InAppAlertPopup } from "./ui/InAppAlertPopup";
import { buildExchangeRequestAlert, buildMatchFoundAlert } from "../services/inAppAlertService";
import { presentLocalExchangeNotification } from "../services/pushService";
import {
  markNotificationRead,
  subscribeToNotificationInserts,
} from "../services/notificationService";
import { useAuthStore } from "../stores/authStore";
import { useInAppAlertStore } from "../stores/inAppAlertStore";

const POPUP_TYPES = new Set(["exchange_requested", "match_found"]);
const LOCAL_PUSH_TYPES = new Set([
  "exchange_requested",
  "exchange_accepted",
  "exchange_validation_pending",
  "exchange_awaiting_shipment",
  "exchange_shipped",
  "exchange_completed",
  "review_pending",
  "exchange_cancelled",
]);

export function InAppAlertProvider({ children }: { children: ReactNode }) {
  const userId = useAuthStore((s) => s.session?.user?.id);
  const alert = useInAppAlertStore((s) => s.alert);
  const show = useInAppAlertStore((s) => s.show);
  const dismiss = useInAppAlertStore((s) => s.dismiss);
  const shownIds = useRef(new Set<string>());

  const handleInsert = useCallback(
    async (notification: AppNotification) => {
      if (!notification.type) return;
      if (shownIds.current.has(notification.id)) return;
      shownIds.current.add(notification.id);

      if (LOCAL_PUSH_TYPES.has(notification.type)) {
        void presentLocalExchangeNotification({
          title: notification.title,
          body: notification.body,
          data: {
            type: notification.type,
            exchangeId: notification.exchangeId,
          },
        });
      }

      if (!POPUP_TYPES.has(notification.type)) return;

      if (notification.type === "exchange_requested") {
        const payload = await buildExchangeRequestAlert(notification);
        if (payload) show(payload);
        return;
      }
      if (notification.type === "match_found") {
        const payload = await buildMatchFoundAlert(notification);
        if (payload) show(payload);
      }
    },
    [show]
  );

  useEffect(() => {
    if (!userId) {
      shownIds.current.clear();
      dismiss();
      return;
    }
    return subscribeToNotificationInserts(userId, (notification) => {
      void handleInsert(notification);
    });
  }, [dismiss, handleInsert, userId]);

  const goToRoute = useCallback(
    (route: string, notificationId?: string) => {
      dismiss();
      if (notificationId) {
        void markNotificationRead(notificationId);
      }
      router.push(route as Parameters<typeof router.push>[0]);
    },
    [dismiss]
  );

  return (
    <>
      {children}
      <InAppAlertPopup
        alert={alert}
        onClose={dismiss}
        onPrimary={() => {
          if (!alert) return;
          goToRoute(alert.route, alert.notificationId);
        }}
        onSecondary={dismiss}
      />
    </>
  );
}
