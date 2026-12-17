import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IqubGroupList } from "../../../../src/features/iqub/IqubGroupList";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";

export function IqubScreen() {
  const { colors } = useKinetikTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top + 10 }}>
      <IqubGroupList />
    </View>
  );
}
