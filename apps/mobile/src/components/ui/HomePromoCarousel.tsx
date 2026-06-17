import { useWindowDimensions } from "react-native";

import { ScrollView, StyleSheet, View } from "react-native";

import { HOME_GUTTER } from "../../constants/homeLayout";

import { spacing } from "../../theme/colors";

import { ListingAlertsPanel } from "./ListingAlertsPanel";

import { ReferralPromoCard } from "./ReferralPromoCard";

import { SubscriptionPromoCard } from "./SubscriptionPromoCard";



const CARD_GAP = spacing.sm;

const CARD_WIDTH_RATIO = 0.88;



interface HomePromoCarouselProps {

  userId?: string;

  suggestedQuery?: string;

}



export function HomePromoCarousel({ userId, suggestedQuery }: HomePromoCarouselProps) {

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

        <ListingAlertsPanel

          variant="carousel"

          inset

          userId={userId}

          suggestedQuery={suggestedQuery}

        />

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

