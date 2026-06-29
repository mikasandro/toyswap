import { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { colors, radius } from "../../theme/colors";

interface ProfileAvatarProps {
  avatarUrl?: string;
  size?: number;
  fallbackEmoji?: string;
  compact?: boolean;
}

export function ProfileAvatar({
  avatarUrl,
  size = 96,
  fallbackEmoji = "👤",
  compact = false,
}: ProfileAvatarProps) {
  const [imageError, setImageError] = useState(false);
  const ringSize = size + (compact ? 4 : 8);
  const borderWidth = compact ? 2 : 3;
  const showPhoto = Boolean(avatarUrl) && !imageError;

  useEffect(() => {
    setImageError(false);
  }, [avatarUrl]);

  return (
    <View
      style={[
        styles.ring,
        {
          width: ringSize,
          height: ringSize,
          borderRadius: ringSize / 2,
          borderWidth,
        },
      ]}
    >
      {showPhoto ? (
        <Image
          source={{ uri: avatarUrl }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          accessibilityLabel="Photo de profil"
          onError={() => setImageError(true)}
        />
      ) : (
        <View
          style={[
            styles.placeholder,
            { width: size, height: size, borderRadius: size / 2 },
          ]}
        >
          <Text style={[styles.emoji, { fontSize: size * 0.45 }]}>{fallbackEmoji}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
    borderColor: "rgba(255, 71, 87, 0.25)",
  },
  placeholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.blushMuted,
  },
  emoji: {
    textAlign: "center",
  },
});
