import { View, Text } from 'react-native';

const STATUS_MAP: Record<string, { label: string; bg: string; text: string }> = {
  Scheduled:  { label: 'Programada',  bg: 'bg-gray-100',   text: 'text-gray-600'  },
  InProgress: { label: 'En progreso', bg: 'bg-blue-100',   text: 'text-blue-700'  },
  Completed:  { label: 'Completada',  bg: 'bg-green-100',  text: 'text-green-700' },
  Missed:     { label: 'No cumplida', bg: 'bg-red-100',    text: 'text-red-700'   },
  Cancelled:  { label: 'Cancelada',   bg: 'bg-gray-100',   text: 'text-gray-500'  },
  Pending:    { label: 'Pendiente',   bg: 'bg-gray-100',   text: 'text-gray-600'  },
  Approved:   { label: 'Aprobada',    bg: 'bg-green-100',  text: 'text-green-700' },
  Rejected:   { label: 'Rechazada',   bg: 'bg-red-100',    text: 'text-red-700'   },
};

interface Props {
  status: string;
  size?: 'sm' | 'md';
}

export default function StatusPill({ status, size = 'sm' }: Props) {
  const cfg = STATUS_MAP[status] ?? { label: status, bg: 'bg-gray-100', text: 'text-gray-600' };
  const padding = size === 'md' ? 'px-3 py-1' : 'px-2 py-0.5';
  const fontSize = size === 'md' ? 'text-sm' : 'text-xs';

  return (
    <View className={`${cfg.bg} rounded-full ${padding} self-start`}>
      <Text className={`${cfg.text} ${fontSize} font-medium`}>{cfg.label}</Text>
    </View>
  );
}
