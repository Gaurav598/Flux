import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {useColorScheme} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {darkColors, darkMapStyle, lightColors, lightMapStyle, ThemeColors} from '../theme';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  isDark: boolean;
  colors: ThemeColors;
  mapStyle: any[];
  setMode: (mode: ThemeMode) => void;
}

const STORAGE_KEY = '@flux_theme_mode';

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'system',
  resolved: 'dark',
  isDark: true,
  colors: darkColors,
  mapStyle: darkMapStyle,
  setMode: () => {},
});

export const ThemeProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(stored => {
        if (!active) {
          return;
        }
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
          setModeState(stored);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const setMode = (next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  };

  const resolved: ResolvedTheme =
    mode === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : mode;
  const isDark = resolved === 'dark';

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      resolved,
      isDark,
      colors: isDark ? darkColors : lightColors,
      mapStyle: isDark ? darkMapStyle : lightMapStyle,
      setMode,
    }),
    [mode, resolved, isDark],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);

export function useThemedStyles<T>(
  factory: (colors: ThemeColors, isDark: boolean) => T,
): T {
  const {colors, isDark} = useTheme();
  return useMemo(() => factory(colors, isDark), [factory, colors, isDark]);
}
