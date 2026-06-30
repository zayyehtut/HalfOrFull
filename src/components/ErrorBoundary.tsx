import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';

import { NeoButton } from './neo';
import { Colors } from '../constants/colors';
import { Gap } from '../constants/spacing';
import { neoShadowStyle, neoBorder } from '@/components/neo/neoStyles';
import { resetAllStores } from '@/utils/resetAllStores';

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
    resetAllStores();
    router.replace('/onboarding');
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <View style={neoShadowStyle()} />
        <View style={[neoBorder, styles.card]}>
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
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.surface,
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
    marginBottom: Gap.textToCta,
  },
});
