import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Monitor, Moon, Sun} from 'lucide-react-native';
import {ThemeMode, useTheme} from '../context/ThemeContext';

const OPTIONS: {id: ThemeMode; label: string; Icon: typeof Sun}[] = [
  {id: 'system', label: 'System', Icon: Monitor},
  {id: 'light', label: 'Light', Icon: Sun},
  {id: 'dark', label: 'Dark', Icon: Moon},
];

export const ThemeSelector: React.FC<{compact?: boolean}> = ({compact = false}) => {
  const {mode, colors, isDark, setMode} = useTheme();

  return (
    <View
      style={[
        styles.wrap,
        compact && styles.wrapCompact,
        {
          backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)',
          borderColor: colors.border,
        },
      ]}>
      {OPTIONS.map(({id, label, Icon}) => {
        const active = mode === id;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${label} theme`}
            accessibilityState={{selected: active}}
            onPress={() => setMode(id)}
            style={[
              styles.pill,
              compact && styles.pillCompact,
              active && {backgroundColor: colors.accent},
            ]}>
            <Icon
              size={compact ? 14 : 15}
              color={active ? colors.onAccent : colors.textSub}
              strokeWidth={2.2}
            />
            {!compact && (
              <Text
                style={[
                  styles.label,
                  {color: active ? colors.onAccent : colors.textSub},
                ]}>
                {label}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  wrapCompact: {
    alignSelf: 'flex-end',
    padding: 3,
    gap: 2,
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  pillCompact: {
    flex: 0,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});

export default ThemeSelector;
