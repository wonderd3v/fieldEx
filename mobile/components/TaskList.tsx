import { View, Text, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { listVisitTasks } from '../lib/api';
import TaskRow from './TaskRow';

interface Props {
  visitId: number;
  canComplete: boolean;
}

export default function TaskList({ visitId, canComplete }: Props) {
  const { data: tasks, isLoading } = useQuery({
    queryKey: ['visit-tasks', visitId],
    queryFn: () => listVisitTasks(visitId).then((r) => r.data),
    enabled: !!visitId,
  });

  if (isLoading) {
    return (
      <View className="py-8 items-center">
        <ActivityIndicator color="#4f46e5" />
      </View>
    );
  }

  if (!tasks || tasks.length === 0) {
    return (
      <View className="py-10 items-center">
        <Text className="text-gray-400 text-sm">No hay tareas para esta visita.</Text>
      </View>
    );
  }

  const required = tasks.filter((t) => t.isRequired);
  const done = required.filter(
    (t) => t.status === 'Completed' || t.status === 'Approved'
  );

  const arrivalPending = tasks.some((t) => t.isSystemTask && t.status === 'Pending');

  return (
    <View>
      <Text className="text-gray-500 text-xs mb-3">
        {done.length}/{required.length} tarea{required.length !== 1 ? 's' : ''} requerida{required.length !== 1 ? 's' : ''} completada{done.length !== 1 ? 's' : ''}
      </Text>
      {tasks.map((t) => (
        <TaskRow
          key={`${t.id}-${t.status}`}
          task={t}
          visitId={visitId}
          canComplete={canComplete}
          locked={!t.isSystemTask && arrivalPending}
        />
      ))}
    </View>
  );
}
