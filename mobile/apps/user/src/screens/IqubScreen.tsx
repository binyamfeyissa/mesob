import { View } from "react-native";
import { IqubGroupList } from "../../../../src/features/iqub/IqubGroupList";
import { useKinetikTheme } from "../../../../src/lib/kinetik/tokens/theme";

export function IqubScreen() {
  const { colors } = useKinetikTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <IqubGroupList />
    </View>
  );
}
