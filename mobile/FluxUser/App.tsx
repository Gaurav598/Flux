import React from 'react';
import {View, ActivityIndicator, StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider, useDispatch, useSelector} from 'react-redux';
import {store, RootState, AppDispatch} from './src/store';
import AppNavigator from './src/navigation/AppNavigator';
import {bootstrapAuth} from './src/store/thunks/authThunks';
import {FluxAlertProvider} from './src/context/AlertContext';
import {ThemeProvider, useTheme} from './src/context/ThemeContext';
import './global.css';

const RootGate = () => {
  const dispatch = useDispatch<AppDispatch>();
  const {isInitialized} = useSelector((state: RootState) => state.auth);
  const {colors, isDark} = useTheme();

  React.useEffect(() => {
    dispatch(bootstrapAuth());
  }, [dispatch]);

  if (!isInitialized) {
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

const App = () => (
  <SafeAreaProvider>
    <ThemeProvider>
      <FluxAlertProvider>
        <Provider store={store}>
          <RootGate />
        </Provider>
      </FluxAlertProvider>
    </ThemeProvider>
  </SafeAreaProvider>
);

export default App;
