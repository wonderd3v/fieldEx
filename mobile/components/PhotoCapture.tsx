import { View, Text, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { uploadTaskPhoto, deleteTaskPhoto, type TaskPhoto } from '../lib/api';
import AuthedImage from './AuthedImage';

interface Props {
  taskId: number;
  visitId: number;
  photos: TaskPhoto[];
  minPhotos: number | null;
  disabled?: boolean;
}

export default function PhotoCapture({ taskId, visitId, photos, minPhotos, disabled = false }: Props) {
  const qc = useQueryClient();

  const invalidate = () => qc.invalidateQueries({ queryKey: ['visit-tasks', visitId] });

  const uploadMut = useMutation({
    mutationFn: (file: { uri: string; name: string; type: string }) =>
      uploadTaskPhoto(taskId, file),
    onSuccess: invalidate,
    onError: () => Alert.alert('Error', 'No se pudo subir la foto. Intenta de nuevo.'),
  });

  const deleteMut = useMutation({
    mutationFn: (photoId: number) => deleteTaskPhoto(photoId),
    onSuccess: invalidate,
    onError: () => Alert.alert('Error', 'No se pudo eliminar la foto.'),
  });

  const pickImage = async (source: 'camera' | 'library') => {
    let result: ImagePicker.ImagePickerResult;

    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permiso requerido', 'Necesitamos acceso a tu cámara.');
        return;
      }
      result = await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: false });
    } else {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permiso requerido', 'Necesitamos acceso a tus fotos.');
        return;
      }
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.7,
      });
    }

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    const ext = asset.uri.split('.').pop() ?? 'jpg';
    uploadMut.mutate({ uri: asset.uri, name: `photo.${ext}`, type: `image/${ext}` });
  };

  const confirmDelete = (photoId: number) => {
    Alert.alert(
      'Eliminar foto',
      '¿Eliminar esta foto?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => deleteMut.mutate(photoId) },
      ]
    );
  };

  return (
    <View className="mt-2">
      {/* Thumbnail grid */}
      {photos.length > 0 && (
        <View className="flex-row flex-wrap gap-2 mb-3">
          {photos.map((p) => (
            <TouchableOpacity
              key={p.id}
              onLongPress={() => !disabled && confirmDelete(p.id)}
              activeOpacity={0.8}
            >
              <AuthedImage uri={p.url} width={80} height={80} />
            </TouchableOpacity>
          ))}
        </View>
      )}

      {minPhotos != null && (
        <Text className="text-xs text-gray-400 mb-2">
          {photos.length}/{minPhotos} foto{minPhotos !== 1 ? 's' : ''} requerida{minPhotos !== 1 ? 's' : ''}
        </Text>
      )}

      {!disabled && (
        <View className="flex-row gap-2">
          <TouchableOpacity
            onPress={() => pickImage('camera')}
            disabled={uploadMut.isPending}
            className="flex-1 bg-indigo-50 border border-indigo-200 rounded-xl py-2.5 items-center"
          >
            {uploadMut.isPending
              ? <ActivityIndicator size="small" color="#4f46e5" />
              : <Text className="text-indigo-600 text-sm font-medium">Tomar foto</Text>}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => pickImage('library')}
            disabled={uploadMut.isPending}
            className="flex-1 bg-gray-50 border border-gray-200 rounded-xl py-2.5 items-center"
          >
            <Text className="text-gray-600 text-sm font-medium">Galería</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
