import React, {useEffect} from 'react';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider, useDispatch, useSelector} from 'react-redux';
import {store, AppDispatch, RootState} from './src/store';
import AppNavigator from './src/navigation/AppNavigator';
import {checkStoredSession} from './src/store/slices/authSlice';
import {FluxAlertProvider} from './src/context/AlertContext';
import {ThemeProvider, useTheme} from './src/context/ThemeContext';
import {View, ActivityIndicator, StatusBar} from 'react-native';

const AppContent = () => {
  const dispatch = useDispatch<AppDispatch>();
  const {loading} = useSelector((state: RootState) => state.auth);
  const {colors, isDark} = useTheme();

  useEffect(() => {
    dispatch(checkStoredSession());
  }, [dispatch]);

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: colors.bg,
        }}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={colors.bg}
        />
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.bg}
      />
      <AppNavigator />
    </>
  );
};

const App = () => {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <FluxAlertProvider>
          <Provider store={store}>
            <AppContent />
          </Provider>
        </FluxAlertProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
};

export default App;
