import sys

with open('src/features/iqub/IqubGroupDetail.tsx', 'r') as f:
    content = f.read()

target = """              <Text style={styles.heroBalanceLabel}>Group balance</Text>
              <Text style={styles.heroBalanceValue}>{formatETBFromMinor(group.balance_minor)}</Text>
            </View>
            <View style={styles.heroGoalBadge}>"""

replacement = """              <Text style={styles.heroBalanceLabel}>Group balance</Text>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
                <Text style={[styles.heroBalanceValue, { fontSize: 20, fontWeight: "500", marginBottom: 4, color: "rgba(255,255,255,0.9)" }]}>ETB</Text>
                <Text style={styles.heroBalanceValue}>{formatETBFromMinor(group.balance_minor).replace('ETB ', '')}</Text>
              </View>
            </View>
            <View style={styles.heroGoalBadge}>"""

if target in content:
    content = content.replace(target, replacement)
    with open('src/features/iqub/IqubGroupDetail.tsx', 'w') as f:
        f.write(content)
    print("Replaced hero balance successfully")
else:
    print("Target not found for hero balance")

