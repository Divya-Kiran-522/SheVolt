import React from 'react';
import { Pressable, Text, ActivityIndicator, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius, spacing, font } from '../theme';

type Props = {
  title: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  testID?: string;
  icon?: React.ReactNode;
  style?: ViewStyle;
};

export default function Button({ title, onPress, loading, disabled, variant = 'primary', testID, icon, style }: Props) {
  const bg = variant === 'primary' ? colors.brandPrimary
    : variant === 'danger' ? colors.error
    : variant === 'secondary' ? colors.surfaceSecondary
    : 'transparent';
  const fg = variant === 'primary' || variant === 'danger' ? '#fff'
    : variant === 'secondary' ? colors.onSurface
    : colors.brandPrimary;
  const border = variant === 'ghost' ? colors.brandPrimary : 'transparent';

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor: border, borderWidth: variant === 'ghost' ? 1.5 : 0, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon}
          <Text style={[styles.label, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: font.lg, fontWeight: '700' },
});
