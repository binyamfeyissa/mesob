import { View } from "react-native";
import { IddirGroupList } from "../../../../src/features/iddir/IddirGroupList";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";

export function IddirScreen() {
  const { colors } = useKinetikTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <IddirGroupList />
    </View>
  );
}
