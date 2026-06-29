import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { HOME_GUTTER } from "../../constants/homeLayout";
import { spacing } from "../../theme/colors";
import { ReferralPromoCard } from "./ReferralPromoCard";
import { SubscriptionPromoCard } from "./SubscriptionPromoCard";
import { TopLoopizCard } from "./TopLoopizCard";

const CARD_GAP = spacing.sm;
const CARD_WIDTH_RATIO = 0.88;

/** Carousel accueil — identique connecté ou non (pas d'alertes jouets ici). */
export function HomePromoCarousel() {
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = Math.round((screenWidth - HOME_GUTTER * 2) * CARD_WIDTH_RATIO);
  const snapInterval = cardWidth + CARD_GAP;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={snapInterval}
      snapToAlignment="start"
      contentContainerStyle={styles.row}
    >
      <View style={[styles.cardSlot, { width: cardWidth }]}>
        <SubscriptionPromoCard variant="carousel" inset />
      </View>
      <View style={[styles.cardSlot, { width: cardWidth }]}>
        <ReferralPromoCard variant="carousel" inset />
      </View>
      <View style={[styles.cardSlot, { width: cardWidth }]}>
        <TopLoopizCard variant="carousel" inset />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: CARD_GAP,
    paddingRight: HOME_GUTTER,
  },
  cardSlot: {
    height: 168,
  },
});
