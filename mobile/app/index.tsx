import { Redirect } from 'expo-router';
import { useAuth } from '../lib/authContext';
import { ActivityIndicator, View } from 'react-native';

export default function Index() {
  const { token, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  return <Redirect href={token ? '/(tabs)/visits' : '/login'} />;
}
