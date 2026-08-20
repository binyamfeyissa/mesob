import sys

with open('src/features/iqub/IqubGroupDetail.tsx', 'r') as f:
    content = f.read()

target = """                <Text style={styles.heroWhiteCardLabel}>Next collection</Text>
                <Text style={styles.heroWhiteCardValue}>{formatDate(cycle?.due_date)}</Text>
              </View>
            </View>

            <View style={styles.heroWhiteCardDivider} />

            <Pressable 
              style={styles.heroWhiteCardItem} 
              onPress={() => isLeader || isAgent ? setInviteModalVisible(true) : null}
            >
              <View style={styles.heroWhiteCardIconLight}>
                <HugeiconsIcon icon={Add01Icon} size={20} color="#173B8F" />
              </View>
              <View style={styles.heroWhiteCardTextWrap}>
                <Text style={styles.heroWhiteCardLabel}>Add / Invite</Text>
                <Text style={styles.heroWhiteCardValueRegular}>Manage group</Text>"""

replacement = """                <Text style={styles.heroWhiteCardLabel} numberOfLines={1}>Next collection</Text>
                <Text style={styles.heroWhiteCardValue} numberOfLines={1} adjustsFontSizeToFit>{formatDate(cycle?.due_date)}</Text>
              </View>
            </View>

            <View style={styles.heroWhiteCardDivider} />

            <Pressable 
              style={styles.heroWhiteCardItem} 
              onPress={() => isLeader || isAgent ? setInviteModalVisible(true) : null}
            >
              <View style={styles.heroWhiteCardIconLight}>
                <HugeiconsIcon icon={Add01Icon} size={20} color="#173B8F" />
              </View>
              <View style={styles.heroWhiteCardTextWrap}>
                <Text style={styles.heroWhiteCardLabel} numberOfLines={1}>Add / Invite</Text>
                <Text style={styles.heroWhiteCardValueRegular} numberOfLines={1} adjustsFontSizeToFit>Manage group</Text>"""

if target in content:
    content = content.replace(target, replacement)
    with open('src/features/iqub/IqubGroupDetail.tsx', 'w') as f:
        f.write(content)
    print("Replaced successfully")
else:
    print("Target not found")
