import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  Image,
  StyleSheet,
  View,
  type ImageStyle,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { radius } from "../../theme/colors";

interface ListingPhotoImageProps {
  uri?: string | null;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  borderRadius?: number;
  resizeMode?: "contain" | "cover";
  placeholder?: ReactNode;
  backgroundColor?: string;
}

function getContainedSize(
  containerW: number,
  containerH: number,
  imageW: number,
  imageH: number
): { width: number; height: number } {
  if (containerW <= 0 || containerH <= 0 || imageW <= 0 || imageH <= 0) {
    return { width: 0, height: 0 };
  }
  const scale = Math.min(containerW / imageW, containerH / imageH);
  return {
    width: Math.round(imageW * scale),
    height: Math.round(imageH * scale),
  };
}

export function ListingPhotoImage({
  uri,
  style,
  imageStyle,
  borderRadius: cornerRadius = radius.md,
  resizeMode = "contain",
  placeholder,
  backgroundColor = "rgba(255,255,255,0.25)",
}: ListingPhotoImageProps) {
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(
    null
  );

  useEffect(() => {
    if (!uri) {
      setNaturalSize(null);
      return;
    }

    let cancelled = false;
    Image.getSize(
      uri,
      (width, height) => {
        if (!cancelled) setNaturalSize({ width, height });
      },
      () => {
        if (!cancelled) setNaturalSize(null);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [uri]);

  const containedSize = useMemo(() => {
    if (resizeMode !== "contain" || !naturalSize) return null;
    return getContainedSize(
      containerSize.width,
      containerSize.height,
      naturalSize.width,
      naturalSize.height
    );
  }, [containerSize, naturalSize, resizeMode]);

  const useContainedClip =
    resizeMode === "contain" &&
    containedSize != null &&
    containedSize.width > 0 &&
    containedSize.height > 0;

  function onLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setContainerSize((prev) =>
      prev.width === width && prev.height === height ? prev : { width, height }
    );
  }

  return (
    <View
      onLayout={onLayout}
      style={[
        styles.frame,
        { borderRadius: cornerRadius, backgroundColor },
        style,
      ]}
    >
      {uri ? (
        useContainedClip ? (
          <View
            style={[
              styles.clippedPhoto,
              {
                width: containedSize.width,
                height: containedSize.height,
                borderRadius: cornerRadius,
              },
            ]}
          >
            <Image
              source={{ uri }}
              style={[
                styles.image,
                { borderRadius: cornerRadius },
                imageStyle,
              ]}
              resizeMode="cover"
            />
          </View>
        ) : (
          <Image
            source={{ uri }}
            style={[
              styles.image,
              { borderRadius: cornerRadius },
              imageStyle,
            ]}
            resizeMode={resizeMode}
          />
        )
      ) : placeholder ? (
        <View style={styles.placeholderWrap}>{placeholder}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  clippedPhoto: {
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  placeholderWrap: {
    width: "100%",
    height: "100%",
  },
});
