import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { fetchMyDefaultShippingAddress } from "../services/shippingService";
import type { ShippingAddress } from "@loopi/shared";

export function useDefaultAddress() {
  const [defaultAddress, setDefaultAddress] = useState<ShippingAddress | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setDefaultAddress(await fetchMyDefaultShippingAddress());
    } catch {
      setDefaultAddress(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  return { defaultAddress, loading, reload: load };
}
