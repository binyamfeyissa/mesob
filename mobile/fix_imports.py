with open('src/features/iqub/IqubGroupDetail.tsx', 'r') as f:
    content = f.read()

separator_idx = content.find('/* -------------------------------------------------------------------------- */')
if separator_idx == -1:
    print("could not find separator")

correct_imports = """import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { apiFetch } from "../../api/client";
import { useAuthStore } from "../../lib/authStore";
import { generateCaptureKey } from "../../sync/idempotency";
import { PhoneInput, toFullMsisdn } from "../../components/PhoneInput";

import { HugeiconsIcon } from "@hugeicons/react-native";

import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  Delete01Icon,
  LockPasswordIcon,
  Notification01Icon,
  SentIcon,
  Share01Icon,
  SparklesIcon,
  Target02Icon,
  UserGroupIcon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons";

"""

with open('src/features/iqub/IqubGroupDetail.tsx', 'w') as f:
    f.write(correct_imports + content[separator_idx:])
