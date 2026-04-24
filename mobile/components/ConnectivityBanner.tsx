import { View, Text, TouchableOpacity } from 'react-native';

interface Props {
  onRetry?: () => void;
}

export default function ConnectivityBanner({ onRetry }: Props) {
  return (
    <View className="bg-red-50 border border-red-200 rounded-xl mx-4 mt-4 px-4 py-3 flex-row items-center justify-between">
      <Text className="text-red-600 text-sm flex-1">Sin conexión. Verifica tu red.</Text>
      {onRetry && (
        <TouchableOpacity onPress={onRetry} className="ml-3">
          <Text className="text-red-700 font-semibold text-sm">Reintentar</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
