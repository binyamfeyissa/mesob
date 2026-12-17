import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IddirGroupList } from "../../../../src/features/iddir/IddirGroupList";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";

export function IddirScreen() {
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top + 10 }}>
      <IddirGroupList />
    </View>
  );
}
