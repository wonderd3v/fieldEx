import { useState } from 'react';
import {
  View, Text, ScrollView, ActivityIndicator,
  TouchableOpacity, TextInput, Alert, Modal,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { listVisits, listVisitTasks, checkInVisit, checkOutVisit } from '../../../lib/api';
import StatusPill from '../../../components/StatusPill';
import PrimaryButton from '../../../components/PrimaryButton';
import ConnectivityBanner from '../../../components/ConnectivityBanner';
import TaskList from '../../../components/TaskList';

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type Tab = 'detalles' | 'tareas';

export default function VisitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const visitId = Number(id);
  const router = useRouter();
  const qc = useQueryClient();
  const today = todayISO();

  const [activeTab, setActiveTab] = useState<Tab>('detalles');
  const [notes, setNotes] = useState('');
  const [checkoutWarningVisible, setCheckoutWarningVisible] = useState(false);

  const { data: visits, isError, refetch } = useQuery({
    queryKey: ['visits', today],
    queryFn: () => listVisits(today).then((r) => r.data),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['visit-tasks', visitId],
    queryFn: () => listVisitTasks(visitId).then((r) => r.data),
    enabled: !!visitId,
  });

  const visit = visits?.find((v) => v.id === visitId);

  const invalidateVisits = () => {
    qc.invalidateQueries({ queryKey: ['visits', today] });
    qc.invalidateQueries({ queryKey: ['visit-tasks', visitId] });
  };

  const checkInMut = useMutation({
    mutationFn: async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        throw new Error('Permiso de ubicación requerido para hacer check-in.');
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return checkInVisit(visitId, {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });
    },
    onSuccess: () => {
      invalidateVisits();
      setActiveTab('tareas');
    },
    onError: (e: unknown) => {
      const axiosErr = e as { response?: { status?: number; data?: { message?: string } } };
      if (axiosErr?.response?.status === 422) {
        const msg = axiosErr.response.data?.message ?? 'No puedes hacer check-in desde esta ubicación.';
        Alert.alert('Error de check-in', msg);
      } else {
        const err = e as Error;
        Alert.alert('Error', err.message ?? 'Error desconocido');
      }
    },
  });

  const checkOutMut = useMutation({
    mutationFn: async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        throw new Error('Permiso de ubicación requerido para hacer check-out.');
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return checkOutVisit(visitId, {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        notes: notes.trim() || undefined,
      });
    },
    onSuccess: () => {
      invalidateVisits();
      setNotes('');
      setCheckoutWarningVisible(false);
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const handleCheckout = () => {
    const requiredIncomplete = tasks.filter(
      (t) => t.isRequired && t.status !== 'Completed' && t.status !== 'Approved'
    );
    if (requiredIncomplete.length > 0) {
      setCheckoutWarningVisible(true);
    } else {
      checkOutMut.mutate();
    }
  };

  if (!visits && !isError) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  if (isError) {
    return (
      <View className="flex-1 bg-gray-50">
        <ConnectivityBanner onRetry={refetch} />
      </View>
    );
  }

  if (!visit) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <Text className="text-gray-400">Visita no encontrada.</Text>
        <TouchableOpacity onPress={() => router.back()} className="mt-4">
          <Text className="text-indigo-600">Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const checkInTime = visit.checkInAt
    ? new Date(visit.checkInAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
    : null;
  const checkOutTime = visit.checkOutAt
    ? new Date(visit.checkOutAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <>
      <ScrollView className="flex-1 bg-gray-50">
        {/* Header card */}
        <View className="bg-white mx-4 mt-4 rounded-2xl p-4 border border-gray-100">
          <Text className="text-gray-900 text-lg font-bold mb-1">{visit.pdvName}</Text>
          <Text className="text-gray-500 text-sm mb-2">{visit.pdvAddress}</Text>
          <View className="flex-row items-center gap-2">
            <StatusPill status={visit.status} size="md" />
          </View>
        </View>

        {/* Tab switcher */}
        <View className="flex-row mx-4 mt-4 bg-gray-100 rounded-xl p-1">
          {(['detalles', 'tareas'] as Tab[]).map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              className={`flex-1 py-2 rounded-lg items-center ${
                activeTab === tab ? 'bg-white shadow-sm' : ''
              }`}
            >
              <Text
                className={`text-sm font-medium capitalize ${
                  activeTab === tab ? 'text-indigo-600' : 'text-gray-500'
                }`}
              >
                {tab === 'detalles' ? 'Detalles' : `Tareas${tasks.filter((t) => !t.isSystemTask).length ? ` (${tasks.filter((t) => !t.isSystemTask).length})` : ''}`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Detalles tab */}
        {activeTab === 'detalles' && (
          <View className="mx-4 mt-4 mb-6">
            <View className="bg-white rounded-2xl p-4 border border-gray-100 mb-4">
              <Row label="Fecha planificada" value={visit.plannedDate} />
              {checkInTime && <Row label="Check-in" value={checkInTime} />}
              {checkOutTime && <Row label="Check-out" value={checkOutTime} />}
              {visit.notes && <Row label="Notas" value={visit.notes} />}
              {visit.score != null && <Row label="Score Tienda Perfecta" value={`${visit.score}/100`} />}
            </View>

            {visit.status === 'Scheduled' && (
              <PrimaryButton
                label="Hacer check-in"
                onPress={() => checkInMut.mutate()}
                loading={checkInMut.isPending}
              />
            )}

            {visit.status === 'InProgress' && (
              <View className="gap-3">
                <Text className="text-gray-600 text-sm font-medium">Notas de cierre (opcional)</Text>
                <TextInput
                  className="bg-white border border-gray-200 rounded-xl px-4 py-3 text-gray-900 min-h-20"
                  placeholder="Observaciones de la visita..."
                  placeholderTextColor="#9ca3af"
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  textAlignVertical="top"
                  editable={!checkOutMut.isPending}
                />
                <PrimaryButton
                  label="Hacer check-out"
                  onPress={handleCheckout}
                  loading={checkOutMut.isPending}
                  variant="success"
                />
              </View>
            )}
          </View>
        )}

        {/* Tareas tab */}
        {activeTab === 'tareas' && (
          <View className="mx-4 mt-4 mb-6">
            <TaskList visitId={visitId} canComplete={visit.status === 'InProgress'} />
          </View>
        )}
      </ScrollView>

      {/* Checkout warning modal */}
      <Modal
        visible={checkoutWarningVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCheckoutWarningVisible(false)}
      >
        <View className="flex-1 bg-black/50 justify-center px-6">
          <View className="bg-white rounded-2xl p-6">
            <Text className="text-gray-900 text-lg font-bold mb-2">Tareas pendientes</Text>
            <Text className="text-gray-600 text-sm mb-6">
              Tienes{' '}
              {tasks.filter((t) => t.isRequired && t.status !== 'Completed' && t.status !== 'Approved').length}{' '}
              tarea(s) requerida(s) sin completar. ¿Cerrar la visita de todas formas?
            </Text>
            <View className="gap-3">
              <PrimaryButton
                label="Sí, cerrar visita"
                onPress={() => checkOutMut.mutate()}
                loading={checkOutMut.isPending}
                variant="danger"
              />
              <PrimaryButton
                label="Cancelar"
                onPress={() => setCheckoutWarningVisible(false)}
                variant="ghost"
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between py-2 border-b border-gray-50 last:border-0">
      <Text className="text-gray-500 text-sm">{label}</Text>
      <Text className="text-gray-900 text-sm font-medium max-w-48 text-right">{value}</Text>
    </View>
  );
}
