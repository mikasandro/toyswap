import { StyleSheet, Text, View } from "react-native";

const CONFETTI = [
  { emoji: "✨", top: 8, left: 12, size: 14 },
  { emoji: "🎈", top: 4, right: 24, size: 16 },
  { emoji: "⭐", top: 40, left: 4, size: 12 },
  { emoji: "🌟", top: 32, right: 8, size: 11 },
  { emoji: "🎀", bottom: 12, left: 20, size: 13 },
  { emoji: "💫", bottom: 8, right: 16, size: 12 },
];

export function DecorativeConfetti() {
  return (
    <View style={styles.wrap} pointerEvents="none">
      {CONFETTI.map((item, i) => (
        <Text
          key={i}
          style={[
            styles.piece,
            {
              fontSize: item.size,
              top: item.top,
              left: item.left,
              right: item.right,
              bottom: item.bottom,
            },
          ]}
        >
          {item.emoji}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, overflow: "hidden" },
  piece: { position: "absolute", opacity: 0.85 },
});
