import React from 'react';
import { Modal, View, Text, Pressable, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import { NeoButton } from './NeoButton';

interface NeoDialogAction {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'neutral' | 'reverse' | 'danger';
}

interface NeoDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  actions: NeoDialogAction[];
}

export function NeoDialog({
  open,
  onClose,
  title,
  description,
  actions,
}: NeoDialogProps) {
  return (
    <Modal
      transparent={true}
      visible={open}
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.dialogWrap} onPress={() => {}}>
          <View style={styles.shadow} />
          <View style={styles.dialog}>
            <Text style={styles.title}>{title}</Text>
            {description && <Text style={styles.description}>{description}</Text>}
            <View style={styles.actions}>
              {actions.map((action, index) => (
                <NeoButton
                  key={index}
                  title={action.label}
                  onPress={action.onPress}
                  variant={action.variant}
                />
              ))}
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  dialogWrap: {
    position: 'relative',
  },
  shadow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    backgroundColor: Colors.shadow,
  },
  dialog: {
    borderWidth: 3,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    padding: 20,
    minWidth: 280,
  },
  title: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 20,
    color: Colors.onBackground,
  },
  description: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    marginTop: 8,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 20,
    justifyContent: 'flex-end',
  },
});
