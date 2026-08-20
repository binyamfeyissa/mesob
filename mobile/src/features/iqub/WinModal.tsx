import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  CrownIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react-native";

interface WinModalProps {
  visible: boolean;
  onClose: () => void;
  amountMinor: number;
  cycleNumber: number;
  rotationNumber: number;
}

export function WinModal({
  visible,
  onClose,
  amountMinor,
  cycleNumber,
  rotationNumber,
}: WinModalProps) {
  const scale = useRef(new Animated.Value(0.8)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          friction: 6,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scale.setValue(0.8);
      opacity.setValue(0);
    }
  }, [visible, scale, opacity]);

  if (!visible) return null;

  const formattedAmount = (amountMinor / 100).toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.container,
            {
              opacity,
              transform: [{ scale }],
            },
          ]}
        >
          {/* Confetti / Sparkles decoration */}
          <View style={styles.iconContainer}>
            <View style={styles.iconBackground}>
              <HugeiconsIcon icon={CrownIcon} size={48} color="#EAB308" />
            </View>
            <View style={styles.sparkleLeft}>
              <HugeiconsIcon icon={SparklesIcon} size={24} color="#EAB308" />
            </View>
            <View style={styles.sparkleRight}>
              <HugeiconsIcon icon={SparklesIcon} size={32} color="#EAB308" />
            </View>
          </View>

          <Text style={styles.title}>Congratulations!</Text>
          <Text style={styles.subtitle}>
            You won Cycle {cycleNumber}, Rotation {rotationNumber}!
          </Text>

          <View style={styles.amountCard}>
            <Text style={styles.amountLabel}>Total Payout</Text>
            <View style={styles.amountValueRow}>
              <Text style={styles.currency}>ETB</Text>
              <Text style={styles.amount}>{formattedAmount}</Text>
            </View>
            <Text style={styles.feeNote}>Includes 1% service fee deduction</Text>
          </View>

          <Pressable
            style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryButtonPressed]}
            onPress={onClose}
          >
            <Text style={styles.primaryButtonText}>Awesome!</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const { width } = Dimensions.get("window");

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  container: {
    width: width - 48,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 32,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.15,
    shadowRadius: 30,
    elevation: 10,
  },
  iconContainer: {
    marginBottom: 24,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  iconBackground: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#FEF9C3", // Yellow-100
    alignItems: "center",
    justifyContent: "center",
  },
  sparkleLeft: {
    position: "absolute",
    top: -10,
    left: -20,
    transform: [{ rotate: "-15deg" }],
  },
  sparkleRight: {
    position: "absolute",
    bottom: 0,
    right: -25,
    transform: [{ rotate: "15deg" }],
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 24,
    textAlign: "center",
    lineHeight: 22,
  },
  amountCard: {
    width: "100%",
    backgroundColor: "#F3F4F6", // Gray-100
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    marginBottom: 32,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  amountLabel: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "500",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  amountValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginBottom: 8,
  },
  currency: {
    fontSize: 20,
    fontWeight: "600",
    color: "#374151",
  },
  amount: {
    fontSize: 40,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: -1,
  },
  feeNote: {
    fontSize: 12,
    color: "#9CA3AF",
  },
  primaryButton: {
    width: "100%",
    backgroundColor: "#173B8F",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
  },
  primaryButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
