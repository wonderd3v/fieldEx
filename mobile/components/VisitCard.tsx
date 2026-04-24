import { View, Text, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import type { Visit } from '../lib/api';
import StatusPill from './StatusPill';

interface Props {
  visit: Visit;
}

export default function VisitCard({ visit }: Props) {
  const router = useRouter();

  const checkInTime = visit.checkInAt
    ? new Date(visit.checkInAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <TouchableOpacity
      onPress={() => router.push(`/(tabs)/visit/${visit.id}`)}
      activeOpacity={0.7}
      className="bg-white rounded-2xl mx-4 mb-3 p-4 shadow-sm border border-gray-100"
    >
      <View className="flex-row items-start justify-between mb-2">
        <Text className="text-gray-900 font-semibold text-base flex-1 mr-2" numberOfLines={1}>
          {visit.pdvName}
        </Text>
        <StatusPill status={visit.status} />
      </View>

      <Text className="text-gray-500 text-sm mb-1" numberOfLines={1}>
        {visit.pdvAddress}
      </Text>

      {checkInTime && (
        <Text className="text-indigo-600 text-xs font-medium mt-1">
          Check-in: {checkInTime}
        </Text>
      )}
    </TouchableOpacity>
  );
}
