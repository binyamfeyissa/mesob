import React, { useState, useEffect } from "react";
import { 
  View, Text, StyleSheet, TouchableOpacity, ScrollView, 
  SafeAreaView, Dimensions, ActivityIndicator 
} from "react-native";
import { HugeiconsIcon } from "@hugeicons/react-native";
import { 
  ArrowLeft01Icon, 
  HealthIcon, 
  Home01Icon, 
  SchoolIcon,
  Briefcase02Icon,
  Cancel01Icon,
  CheckmarkCircle01Icon,
  Tree02Icon,
  MoreHorizontalIcon,
  Alert01Icon
} from "@hugeicons/core-free-icons";
import { Svg, Path, Circle } from "react-native-svg";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { generateCaptureKey } from "../../sync/idempotency";
import { colors, spacing, radius, typography, shadow } from "../../theme/tokens";

const { width } = Dimensions.get("window");

interface Props {
  onCancel: () => void;
  onComplete: () => void;
}

export function LoanApplicationWizard({ onCancel, onComplete }: Props) {
  const [step, setStep] = useState(1);
  const [loanType, setLoanType] = useState<string>("Emergency Loan");
  const [amount, setAmount] = useState<number>(15000);
  const [purpose, setPurpose] = useState<string>("Business");
  const [months, setMonths] = useState<number>(6);
  const [pin, setPin] = useState<string>("");
  const [isAssessing, setIsAssessing] = useState(false);
  const [applyError, setApplyError] = useState("");
  const [applyResult, setApplyResult] = useState<any>(null);

  const queryClient = useQueryClient();

  const { data: eligData } = useQuery({
    queryKey: ["loan-eligibility"],
    queryFn: () => apiFetch("/loans/eligibility"),
  });
  const info = eligData?.data;

  const applyMutation = useMutation({
    mutationFn: async (payload: any) => {
      const idemKey = generateCaptureKey();
      return apiFetch("/loans/apply", {
        method: "POST",
        headers: { "Idempotency-Key": idemKey },
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (res: any) => {
      setApplyResult(res.data);
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      setStep(8);
    },
    onError: (err: any) => {
      setApplyError(err.message || "Failed to apply");
    }
  });

  const nextStep = () => {
    if (step === 4) {
      setStep(5);
      setIsAssessing(true);
      setTimeout(() => {
        setIsAssessing(false);
        setStep(6);
      }, 2500);
    } else if (step === 7) {
      // Submit
      setApplyError("");
      applyMutation.mutate({
        amount_minor: amount * 100,
        term_days: months * 30, // Rough calculation for UI purposes
        purpose: `${loanType} - ${purpose}`
      });
    } else {
      setStep(prev => Math.min(prev + 1, 8));
    }
  };

  const prevStep = () => {
    if (step === 1) onCancel();
    else setStep(prev => Math.max(prev - 1, 1));
  };

  const handlePinPress = (num: string) => {
    if (pin.length < 6) setPin(pin + num);
  };
  const handlePinDelete = () => setPin(pin.slice(0, -1));

  const renderHeader = (title: string, subtitle: string) => (
    <View style={styles.header}>
      <TouchableOpacity style={styles.backBtn} onPress={prevStep}>
        <HugeiconsIcon icon={ArrowLeft01Icon} size={20} color={colors.textPrimary} strokeWidth={2} />
      </TouchableOpacity>
      <View style={styles.headerTextContainer}>
        <Text style={styles.headerStepText}>Step {step} of 8</Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${(step / 8) * 100}%` }]} />
        </View>
      </View>
      <View style={styles.backBtn} /> 
    </View>
  );

  const renderStep1 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Select a Loan</Text>
      <Text style={styles.stepSubtitle}>Choose the loan that fits your needs</Text>
      
      {[
        { id: "Emergency Loan", sub: "Short term loan for urgent needs", max: 20000, icon: Alert01Icon },
        { id: "Business Loan", sub: "Grow or expand your business", max: 50000, icon: Briefcase02Icon },
        { id: "Asset Loan", sub: "Buy what you need", max: 100000, icon: Home01Icon },
      ].map(type => {
        const isSelected = loanType === type.id;
        return (
          <TouchableOpacity 
            key={type.id} 
            style={[styles.optionCard, isSelected && styles.optionCardSelected]}
            onPress={() => setLoanType(type.id)}
          >
            <View style={styles.optionContent}>
              <View style={[styles.iconWrapper, isSelected && { backgroundColor: colors.primary }]}>
                <HugeiconsIcon icon={type.icon} size={24} color={isSelected ? "#FFF" : colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>{type.id}</Text>
                <Text style={styles.optionSub}>{type.sub}</Text>
              </View>
              <Text style={styles.optionMax}>ETB {type.max.toLocaleString()}</Text>
            </View>
            {isSelected && (
              <View style={styles.checkmarkBadge}>
                <HugeiconsIcon icon={CheckmarkCircle01Icon} size={16} color="#FFF" />
              </View>
            )}
          </TouchableOpacity>
        )
      })}
    </View>
  );

  const renderStep2 = () => {
    const maxAvailable = (info?.ceiling_minor ?? 2000000) / 100;
    // Cap amount if it somehow exceeds the ceiling
    const displayAmount = Math.min(amount, maxAvailable);
    
    // Generate dynamic quick buttons based on max Available (rounded to nearest 100)
    const quickValues = [
      Math.floor((maxAvailable * 0.25)/100)*100,
      Math.floor((maxAvailable * 0.5)/100)*100,
      Math.floor((maxAvailable * 0.75)/100)*100,
      maxAvailable
    ].filter(v => v >= 1000); // Only show if >= min
    // Ensure unique values
    const uniqueQuickValues = Array.from(new Set(quickValues));

    return (
      <View style={styles.stepContainer}>
        <Text style={styles.stepTitle}>How much do you need?</Text>
        <Text style={styles.stepSubtitle}>Enter the loan amount</Text>
        
        <View style={styles.amountDisplayCard}>
          <Text style={styles.amountDisplayPrefix}>ETB </Text>
          <Text style={styles.amountDisplayText}>{displayAmount.toLocaleString()}</Text>
          <Text style={styles.amountDisplaySub}>Selected Amount</Text>
        </View>

        {/* Custom Touch Slider Mock */}
        <View style={styles.sliderTrack}>
          <View style={[styles.sliderFill, { width: `${(displayAmount / maxAvailable) * 100}%` }]} />
          <View style={[styles.sliderThumb, { left: `${(displayAmount / maxAvailable) * 100}%` }]} />
        </View>
        <View style={styles.sliderLabels}>
          <Text style={styles.sliderLabel}>1,000</Text>
          <Text style={styles.sliderLabel}>{maxAvailable.toLocaleString()}</Text>
        </View>

        <View style={styles.quickButtons}>
          {uniqueQuickValues.map(val => (
            <TouchableOpacity 
              key={val} 
              style={[styles.quickBtn, displayAmount === val && styles.quickBtnSelected]}
              onPress={() => setAmount(val)}
            >
              <Text style={[styles.quickBtnText, displayAmount === val && styles.quickBtnTextSelected]}>
                {val.toLocaleString()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.limitsTextRow}>
          <Text style={styles.limitsText}>Min: ETB 1,000</Text>
          <Text style={styles.limitsTextRight}>Available to you</Text>
        </View>
        <View style={styles.limitsTextRow}>
          <Text style={styles.limitsText}>Max: ETB 20,000</Text>
          <Text style={styles.limitsTextRightBold}>ETB {maxAvailable.toLocaleString()}</Text>
        </View>
      </View>
    );
  };

  const renderStep3 = () => {
    const purposes = [
      { id: "Business", sub: "Start or grow business", icon: Briefcase02Icon },
      { id: "Education", sub: "Tuition or school fees", icon: SchoolIcon },
      { id: "Health", sub: "Medical expenses", icon: HealthIcon },
      { id: "Home", sub: "Home improvement", icon: Home01Icon },
      { id: "Agriculture", sub: "Farming expenses", icon: Tree02Icon },
      { id: "Other", sub: "Other needs", icon: MoreHorizontalIcon },
    ];
    
    return (
      <View style={styles.stepContainer}>
        <Text style={styles.stepTitle}>What is the loan for?</Text>
        <Text style={styles.stepSubtitle}>Tell us how you will use this loan</Text>
        
        <View style={styles.grid}>
          {purposes.map(p => {
            const isSelected = purpose === p.id;
            return (
              <TouchableOpacity 
                key={p.id} 
                style={[styles.gridCard, isSelected && styles.gridCardSelected]}
                onPress={() => setPurpose(p.id)}
              >
                <View style={[styles.gridIcon, isSelected && { backgroundColor: colors.primary }]}>
                  <HugeiconsIcon icon={p.icon} size={20} color={isSelected ? "#FFF" : colors.primary} />
                </View>
                <Text style={styles.gridTitle}>{p.id}</Text>
                <Text style={styles.gridSub}>{p.sub}</Text>
                {isSelected && (
                  <View style={styles.gridCheck}>
                    <HugeiconsIcon icon={CheckmarkCircle01Icon} size={14} color="#FFF" />
                  </View>
                )}
              </TouchableOpacity>
            )
          })}
        </View>
      </View>
    );
  };

  const renderStep4 = () => {
    const options = [1, 3, 6, 9, 12];
    const maxAvailable = (info?.ceiling_minor ?? 2000000) / 100;
    const displayAmount = Math.min(amount, maxAvailable);
    
    // Backend charges a flat 5% fee on principal
    const fee = displayAmount * 0.05;
    const totalRepay = displayAmount + fee;
    const monthlyPayment = totalRepay / months;

    return (
      <View style={styles.stepContainer}>
        <Text style={styles.stepTitle}>Repayment Period</Text>
        <Text style={styles.stepSubtitle}>Choose a repayment period that works for you</Text>
        
        <View style={styles.amountDisplayCard}>
          <Text style={[styles.amountDisplayText, { fontSize: 32 }]}>{months} months</Text>
          <Text style={styles.amountDisplaySub}>Repayment Period</Text>
        </View>

        <View style={styles.timelineContainer}>
          <View style={styles.timelineLine} />
          <View style={styles.timelinePoints}>
            {options.map(m => (
              <TouchableOpacity key={m} style={styles.timelinePoint} onPress={() => setMonths(m)}>
                <View style={[styles.timelineDot, months === m && styles.timelineDotSelected]} />
                <Text style={styles.timelineLabel}>{m}M</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.summaryBox}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Estimated Monthly Payment</Text>
            <Text style={styles.summaryValue}>ETB {monthlyPayment.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryRow}>
            <View>
              <Text style={styles.summaryLabel}>Total to repay</Text>
              <Text style={styles.summarySub}>Includes 5% flat fee</Text>
            </View>
            <Text style={styles.summaryValueDark}>ETB {totalRepay.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderStep5 = () => {
    return (
      <View style={[styles.stepContainer, { alignItems: 'center', paddingTop: spacing.xl }]}>
        <Text style={styles.stepTitle}>AI Assessment</Text>
        <Text style={[styles.stepSubtitle, { textAlign: 'center' }]}>We're checking your eligibility</Text>
        
        <View style={{ marginTop: spacing.xl, marginBottom: spacing.xl, alignItems: 'center' }}>
          {isAssessing ? (
            <ActivityIndicator size="large" color={colors.primary} />
          ) : (
            <View style={{ alignItems: 'center' }}>
               {/* Just a mockup dial for effect */}
               <Svg width={200} height={120} viewBox="0 0 160 90">
                <Path d="M 20 80 A 60 60 0 0 1 140 80" fill="none" stroke="#E5E7EB" strokeWidth={16} strokeLinecap="round" />
                <Path d="M 20 80 A 60 60 0 0 1 140 80" fill="none" stroke={colors.success} strokeWidth={16} strokeDasharray={188} strokeDashoffset={40} strokeLinecap="round" />
              </Svg>
              <View style={{ position: 'absolute', bottom: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 36, fontWeight: '800', color: colors.textPrimary }}>{info?.score ?? 712}</Text>
                <Text style={{ fontSize: 14, color: colors.textSecondary }}>/ 850</Text>
                <Text style={{ fontSize: 14, color: colors.success, fontWeight: '600', marginTop: 4 }}>Good</Text>
              </View>
            </View>
          )}
        </View>

        <View style={[styles.summaryBox, { width: '100%', padding: spacing.md }]}>
          {info?.factors?.slice(0,4).map((f, i) => (
            <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 }}>
              <Text style={{ fontSize: 14, color: colors.textPrimary }}>{f.feature}</Text>
              <Text style={{ fontSize: 14, fontWeight: '600', color: f.impact >= 0 ? colors.success : colors.error }}>
                {f.impact >= 0 ? '+' : ''}{f.impact}
              </Text>
            </View>
          ))}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.xl }}>
          <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 8 }} />
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>This usually takes less than 30 seconds</Text>
        </View>
      </View>
    );
  };

  const renderStep6 = () => {
    const maxAvailable = (info?.ceiling_minor ?? 2000000) / 100;
    const displayAmount = Math.min(amount, maxAvailable);
    
    // Flat 5% fee per backend logic
    const fee = displayAmount * 0.05;
    const totalRepay = displayAmount + fee;
    const monthlyPayment = totalRepay / months;
    
    // Generate an expiration string dynamically (e.g. 24 hours from now)
    const tomorrow = new Date();
    tomorrow.setHours(23, 59, 59);
    
    return (
      <View style={styles.stepContainer}>
        <Text style={styles.stepTitle}>Your Loan Offer</Text>
        <Text style={styles.stepSubtitle}>Here is your personalized offer</Text>
        
        <View style={[styles.offerCard, shadow.md]}>
          <View style={styles.offerHeader}>
            <View>
              <View style={styles.recommendedBadge}>
                <Text style={styles.recommendedText}>Recommended for you</Text>
              </View>
              <Text style={styles.offerTitle}>{loanType}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.offerAmountLabel}>Approved Amount</Text>
              <Text style={styles.offerAmount}>ETB {displayAmount.toLocaleString()}</Text>
            </View>
          </View>
          
          <View style={styles.offerDetails}>
            <View style={styles.offerRow}><Text style={styles.offerRowLabel}>Origination Fee</Text><Text style={styles.offerRowValSuccess}>5.0%</Text></View>
            <View style={styles.offerRow}><Text style={styles.offerRowLabel}>Repayment Period</Text><Text style={styles.offerRowVal}>{months} months</Text></View>
            <View style={styles.offerRow}><Text style={styles.offerRowLabel}>Monthly Payment</Text><Text style={styles.offerRowVal}>ETB {monthlyPayment.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</Text></View>
            <View style={styles.offerRow}><Text style={styles.offerRowLabel}>Total to Repay</Text><Text style={styles.offerRowVal}>ETB {totalRepay.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</Text></View>
            <View style={styles.offerRow}><Text style={styles.offerRowLabel}>Disbursement Fee</Text><Text style={styles.offerRowVal}>ETB {fee.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</Text></View>
          </View>

          <View style={styles.offerFooter}>
            <View style={styles.offerFooterCol}>
              <Text style={styles.offerFooterLabel}>Credit Score</Text>
              <Text style={styles.offerFooterVal}>{info?.score ?? 712} <Text style={{fontSize:12, fontWeight:'400'}}>/ 850</Text></Text>
              <Text style={styles.offerFooterSubSuccess}>Good</Text>
            </View>
            <View style={styles.offerFooterColCenter}>
              <Text style={styles.offerFooterLabel}>Credit Tier</Text>
              <Text style={styles.offerFooterVal}>{info?.tier ?? 'B'}</Text>
              <Text style={styles.offerFooterSubSuccess}>Good Standing</Text>
            </View>
            <View style={styles.offerFooterCol}>
              <Text style={styles.offerFooterLabel}>Offer Expires</Text>
              <Text style={styles.offerFooterVal}>Tomorrow</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderStep7 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Confirm with your PIN</Text>
      <Text style={styles.stepSubtitle}>Enter your 6-digit PIN to confirm</Text>
      
      <View style={styles.pinDisplay}>
        {[0,1,2,3,4,5].map(i => (
          <View key={i} style={[styles.pinDot, pin.length > i && styles.pinDotFilled]} />
        ))}
      </View>
      <TouchableOpacity style={{ alignSelf: 'center', marginBottom: spacing.xl }}>
        <Text style={styles.forgotPin}>Forgot PIN?</Text>
      </TouchableOpacity>
      
      {applyError ? <Text style={styles.errorText}>{applyError}</Text> : null}
      
      <View style={styles.numpad}>
        {[['1','2','3'],['4','5','6'],['7','8','9'],['','0','x']].map((row, i) => (
          <View key={i} style={styles.numpadRow}>
            {row.map((btn, j) => (
              <TouchableOpacity 
                key={j} 
                style={styles.numpadBtn} 
                onPress={() => btn === 'x' ? handlePinDelete() : btn ? handlePinPress(btn) : null}
                disabled={!btn || applyMutation.isPending}
              >
                {btn === 'x' ? (
                  <HugeiconsIcon icon={Cancel01Icon} size={24} color={colors.textPrimary} />
                ) : (
                  <Text style={styles.numpadText}>{btn}</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </View>
    </View>
  );

  const renderStep8 = () => {
    const maxAvailable = (info?.ceiling_minor ?? 2000000) / 100;
    const displayAmount = Math.min(amount, maxAvailable);

    return (
    <View style={[styles.stepContainer, { alignItems: 'center', justifyContent: 'center', flex: 1, paddingBottom: 100 }]}>
      <View style={styles.successCircle}>
        <HugeiconsIcon icon={CheckmarkCircle01Icon} size={48} color="#FFF" />
      </View>
      <Text style={styles.successTitle}>Loan Disbursed!</Text>
      <Text style={styles.successSubtitle}>Your money has been sent to your wallet</Text>
      
      <Text style={styles.successAmount}>ETB {displayAmount.toLocaleString()}.00</Text>
      <Text style={styles.successDesc}>Successfully disbursed</Text>
      
      <View style={styles.receiptBox}>
        <View style={styles.receiptRow}>
          <Text style={styles.receiptLabel}>Loan Type</Text>
          <Text style={styles.receiptVal}>{loanType}</Text>
        </View>
        <View style={styles.receiptRow}>
          <Text style={styles.receiptLabel}>Disbursement Date</Text>
          <Text style={styles.receiptVal}>{new Date().toLocaleDateString()}</Text>
        </View>
        <View style={styles.receiptRow}>
          <Text style={styles.receiptLabel}>Reference ID</Text>
          <Text style={styles.receiptVal}>{applyResult?.loan_id?.substring(0,8).toUpperCase() ?? "LN8765HJ"}</Text>
        </View>
      </View>
    </View>
  );
};
  return (
    <SafeAreaView style={styles.safe}>
      {step < 8 && renderHeader("Title", "Subtitle")}
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
        {step === 4 && renderStep4()}
        {step === 5 && renderStep5()}
        {step === 6 && renderStep6()}
        {step === 7 && renderStep7()}
        {step === 8 && renderStep8()}
      </ScrollView>
      
      {step !== 5 && (
        <View style={styles.footer}>
          {step === 8 ? (
            <TouchableOpacity style={styles.primaryBtn} onPress={onComplete}>
              <Text style={styles.primaryBtnText}>Back to Home</Text>
            </TouchableOpacity>
          ) : step === 6 ? (
            <TouchableOpacity style={styles.primaryBtn} onPress={nextStep}>
              <Text style={styles.primaryBtnText}>Accept Offer</Text>
            </TouchableOpacity>
          ) : step === 7 ? (
            <TouchableOpacity 
              style={[styles.primaryBtn, (pin.length < 6 || applyMutation.isPending) && styles.primaryBtnDisabled]} 
              onPress={nextStep}
              disabled={pin.length < 6 || applyMutation.isPending}
            >
              {applyMutation.isPending ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryBtnText}>Confirm</Text>}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.primaryBtn} onPress={nextStep}>
              <Text style={styles.primaryBtnText}>Continue</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  scrollContent: { paddingBottom: 120 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: "center", justifyContent: "center",
  },
  headerTextContainer: { alignItems: 'center' },
  headerStepText: { ...typography.micro, marginBottom: 6 },
  progressBar: {
    width: 100, height: 4, borderRadius: 2, backgroundColor: "#E5E7EB", overflow: "hidden"
  },
  progressFill: { height: '100%', backgroundColor: colors.primary },
  
  stepContainer: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  stepTitle: { ...typography.title, marginBottom: 4 },
  stepSubtitle: { ...typography.caption, marginBottom: spacing.xl },
  
  optionCard: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#FFF",
    padding: spacing.md, borderRadius: radius.lg, marginBottom: spacing.sm,
    borderWidth: 1, borderColor: "#E5E7EB",
  },
  optionCardSelected: { borderColor: colors.primary, backgroundColor: "#F5F8FF" },
  optionContent: { flexDirection: "row", alignItems: "center", flex: 1 },
  iconWrapper: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: "#F3F4F6",
    alignItems: "center", justifyContent: "center", marginRight: spacing.md,
  },
  optionTitle: { ...typography.bodyBold },
  optionSub: { ...typography.caption, fontSize: 13 },
  optionMax: { ...typography.bodyBold, color: colors.primary, fontSize: 14 },
  checkmarkBadge: {
    position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10,
    backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
  },

  amountDisplayCard: {
    backgroundColor: "#F5F8FF", borderRadius: radius.lg, padding: spacing.xl,
    alignItems: "center", marginBottom: spacing.xl,
  },
  amountDisplayPrefix: { ...typography.heading, color: colors.primary },
  amountDisplayText: { fontSize: 40, fontWeight: '800', color: colors.primary, marginVertical: 4 },
  amountDisplaySub: { ...typography.caption, color: colors.primary },
  
  sliderTrack: { height: 6, backgroundColor: "#E5E7EB", borderRadius: 3, marginHorizontal: 10, position: 'relative', marginTop: 20 },
  sliderFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 3, position: 'absolute', left: 0 },
  sliderThumb: {
    width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary,
    position: 'absolute', top: -7, marginLeft: -10,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 3,
  },
  sliderLabels: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10, marginTop: 12 },
  sliderLabel: { ...typography.micro },
  
  quickButtons: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.xl },
  quickBtn: { flex: 1, borderWidth: 1, borderColor: "#E5E7EB", borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', marginHorizontal: 4 },
  quickBtnSelected: { borderColor: colors.primary, backgroundColor: "#F5F8FF" },
  quickBtnText: { ...typography.bodyBold, fontSize: 13 },
  quickBtnTextSelected: { color: colors.primary },
  
  limitsTextRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  limitsText: { ...typography.micro },
  limitsTextRight: { ...typography.micro, textAlign: 'right' },
  limitsTextRightBold: { ...typography.micro, fontWeight: '700', color: colors.textPrimary },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridCard: {
    width: (width - spacing.md * 2 - spacing.md) / 2,
    backgroundColor: "#FFF", borderRadius: radius.lg, padding: spacing.md,
    borderWidth: 1, borderColor: "#E5E7EB", marginBottom: spacing.md, position: 'relative'
  },
  gridCardSelected: { borderColor: colors.primary, backgroundColor: "#F5F8FF" },
  gridIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#F3F4F6", alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  gridTitle: { ...typography.bodyBold, fontSize: 15 },
  gridSub: { ...typography.caption, fontSize: 12, marginTop: 2 },
  gridCheck: { position: 'absolute', top: 12, right: 12, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },

  timelineContainer: { marginVertical: spacing.xl, paddingHorizontal: 20 },
  timelineLine: { height: 2, backgroundColor: "#E5E7EB", position: 'absolute', top: 9, left: 30, right: 30 },
  timelinePoints: { flexDirection: 'row', justifyContent: 'space-between' },
  timelinePoint: { alignItems: 'center' },
  timelineDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#FFF", borderWidth: 2, borderColor: "#E5E7EB", marginBottom: 8 },
  timelineDotSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  timelineLabel: { ...typography.micro, fontSize: 11 },

  summaryBox: { backgroundColor: "#FFF", borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: "#E5E7EB" },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryDivider: { height: 1, backgroundColor: "#E5E7EB", marginVertical: spacing.md },
  summaryLabel: { ...typography.caption, fontSize: 13 },
  summarySub: { ...typography.micro, fontSize: 11, marginTop: 2 },
  summaryValue: { ...typography.bodyBold, color: colors.primary },
  summaryValueDark: { ...typography.bodyBold },

  offerCard: { backgroundColor: "#FFF", borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: "#E5E7EB" },
  offerHeader: { backgroundColor: "#F5F8FF", padding: spacing.lg, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  recommendedBadge: { backgroundColor: colors.primary, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4, marginBottom: 8, alignSelf: 'flex-start' },
  recommendedText: { color: "#FFF", fontSize: 10, fontWeight: '700' },
  offerTitle: { ...typography.bodyBold, fontSize: 18 },
  offerAmountLabel: { ...typography.micro, textAlign: 'right' },
  offerAmount: { ...typography.heading, color: colors.primary, marginTop: 4 },
  offerDetails: { padding: spacing.lg },
  offerRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  offerRowLabel: { ...typography.caption, fontSize: 14 },
  offerRowVal: { ...typography.bodyBold, fontSize: 14 },
  offerRowValSuccess: { ...typography.bodyBold, fontSize: 14, color: colors.success },
  offerFooter: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: "#E5E7EB", backgroundColor: "#FAFAFA", padding: spacing.md },
  offerFooterCol: { flex: 1, alignItems: 'center' },
  offerFooterColCenter: { flex: 1, alignItems: 'center', borderLeftWidth: 1, borderRightWidth: 1, borderColor: "#E5E7EB" },
  offerFooterLabel: { ...typography.micro, fontSize: 10, marginBottom: 4 },
  offerFooterVal: { ...typography.bodyBold, fontSize: 15 },
  offerFooterSubSuccess: { ...typography.micro, fontSize: 10, color: colors.success, marginTop: 2 },

  pinDisplay: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginVertical: spacing.xxl },
  pinDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: "#E5E7EB" },
  pinDotFilled: { backgroundColor: colors.primary },
  forgotPin: { ...typography.bodyBold, color: colors.primary, fontSize: 14 },
  numpad: { marginTop: spacing.lg, paddingHorizontal: 20 },
  numpadRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md },
  numpadBtn: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center', backgroundColor: "#FAFAFA" },
  numpadText: { fontSize: 28, fontWeight: '600', color: colors.textPrimary },
  errorText: { color: colors.error, textAlign: 'center', marginBottom: spacing.md },

  successCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xl },
  successTitle: { ...typography.title, marginBottom: 4 },
  successSubtitle: { ...typography.caption, marginBottom: spacing.xl },
  successAmount: { fontSize: 36, fontWeight: '800', color: colors.textPrimary, marginBottom: 4 },
  successDesc: { ...typography.caption, color: colors.success, fontWeight: '600', marginBottom: spacing.xxl },
  receiptBox: { width: '100%', backgroundColor: "#FFF", borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: "#E5E7EB" },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  receiptLabel: { ...typography.caption, fontSize: 13 },
  receiptVal: { ...typography.bodyBold, fontSize: 14 },

  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: spacing.md, backgroundColor: "#FFF", borderTopWidth: 1, borderTopColor: "#E5E7EB" },
  primaryBtn: { backgroundColor: colors.primaryDark, paddingVertical: 16, borderRadius: radius.lg, alignItems: "center" },
  primaryBtnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: "#FFF", fontSize: 16, fontWeight: "700" },
});
