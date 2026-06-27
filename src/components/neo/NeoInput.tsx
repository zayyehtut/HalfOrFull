import React, { useState, ReactNode } from 'react';
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/colors';

interface NeoInputProps extends TextInputProps {
  label?: string;
  icon?: string;
  trailing?: ReactNode;
  disabled?: boolean;
  containerStyle?: ViewStyle;
}

export function NeoInput({
  label,
  icon,
  trailing,
  disabled = false,
  containerStyle,
  onFocus,
  onBlur,
  style,
  ...props
}: NeoInputProps) {
  const [isFocused, setIsFocused] = useState(false);

  const handleFocus = (e: any) => {
    setIsFocused(true);
    if (onFocus) onFocus(e);
  };

  const handleBlur = (e: any) => {
    setIsFocused(false);
    if (onBlur) onBlur(e);
  };

  const showFocusShadow = isFocused && !disabled;

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label && <Text style={[styles.label, disabled && styles.labelDisabled]}>{label.toUpperCase()}</Text>}

      <View style={styles.container}>
        {/* Hard Shadow */}
        <View
          style={[
            styles.shadow,
            showFocusShadow && styles.focusedShadow,
            disabled && styles.disabledShadow,
          ]}
        />

        {/* Input Field */}
        <View style={[styles.inputContainer, disabled && styles.inputContainerDisabled]}>
          {icon && (
            <MaterialIcons
              name={icon as any}
              size={20}
              color={disabled ? Colors.outline : Colors.outline}
              style={styles.icon}
            />
          )}
          <TextInput
            style={[styles.input, { paddingLeft: icon ? 8 : 16 }, disabled && styles.inputDisabled, style]}
            onFocus={handleFocus}
            onBlur={handleBlur}
            placeholderTextColor={Colors.outline}
            editable={!disabled}
            {...props}
          />
          {trailing && <View style={styles.trailing}>{trailing}</View>}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 16,
    alignSelf: 'stretch',
  },
  label: {
    fontFamily: 'Hanken-Grotesk-Bold',
    fontSize: 14,
    color: Colors.onSurfaceVariant,
    marginBottom: 6,
  },
  labelDisabled: {
    color: Colors.outline,
  },
  container: {
    position: 'relative',
    marginRight: 6,
    marginBottom: 6,
  },
  shadow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    backgroundColor: Colors.shadow,
  },
  focusedShadow: {
    backgroundColor: Colors.primaryContainer,
  },
  disabledShadow: {
    backgroundColor: Colors.outlineVariant,
  },
  inputContainer: {
    borderWidth: 3,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceContainerLowest,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputContainerDisabled: {
    backgroundColor: Colors.surfaceContainer,
    borderColor: Colors.outlineVariant,
  },
  icon: {
    marginLeft: 12,
  },
  input: {
    flex: 1,
    fontFamily: 'Hanken-Grotesk',
    paddingVertical: 12,
    paddingRight: 16,
    fontSize: 16,
    color: Colors.onBackground,
  },
  inputDisabled: {
    color: Colors.outline,
  },
  trailing: {
    marginRight: 4,
    marginLeft: 4,
  },
});
