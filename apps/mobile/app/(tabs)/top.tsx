import { useSafeAreaInsets } from "react-native-safe-area-context";
import { View } from "react-native";
import LeaderboardScreen from "../leaderboard/index";

export default function TopTabScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <LeaderboardScreen />
    </View>
  );
}
