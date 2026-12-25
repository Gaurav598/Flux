import React, {useEffect} from 'react';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider, useDispatch, useSelector} from 'react-redux';
import {store, AppDispatch, RootState} from './src/store';
import AppNavigator from './src/navigation/AppNavigator';
import {checkStoredSession} from './src/store/slices/authSlice';
import {FluxAlertProvider} from './src/context/AlertContext';
import {View, ActivityIndicator, StatusBar} from 'react-native';

const AppContent = () => {
  const dispatch = useDispatch<AppDispatch>();
  const {loading} = useSelector((state: RootState) => state.auth);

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
          backgroundColor: '#07080C',
        }}>
        <StatusBar barStyle="light-content" backgroundColor="#07080C" />
        <ActivityIndicator size="large" color="#F5B700" />
      </View>
    );
  }

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#07080C" />
      <AppNavigator />
    </>
  );
};

const App = () => {
  return (
    <SafeAreaProvider>
      <FluxAlertProvider>
        <Provider store={store}>
          <AppContent />
        </Provider>
      </FluxAlertProvider>
    </SafeAreaProvider>
  );
};

export default App;
