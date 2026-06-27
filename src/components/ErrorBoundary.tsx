import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';

import { NeoButton } from './neo';
import { Colors } from '../constants/colors';
import { useLedgerStore } from '../stores/ledgerStore';
import { useCategoryStore } from '../stores/categoryStore';
import { useSyncStore } from '../stores/syncStore';
import { useUIStore } from '../stores/uiStore';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught render error:', error, info);
  }

  handleReload = (): void => {
    useLedgerStore.getState().reset();
    useCategoryStore.getState().reset();
    useSyncStore.getState().reset();
    useUIStore.getState().setAddSheetOpen(false);
    useUIStore.getState().setKeyShareOpen(false);
    router.replace('/onboarding');
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <View style={styles.shadow} />
        <View style={styles.card}>
          <Text style={styles.headline}>SOMETHING WENT WRONG</Text>
          <Text style={styles.body}>
            The app crashed unexpectedly. Press reload to restart from the onboarding screen.
          </Text>
          <NeoButton title="RELOAD" onPress={this.handleReload} variant="primary" fullWidth />
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  shadow: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: -6,
    bottom: -6,
    backgroundColor: Colors.shadow,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.surface,
    borderWidth: 3,
    borderColor: Colors.border,
    padding: 24,
    alignItems: 'center',
  },
  headline: {
    fontFamily: 'Archivo-Narrow-Bold',
    fontSize: 28,
    color: Colors.onBackground,
    textAlign: 'center',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  body: {
    fontFamily: 'Hanken-Grotesk',
    fontSize: 16,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
});
