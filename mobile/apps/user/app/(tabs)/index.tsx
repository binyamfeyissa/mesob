import { useState, type ReactElement } from "react";
import { View, StyleSheet } from "react-native";
import { WalletScreen } from "../../src/screens/WalletScreen";
import { PayBillsScreen } from "../../src/screens/PayBillsScreen";
import { CashFlowScreen } from "../../src/screens/CashFlowScreen";
import { NavContext, SubScreen } from "../../src/navigation/NavContext";
import { NotificationsScreen } from "../../../../src/features/notifications/NotificationsScreen";

export default function HomeTab() {
  const [subScreen, setSubScreen] = useState<SubScreen | null>(null);

  const navCtx = {
    push: (screen: SubScreen) => setSubScreen(screen),
    goBack: () => setSubScreen(null),
  };

  const SubScreenMap: Record<SubScreen, ReactElement> = {
    "pay-bills": <PayBillsScreen />,
    notifications: <NotificationsScreen />,
    "cash-in": <CashFlowScreen mode="in" />,
    "cash-out": <CashFlowScreen mode="out" />,
  };

  return (
    <NavContext.Provider value={navCtx}>
      <View style={styles.root}>
        {subScreen ? SubScreenMap[subScreen] : <WalletScreen />}
      </View>
    </NavContext.Provider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
