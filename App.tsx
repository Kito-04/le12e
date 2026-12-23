import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
// Une importation par graisse : seules ces 5 polices sont embarquées.
import { Saira_400Regular } from '@expo-google-fonts/saira/400Regular';
import { Saira_600SemiBold } from '@expo-google-fonts/saira/600SemiBold';
import { Saira_700Bold } from '@expo-google-fonts/saira/700Bold';
import { SairaCondensed_700Bold } from '@expo-google-fonts/saira-condensed/700Bold';
import { SairaCondensed_800ExtraBold } from '@expo-google-fonts/saira-condensed/800ExtraBold';
import { StoreProvider, useStore } from './src/store';
import { C } from './src/theme';
import { TabBar, Toast } from './src/ui';
import { Splash } from './src/Splash';
import { HomeScreen } from './src/screens/Home';
import { StandingsScreen } from './src/screens/Standings';
import { TeamsScreen } from './src/screens/Teams';
import { TeamSheet } from './src/screens/TeamSheet';

function Root() {
  const { ready, tab, heart } = useStore();
  const [splash, setSplash] = useState(true);
  const [splashRun, setSplashRun] = useState(0);
  const endSplash = useCallback(() => setSplash(false), []);
  const replay = useCallback(() => {
    setSplashRun((n) => n + 1);
    setSplash(true);
  }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  const darkHeader = heart.ink === '#FFFFFF';
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style={darkHeader ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        {tab === 'home' && <HomeScreen onReplayIntro={replay} />}
        {tab === 'table' && <StandingsScreen />}
        {tab === 'teams' && <TeamsScreen />}
      </View>
      <TabBar />
      <TeamSheet />
      <Toast />
      {splash && <Splash key={splashRun} onDone={endSplash} />}
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({ Saira_400Regular, Saira_600SemiBold, Saira_700Bold, SairaCondensed_700Bold, SairaCondensed_800ExtraBold });
  if (!fontsLoaded) return null;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
