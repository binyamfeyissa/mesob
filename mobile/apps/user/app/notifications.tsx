import { useRouter } from "expo-router";
import { NotificationsScreen } from "../../../src/features/notifications/NotificationsScreen";

export default function NotificationsRoute() {
  const router = useRouter();
  return <NotificationsScreen onBack={() => { if (router.canGoBack()) router.back(); }} />;
}
