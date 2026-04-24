import { Tabs } from 'expo-router';
import { TouchableOpacity, Text } from 'react-native';
import { useAuth } from '../../lib/authContext';

export default function TabsLayout() {
  const { logout } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#4f46e5' },
        headerTintColor: '#ffffff',
        headerTitleStyle: { fontWeight: '600' },
        tabBarActiveTintColor: '#4f46e5',
        tabBarInactiveTintColor: '#9ca3af',
        tabBarStyle: { borderTopColor: '#f3f4f6' },
      }}
    >
      <Tabs.Screen
        name="visits"
        options={{
          title: 'Mis visitas',
          tabBarLabel: 'Visitas',
          headerRight: () => (
            <TouchableOpacity onPress={logout} className="mr-4">
              <Text className="text-white text-sm">Salir</Text>
            </TouchableOpacity>
          ),
        }}
      />
      <Tabs.Screen
        name="visit/[id]"
        options={{
          href: null,
          title: 'Detalle de visita',
        }}
      />
    </Tabs>
  );
}
