import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  TextInput,
  Animated,
  Dimensions,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';

import { useLedgerStore } from '@/stores/ledgerStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { useUIStore } from '@/stores/uiStore';
import { getCategories } from '@/db/queries';
import { Colors } from '@/constants/colors';
import { NeoButton, NeoToggle, NeoInput, NeoPill } from '@/components/neo';
import { NeoErrorBanner } from '@/components/NeoErrorBanner';

const SCREEN_HEIGHT = Dimensions.get('window').height;

export default function AddExpenseSheet() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { currentLedger, addLog } = useLedgerStore();
  const categories = useCategoryStore((s) => s.categories);
  const setCategories = useCategoryStore((s) => s.setCategories);
  const setAddSheetOpen = useUIStore((s) => s.setAddSheetOpen);

  const [amount, setAmount] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState(() => {
    const cats = useCategoryStore.getState().categories;
    const defaultCat = cats.find((c) => c.is_default);
    return defaultCat?.id ?? cats[0]?.id ?? '';
  });
  const [description, setDescription] = useState('');
  const [splitIndex, setSplitIndex] = useState<0 | 1>(0); // 0 = HALF, 1 = FULL
  const [payerIndex, setPayerIndex] = useState<0 | 1>(0); // 0 = YOU, 1 = PARTNER
  const [error, setError] = useState('');
  const [slideAnim] = useState(() => new Animated.Value(SCREEN_HEIGHT));

  // Hydrate categories from DB on mount (default selection is seeded from the
  // eagerly-loaded store above, so no React setState is needed here)
  useEffect(() => {
    if (currentLedger?.ledger_key) {
      const dbCats = getCategories(db, currentLedger.ledger_key);
      setCategories(dbCats);
    }
  }, [db, currentLedger, setCategories]);

  // Slide-up animation on mount
  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  }, [slideAnim]);

  const close = () => {
    // Slide down before closing
    Animated.timing(slideAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      setAddSheetOpen(false);
    });
  };

  const handleLogExpense = async () => {
    const parsedAmount = parseFloat(amount.replace(/[^0-9.]/g, ''));
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert('INVALID AMOUNT', 'PLEASE ENTER A VALID POSITIVE NUMBER');
      return;
    }

    if (!selectedCategoryId) {
      Alert.alert('REQUIRED', 'PLEASE SELECT A CATEGORY');
      return;
    }

    if (!currentLedger?.ledger_key) {
      setError('NO ACTIVE LEDGER KEY DETECTED');
      return;
    }

    try {
      const myRole = currentLedger.role;
      const partnerRole = myRole === 'owner' ? 'member' : 'owner';
      const paidBy = payerIndex === 0 ? myRole : partnerRole;
      const splitType = (splitIndex === 0 ? 'half' : 'full') as 'half' | 'full';

      const newLog = {
        id: Crypto.randomUUID(),
        ledger_key: currentLedger.ledger_key,
        amount: parsedAmount,
        category_id: selectedCategoryId,
        description: description.trim() || null,
        paid_by: paidBy,
        split_type: splitType,
        status: 'unsettled' as const,
        settlement_id: null,
        deleted_at: null,
      };

      // Write to local database and update Zustand store via store action
      await addLog(newLog);

      // Haptic + close sheet
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      close();
    } catch (error) {
      console.error(error);
      setError('FAILED TO SAVE EXPENSE.');
    }
  };

  const tabBarHeight = 56 + Math.max(insets.bottom, 10);

  return (
    <View style={[styles.overlay, { bottom: tabBarHeight }]}>
      {/* Backdrop */}
      <Pressable style={styles.backdrop} onPress={close} />

      {/* Bottom sheet */}
      <Animated.View
        style={[
          styles.sheet,
          { transform: [{ translateY: slideAnim }] },
        ]}
      >
        <View style={styles.dragHandle} />
        
        {/* Header with Title */}
        <Text style={styles.title}>ADD EXPENSE</Text>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <NeoErrorBanner
            message={error}
            onDismiss={() => setError('')}
            style={{ marginBottom: 16 }}
          />

          {/* Amount Input Zone */}
          <View style={styles.amountZone}>
            <Text style={styles.fieldLabelCentered}>AMOUNT</Text>
            <View style={styles.amountFieldContainer}>
              <Text style={styles.currencySymbol}>$</Text>
              <TextInput
                value={amount}
                onChangeText={(t) => setAmount(t.replace(/[^0-9.]/g, ''))}
                placeholder="0.00"
                keyboardType="decimal-pad"
                style={styles.amountInput}
                placeholderTextColor={Colors.surfaceContainerHighest}
                maxLength={10}
              />
            </View>
          </View>

          {/* Quick Tags (Category) */}
          <View style={styles.inputGroup}>
            <Text style={styles.fieldLabel}>CATEGORY</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.categoryScrollBg}
              contentContainerStyle={styles.categoryScroll}
            >
              {categories.map((cat) => (
                <NeoPill
                  key={cat.id}
                  selectable
                  selected={cat.id === selectedCategoryId}
                  onPress={() => setSelectedCategoryId(cat.id)}
                  label={cat.name}
                />
              ))}
            </ScrollView>
          </View>

          {/* Description Input */}
          <NeoInput
            label="WHAT'S THIS FOR?"
            value={description}
            onChangeText={setDescription}
            placeholder="e.g. Dinner at Luigi's"
            maxLength={50}
          />

          {/* Payer Selector */}
          <View style={[styles.inputGroup, { marginTop: 20 }]}>
            <Text style={styles.fieldLabel}>WHO PAID?</Text>
            <NeoToggle
              options={['YOU', 'PARTNER']}
              selectedIndex={payerIndex}
              onSelect={setPayerIndex}
            />
          </View>

          {/* Split Selector */}
          <View style={styles.inputGroup}>
            <Text style={styles.fieldLabel}>SPLIT TYPE</Text>
            <NeoToggle
              options={['HALF', 'FULL']}
              selectedIndex={splitIndex}
              onSelect={setSplitIndex}
            />
          </View>
        </ScrollView>

        <View style={[styles.bottomSection, { paddingBottom: 16 + insets.bottom }]}>
          {/* Primary Action */}
          <NeoButton
            title="LOG EXPENSE"
            onPress={handleLogExpense}
            variant="primary"
            fullWidth
            style={{ marginTop: 8 }}
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '92%',
    backgroundColor: Colors.surfaceContainerLowest,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderTopWidth: 3,
    borderColor: Colors.border,
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.surfaceContainerHighest,
    alignSelf: 'center',
    marginTop: 12,
  },
  title: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 24,
    color: Colors.onBackground,
    textAlign: 'center',
    paddingTop: 12,
    paddingBottom: 16,
  },
  scrollView: {
    flexShrink: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  bottomSection: {
    paddingHorizontal: 20,
  },

  // Form field styles
  amountZone: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginBottom: 16,
  },
  fieldLabelCentered: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    marginBottom: 8,
    textAlign: 'center',
  },
  amountFieldContainer: {
    position: 'relative',
    width: '100%',
    maxWidth: 280,
    height: 80,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 3,
    borderColor: Colors.border,
  },
  currencySymbol: {
    position: 'absolute',
    left: 16,
    top: 14,
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 40,
    color: Colors.onBackground,
    zIndex: 5,
  },
  amountInput: {
    width: '100%',
    height: '100%',
    textAlign: 'left',
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 40,
    color: Colors.onBackground,
    paddingLeft: 48,
  },
  inputGroup: {
    marginBottom: 20,
    width: '100%',
  },
  fieldLabel: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  categoryScrollBg: {
    marginHorizontal: -20,
  },
  categoryScroll: {
    paddingHorizontal: 20,
    paddingVertical: 4,
    gap: 8,
  },
});
