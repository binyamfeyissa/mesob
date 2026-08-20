import React, { useState } from "react";
import { Modal, View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { CustomNumpad } from "./CustomNumpad";
import { verifyPin } from "../utils/pin";

interface PinPromptModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  subtitle?: string;
}

export function PinPromptModal({ visible, onClose, onSuccess, title = "Enter PIN", subtitle }: PinPromptModalProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handlePressNumber = async (num: string) => {
    if (loading || pin.length >= 6) return;
    setError("");
    const nextPin = pin + num;
    setPin(nextPin);
    
    if (nextPin.length === 6) {
      setLoading(true);
      const isValid = await verifyPin(nextPin);
      setLoading(false);
      
      if (isValid) {
         setPin("");
         onSuccess();
      } else {
         setError("Incorrect PIN. Please try again.");
         setPin(""); // clear to let them try again
      }
    }
  };

  const handleBackspace = () => {
    if (loading || pin.length === 0) return;
    setPin(pin.slice(0, -1));
    setError("");
  };

  const handleClose = () => {
    setPin("");
    setError("");
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerSpacer} />
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <HugeiconsIcon icon={Cancel01Icon} size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
          
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

          <View style={styles.pinIndicators}>
            {Array.from({ length: 6 }).map((_, i) => (
              <View key={i} style={[styles.pinBox, pin.length > i && styles.pinBoxFilled]} />
            ))}
          </View>
          
          <View style={styles.errorContainer}>
            {loading ? (
              <ActivityIndicator color="#173B8F" />
            ) : error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : null}
          </View>

          <CustomNumpad onPressNumber={handlePressNumber} onPressBackspace={handleBackspace} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  container: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 24,
    paddingBottom: 40,
    paddingHorizontal: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  headerSpacer: { width: 32 },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 32,
  },
  pinIndicators: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    marginBottom: 20,
    marginTop: 10,
  },
  pinBox: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#E5E7EB",
  },
  pinBoxFilled: {
    backgroundColor: "#173B8F",
  },
  errorContainer: {
    height: 24,
    marginBottom: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    color: "#EF4444",
    fontSize: 14,
  },
});
