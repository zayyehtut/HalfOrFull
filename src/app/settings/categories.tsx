import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Pressable, Platform, Keyboard, LayoutAnimation } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NeoButton, NeoCard, NeoDialog, NeoHeader, NeoIconButton, NeoInput } from '@/components/neo';
import { NeoErrorBanner } from '@/components/NeoErrorBanner';
import { useLedgerStore } from '@/stores/ledgerStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { getCategories } from '@/db/queries';
import { Colors } from '@/constants/colors';
import { resolveIcon } from '@/utils/resolveIcon';
import * as Haptics from 'expo-haptics';

// Predefined set of icons the user can choose from for new categories
const AVAILABLE_ICONS = [
  'local_gas_station',
  'coffee',
  'home',
  'directions_car',
  'local_hospital',
  'school',
  'flight',
  'pets',
  'checkroom',
  'celebration',
  'wifi',
  'attach_money',
];


export default function CategoriesScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { currentLedger } = useLedgerStore();
  const { categories, setCategories, addCategory, removeCategory } = useCategoryStore();

  const [newCatName, setNewCatName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('coffee');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [categoryToDelete, setCategoryToDelete] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  // Track keyboard show/hide to shift the fixed bottom panel
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = Keyboard.addListener(showEvent, (e) => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setKeyboardHeight(e.endCoordinates.height);
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setKeyboardHeight(0);
    });

    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);

  // Load categories
  useEffect(() => {
    if (currentLedger?.ledger_key) {
      const dbCats = getCategories(db, currentLedger.ledger_key);
      setCategories(dbCats);
    }
  }, [db, currentLedger, setCategories]);

  const handleAddCategory = async () => {
    if (!newCatName.trim()) {
      Alert.alert('REQUIRED', 'PLEASE ENTER A CATEGORY NAME');
      return;
    }

    if (!currentLedger?.ledger_key) {
      setError('NO ACTIVE LEDGER DETECTED');
      return;
    }

    // Check if category name already exists
    const duplicate = categories.find(
      (c) => c.name.toLowerCase() === newCatName.trim().toLowerCase() && c.deleted_at == null
    );
    if (duplicate) {
      Alert.alert('DUPLICATE', 'A CATEGORY WITH THIS NAME ALREADY EXISTS');
      return;
    }

    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const categoryData = {
        ledger_key: currentLedger.ledger_key,
        name: newCatName.trim(),
        icon: selectedIcon,
      };

      // Write to database and add to store via store action
      await addCategory(categoryData);

      // Reset form
      setNewCatName('');
    } catch (error) {
      console.error(error);
      setError('FAILED TO CREATE CATEGORY');
    }
  };

  const handleDeleteCategory = (categoryId: string, name: string, isDefault: boolean) => {
    if (isDefault) {
      Alert.alert('RESTRICTED', 'THE "OTHER" CATEGORY CANNOT BE DELETED');
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setCategoryToDelete({ id: categoryId, name });
    setDeleteDialogOpen(true);
  };

  const confirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    if (!currentLedger?.ledger_key) {
      setDeleteDialogOpen(false);
      return;
    }
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await removeCategory(categoryToDelete.id);
      setDeleteDialogOpen(false);
      setCategoryToDelete(null);
    } catch (error) {
      console.error(error);
      setError('FAILED TO DELETE CATEGORY');
      setDeleteDialogOpen(false);
      setCategoryToDelete(null);
    }
  };

  const closeDeleteDialog = () => {
    setDeleteDialogOpen(false);
    setCategoryToDelete(null);
  };

  const activeCategories = categories.filter((c) => c.deleted_at == null);

  // When keyboard is open, offset the bottom panel by keyboard height.
  // Subtract safe area bottom since the keyboard replaces that space.
  const bottomOffset = keyboardHeight > 0
    ? keyboardHeight - insets.bottom
    : 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: Colors.background }]}>
      {/* Header */}
      <NeoHeader
        title="CATEGORIES"
        titleSize="small"
        backAction={() => router.back()}
      />

      {/* Main Scrollable Categories List */}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        <NeoErrorBanner
          message={error}
          onDismiss={() => setError('')}
          style={{ marginBottom: 16 }}
        />

        {/* Categories List */}
        <View style={styles.listContainer}>
          {activeCategories.map((item) => {
            const isProtected = item.is_default;
            const iconName = resolveIcon(item.icon);

            return (
              <NeoCard key={item.id}>
                <View style={styles.catRow}>
                  <View style={styles.catLeft}>
                    <View style={styles.iconBtn}>
                      <MaterialIcons name={iconName} size={24} color={Colors.onBackground} />
                    </View>
                    <Text style={styles.catNameText}>{item.name}</Text>
                  </View>

                  {!isProtected && (
                    <NeoIconButton
                      iconName="close"
                      variant="danger"
                      color={Colors.error}
                      size={20}
                      onPress={() => handleDeleteCategory(item.id, item.name, item.is_default)}
                    />
                  )}
                </View>
              </NeoCard>
            );
          })}
        </View>
      </ScrollView>

      {/* Create New Category Fixed Bottom Card */}
      <View style={[
        styles.fixedBottomContainer,
        {
          bottom: bottomOffset,
          paddingBottom: keyboardHeight > 0 ? 16 : (insets.bottom > 0 ? insets.bottom : 16),
        },
      ]}>
        <View style={styles.fixedBottomShadow} />
        <View style={styles.fixedBottomBorderBox}>
          <NeoInput
            label="CATEGORY NAME"
            value={newCatName}
            onChangeText={setNewCatName}
            placeholder="e.g. Travel"
            maxLength={25}
            trailing={<MaterialIcons name="edit" size={20} color={Colors.outline} />}
          />

          {/* Horizontal Icon Strip Picker */}
          <Text style={styles.fieldLabel}>NEW CATEGORY ICON</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.iconStrip}
            contentContainerStyle={styles.iconStripContent}
          >
            {AVAILABLE_ICONS.map((iconName) => {
              const isSelected = selectedIcon === iconName;
              const resolved = resolveIcon(iconName);
              return (
                <Pressable
                  key={iconName}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedIcon(iconName);
                  }}
                  style={[
                    styles.iconStripBtn,
                    isSelected ? styles.iconStripBtnSelected : styles.iconStripBtnUnselected,
                  ]}
                >
                  <MaterialIcons name={resolved} size={20} color={Colors.onBackground} />
                </Pressable>
              );
            })}
          </ScrollView>

          <NeoButton title="ADD CATEGORY" onPress={handleAddCategory} fullWidth />
        </View>
      </View>

      {/* Delete Confirmation Dialog */}
      <NeoDialog
        open={deleteDialogOpen}
        onClose={closeDeleteDialog}
        title="DELETE CATEGORY"
        description={
          categoryToDelete
            ? `ARE YOU SURE YOU WANT TO DELETE "${categoryToDelete.name.toUpperCase()}"?`
            : ''
        }
        actions={[
          { label: 'CANCEL', variant: 'secondary', onPress: closeDeleteDialog },
          { label: 'DELETE', variant: 'danger', onPress: confirmDeleteCategory },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 280, // slightly more height for icon strip bottom sheet
  },
  listContainer: {
    gap: 16,
    marginBottom: 16,
  },
  catRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  iconBtn: {
    width: 48,
    height: 48,
    borderWidth: 3,
    borderColor: Colors.border,
    backgroundColor: Colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catNameText: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 24,
    color: Colors.onBackground,
  },
  fixedBottomContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
  },
  fixedBottomShadow: {
    position: 'absolute',
    top: -6,
    left: 0,
    right: 0,
    height: 6,
    backgroundColor: Colors.shadow,
  },
  fixedBottomBorderBox: {
    borderTopWidth: 3,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    padding: 20,
  },
  fieldLabel: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  iconStrip: {
    marginBottom: 16,
    height: 48,
  },
  iconStripContent: {
    gap: 8,
    alignItems: 'center',
    paddingRight: 16,
  },
  iconStripBtn: {
    width: 48,
    height: 48,
    borderWidth: 3,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconStripBtnSelected: {
    backgroundColor: Colors.primaryContainer,
  },
  iconStripBtnUnselected: {
    backgroundColor: Colors.surface,
  },
});
