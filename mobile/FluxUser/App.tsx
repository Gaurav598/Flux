import React from 'react';
import {View, ActivityIndicator, StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider, useDispatch, useSelector} from 'react-redux';
import {store, RootState, AppDispatch} from './src/store';
import AppNavigator from './src/navigation/AppNavigator';
import {bootstrapAuth} from './src/store/thunks/authThunks';
import {FluxAlertProvider} from './src/context/AlertContext';
import './global.css';

const RootGate = () => {
  const dispatch = useDispatch<AppDispatch>();
  const {isInitialized} = useSelector((state: RootState) => state.auth);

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

const App = () => (
  <SafeAreaProvider>
    <FluxAlertProvider>
      <Provider store={store}>
        <RootGate />
      </Provider>
    </FluxAlertProvider>
  </SafeAreaProvider>
);

export default App;
