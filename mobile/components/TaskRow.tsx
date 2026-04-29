import { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Switch, ActivityIndicator } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { completeVisitTask, type VisitTask } from '../lib/api';
import StatusPill from './StatusPill';
import PhotoCapture from './PhotoCapture';

interface Props {
  task: VisitTask;
  visitId: number;
  canComplete: boolean;
  locked?: boolean;
}

export default function TaskRow({ task, visitId, canComplete, locked = false }: Props) {
  const qc = useQueryClient();
  const [numVal, setNumVal] = useState(task.completedNumericValue?.toString() ?? '');
  const [textVal, setTextVal] = useState(task.completedTextValue ?? '');
  const [boolVal, setBoolVal] = useState(task.completedBool ?? false);

  const isActionable = canComplete && task.status !== 'Approved';
  const isDone = task.status === 'Completed' || task.status === 'Approved';

  const completeMut = useMutation({
    mutationFn: () => {
      const payload =
        task.type === 'Checklist' ? { completedBool: boolVal }
        : task.type === 'Numeric' ? { numericValue: parseFloat(numVal) || 0 }
        : task.type === 'Text'    ? { textValue: textVal }
        : {};
      return completeVisitTask(task.id, payload);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visit-tasks', visitId] }),
  });

  const canMarkComplete =
    task.type === 'Photo'
      ? (task.minPhotos == null || task.photos.length >= task.minPhotos)
      : true;

  return (
    <View className="relative mb-3">
    <View className="bg-white rounded-2xl p-4 border border-gray-100">
      {/* Header row */}
      <View className="flex-row items-start justify-between mb-1">
        <View className="flex-1 mr-2">
          <View className="flex-row items-center gap-1.5 flex-wrap">
            <Text className="text-gray-900 font-semibold text-sm">{task.title}</Text>
            {task.isRequired && (
              <Text className="text-red-500 text-xs">*</Text>
            )}
          </View>
          {task.description && (
            <Text className="text-gray-500 text-xs mt-0.5">{task.description}</Text>
          )}
        </View>
        <StatusPill status={task.status} />
      </View>

      {/* Rejection banner */}
      {task.status === 'Rejected' && task.reviewComment && (
        <View className="bg-red-50 rounded-lg px-3 py-2 mt-2 mb-2">
          <Text className="text-red-600 text-xs">Rechazada: {task.reviewComment}</Text>
        </View>
      )}

      {/* Input area (only when actionable and not done, or rejected = re-enter) */}
      {isActionable && (task.status === 'Pending' || task.status === 'Rejected') && (
        <View className="mt-3">
          {task.type === 'Checklist' && (
            <View className="flex-row items-center justify-between">
              <Text className="text-gray-700 text-sm">Completado</Text>
              <Switch
                value={boolVal}
                onValueChange={setBoolVal}
                trackColor={{ true: '#4f46e5' }}
                disabled={completeMut.isPending}
              />
            </View>
          )}

          {task.type === 'Numeric' && (
            <View className="flex-row items-center gap-2">
              <TextInput
                className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-gray-900 bg-gray-50"
                placeholder="0"
                placeholderTextColor="#9ca3af"
                keyboardType="decimal-pad"
                value={numVal}
                onChangeText={setNumVal}
                editable={!completeMut.isPending}
              />
              {task.numericUnit && (
                <Text className="text-gray-500 text-sm">{task.numericUnit}</Text>
              )}
            </View>
          )}

          {task.type === 'Text' && (
            <TextInput
              className="border border-gray-200 rounded-xl px-3 py-2.5 text-gray-900 bg-gray-50 min-h-16"
              placeholder="Descripción..."
              placeholderTextColor="#9ca3af"
              value={textVal}
              onChangeText={setTextVal}
              multiline
              textAlignVertical="top"
              editable={!completeMut.isPending}
            />
          )}

          {task.type === 'Photo' && (
            <PhotoCapture
              taskId={task.id}
              visitId={visitId}
              photos={task.photos}
              minPhotos={task.minPhotos}
              disabled={false}
            />
          )}

          {task.type !== 'Photo' && (
            <TouchableOpacity
              onPress={() => completeMut.mutate()}
              disabled={completeMut.isPending}
              className="mt-3 bg-indigo-600 rounded-xl py-2.5 items-center"
              activeOpacity={0.8}
            >
              {completeMut.isPending
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text className="text-white text-sm font-semibold">Marcar completada</Text>}
            </TouchableOpacity>
          )}

          {task.type === 'Photo' && canMarkComplete && (
            <TouchableOpacity
              onPress={() => completeMut.mutate()}
              disabled={completeMut.isPending}
              className="mt-3 bg-indigo-600 rounded-xl py-2.5 items-center"
              activeOpacity={0.8}
            >
              {completeMut.isPending
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text className="text-white text-sm font-semibold">Marcar completada</Text>}
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Read-only photo grid for done tasks */}
      {isDone && task.type === 'Photo' && task.photos.length > 0 && (
        <PhotoCapture
          taskId={task.id}
          visitId={visitId}
          photos={task.photos}
          minPhotos={task.minPhotos}
          disabled
        />
      )}
    </View>

    {/* Locked overlay — shown when arrival photo is pending */}
    {locked && (
      <View className="absolute inset-0 bg-white/80 rounded-2xl items-center justify-center px-4">
        <Text className="text-gray-500 text-xs text-center font-medium">
          Completa la foto de llegada primero
        </Text>
      </View>
    )}
    </View>
  );
}
