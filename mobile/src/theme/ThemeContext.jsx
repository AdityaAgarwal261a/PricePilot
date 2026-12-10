import { useColorScheme } from 'nativewind';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { getStoredThemeMode, setStoredThemeMode } from '../services/storage';

const ThemeContext = createContext({
  themeMode: 'system',
  resolvedScheme: 'light',
  setThemeMode: async () => {},
});

/**
 * Syncs NativeWind's dark/light class mode with AsyncStorage so the chosen
 * theme loads immediately on launch even if the local backend is offline.
 */
export function ThemeProvider({ children }) {
  const { colorScheme, setColorScheme } = useColorScheme();
  const [themeMode, setThemeModeState] = useState('system');

  useEffect(() => {
    getStoredThemeMode().then((saved) => {
      setThemeModeState(saved);
      setColorScheme(saved);
    });
  }, [setColorScheme]);

  async function setThemeMode(nextMode) {
    setThemeModeState(nextMode);
    setColorScheme(nextMode);
    await setStoredThemeMode(nextMode);
  }

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        resolvedScheme: colorScheme === 'dark' ? 'dark' : 'light',
        setThemeMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
