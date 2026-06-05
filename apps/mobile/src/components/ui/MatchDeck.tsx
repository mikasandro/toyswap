import type { Listing } from "@loopi/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { colors, radius, shadows, spacing } from "../../theme/colors";
import { text } from "../../theme/typography";
import type { MatchSwipeAction } from "../../services/matchService";
import { MATCH_CARD_HEIGHT, MatchSwipeCard } from "./MatchSwipeCard";

const SCREEN_WIDTH = Dimensions.get("window").width;
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.25;
const SWIPE_OUT_DURATION = 240;

interface MatchDeckProps {
  listings: Listing[];
  disabled?: boolean;
  onSwipe: (listing: Listing, action: MatchSwipeAction) => void | Promise<void>;
}

export function MatchDeck({ listings, disabled = false, onSwipe }: MatchDeckProps) {
  const [index, setIndex] = useState(0);
  const position = useRef(new Animated.ValueXY()).current;
  const isAnimating = useRef(false);

  const current = listings[index];
  const next = listings[index + 1];

  useEffect(() => {
    position.setValue({ x: 0, y: 0 });
  }, [index, position]);

  const completeSwipe = useCallback(
    (action: MatchSwipeAction) => {
      if (!current || isAnimating.current || disabled) return;
      isAnimating.current = true;

      const toX = action === "like" ? SCREEN_WIDTH * 1.3 : -SCREEN_WIDTH * 1.3;

      Animated.timing(position, {
        toValue: { x: toX, y: action === "like" ? -30 : 30 },
        duration: SWIPE_OUT_DURATION,
        useNativeDriver: true,
      }).start(() => {
        void Promise.resolve(onSwipe(current, action)).finally(() => {
          isAnimating.current = false;
          setIndex((value) => value + 1);
        });
      });
    },
    [current, disabled, onSwipe, position]
  );

  const resetPosition = useCallback(() => {
    Animated.spring(position, {
      toValue: { x: 0, y: 0 },
      friction: 7,
      tension: 80,
      useNativeDriver: true,
    }).start();
  }, [position]);

  const completeSwipeRef = useRef(completeSwipe);
  completeSwipeRef.current = completeSwipe;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        !disabledRef.current && (Math.abs(gesture.dx) > 8 || Math.abs(gesture.dy) > 8),
      onPanResponderMove: (_, gesture) => {
        if (disabledRef.current) return;
        position.setValue({ x: gesture.dx, y: gesture.dy * 0.12 });
      },
      onPanResponderRelease: (_, gesture) => {
        if (disabledRef.current) return;
        if (gesture.dx > SWIPE_THRESHOLD) {
          completeSwipeRef.current("like");
        } else if (gesture.dx < -SWIPE_THRESHOLD) {
          completeSwipeRef.current("pass");
        } else {
          resetPosition();
        }
      },
    })
  ).current;

  const rotate = position.x.interpolate({
    inputRange: [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
    outputRange: ["-12deg", "0deg", "12deg"],
  });

  if (!current) {
    return (
      <View style={styles.emptyDeck}>
        <Text style={styles.emptyEmoji}>🧸</Text>
        <Text style={styles.emptyTitle}>Plus de jouets pour l&apos;instant</Text>
        <Text style={styles.emptyHint}>
          Consultez vos sauvegardés ou revenez demain pour de nouvelles annonces.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.deck}>
        {next ? (
          <View style={[styles.cardSlot, styles.cardBehind]}>
            <MatchSwipeCard listing={next} />
          </View>
        ) : null}

        <Animated.View
          style={[
            styles.cardSlot,
            {
              transform: [
                { translateX: position.x },
                { translateY: position.y },
                { rotate },
              ],
            },
          ]}
          {...panResponder.panHandlers}
        >
          <MatchSwipeCard listing={current} />
        </Animated.View>

        <View style={styles.actionsOverlay} pointerEvents="box-none">
          <Pressable
            style={({ pressed }) => [
              styles.actionBtn,
              styles.passBtn,
              disabled && styles.actionBtnDisabled,
              pressed && styles.actionBtnPressed,
            ]}
            onPress={() => completeSwipe("pass")}
            disabled={disabled}
            accessibilityLabel="Passer ce jouet"
          >
            <Text style={styles.passBtnIcon}>✕</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.actionBtn,
              styles.likeBtn,
              disabled && styles.actionBtnDisabled,
              pressed && styles.actionBtnPressed,
            ]}
            onPress={() => completeSwipe("like")}
            disabled={disabled}
            accessibilityLabel="Ce jouet m'intéresse"
          >
            <Text style={styles.likeBtnIcon}>♥</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  deck: {
    height: MATCH_CARD_HEIGHT,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
  cardSlot: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: MATCH_CARD_HEIGHT,
  },
  cardBehind: {
    transform: [{ scale: 0.95 }],
    opacity: 0.75,
  },
  actionsOverlay: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    zIndex: 10,
  },
  actionBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2.5,
    ...shadows.card,
  },
  passBtn: {
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderColor: colors.error,
  },
  likeBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.coral,
    borderColor: colors.white,
  },
  actionBtnDisabled: { opacity: 0.45 },
  actionBtnPressed: { transform: [{ scale: 0.92 }], opacity: 0.9 },
  passBtnIcon: {
    fontSize: 26,
    color: colors.error,
    fontWeight: "700",
  },
  likeBtnIcon: {
    fontSize: 30,
    color: colors.white,
    marginTop: 2,
  },
  emptyDeck: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    marginBottom: 80,
  },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.sm },
  emptyTitle: { ...text.h2, textAlign: "center", marginBottom: spacing.sm },
  emptyHint: { ...text.body, color: colors.slate, textAlign: "center" },
});
