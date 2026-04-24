import { View, Text, FlatList, RefreshControl, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { listVisits } from '../../lib/api';
import VisitCard from '../../components/VisitCard';
import ConnectivityBanner from '../../components/ConnectivityBanner';

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function VisitsScreen() {
  const today = todayISO();

  const { data: visits, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['visits', today],
    queryFn: () => listVisits(today).then((r) => r.data),
  });

  const dateLabel = new Date().toLocaleDateString('es', {
    weekday: 'long', day: 'numeric', month: 'long',
  });

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      {isError && <ConnectivityBanner onRetry={refetch} />}

      <FlatList
        data={visits ?? []}
        keyExtractor={(v) => String(v.id)}
        renderItem={({ item }) => <VisitCard visit={item} />}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={refetch}
            tintColor="#4f46e5"
          />
        }
        ListHeaderComponent={
          <Text className="text-gray-500 text-sm capitalize mx-4 mt-4 mb-2">
            {dateLabel}
          </Text>
        }
        ListEmptyComponent={
          !isError ? (
            <View className="items-center py-20">
              <Text className="text-gray-400 text-base">No hay visitas para hoy</Text>
            </View>
          ) : null
        }
        contentContainerStyle={{ paddingBottom: 24 }}
      />
    </View>
  );
}
