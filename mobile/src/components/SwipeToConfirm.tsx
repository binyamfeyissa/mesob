import React, { useRef, useState } from "react";
import { View, Text, StyleSheet, Animated, PanResponder, Dimensions } from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { colors, radius, spacing, shadow } from "../theme/tokens";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface SwipeToConfirmProps {
  onConfirm: () => void;
  title?: string;
  loading?: boolean;
}

export function SwipeToConfirm({ onConfirm, title = "Swipe to Confirm", loading = false }: SwipeToConfirmProps) {
  const containerWidth = SCREEN_WIDTH - spacing.lg * 2;
  const buttonWidth = 60;
  const maxSwipe = containerWidth - buttonWidth - 8;

  const [confirmed, setConfirmed] = useState(false);
  const pan = useRef(new Animated.ValueXY()).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !confirmed && !loading,
      onMoveShouldSetPanResponder: () => !confirmed && !loading,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dx > 0 && gestureState.dx <= maxSwipe) {
          pan.setValue({ x: gestureState.dx, y: 0 });
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx >= maxSwipe * 0.8) {
          // Confirm
          Animated.spring(pan, {
            toValue: { x: maxSwipe, y: 0 },
            useNativeDriver: false,
          }).start(() => {
            setConfirmed(true);
            onConfirm();
            
            // Reset after a delay if needed, though usually unmounts
            setTimeout(() => {
              setConfirmed(false);
              Animated.spring(pan, {
                toValue: { x: 0, y: 0 },
                useNativeDriver: false,
              }).start();
            }, 1000);
          });
        } else {
          // Snap back
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: false,
          }).start();
        }
      },
    })
  ).current;

  const bgOpacity = pan.x.interpolate({
    inputRange: [0, maxSwipe],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.activeBg, { opacity: bgOpacity }]} />
      <Text style={[styles.title, confirmed && { color: "#FFF" }]}>{loading ? "Processing..." : title}</Text>
      <Animated.View
        style={[
          styles.knob,
          {
            transform: [{ translateX: pan.x }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <HugeiconsIcon icon={ArrowRight01Icon} size={24} color={colors.textInverse} strokeWidth={2} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: 64,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: radius.pill,
    justifyContent: "center",
    alignItems: "center",
    padding: 4,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.borderTranslucent,
  },
  activeBg: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.primary,
  },
  title: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.textMutedInverse,
    letterSpacing: 0.5,
  },
  knob: {
    position: "absolute",
    left: 4,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
    ...shadow.card,
  },
});
