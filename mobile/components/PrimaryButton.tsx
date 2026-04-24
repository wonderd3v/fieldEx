import { TouchableOpacity, Text, ActivityIndicator } from 'react-native';

interface Props {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'danger' | 'success' | 'ghost';
}

const VARIANT_CLASSES = {
  primary: 'bg-indigo-600',
  danger:  'bg-red-500',
  success: 'bg-green-600',
  ghost:   'bg-gray-100',
};

const TEXT_CLASSES = {
  primary: 'text-white',
  danger:  'text-white',
  success: 'text-white',
  ghost:   'text-gray-700',
};

export default function PrimaryButton({
  label, onPress, loading = false, disabled = false, variant = 'primary',
}: Props) {
  const isDisabled = disabled || loading;
  const bg = VARIANT_CLASSES[variant];
  const tc = TEXT_CLASSES[variant];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.8}
      className={`${bg} rounded-xl py-4 items-center ${isDisabled ? 'opacity-50' : ''}`}
    >
      {loading
        ? <ActivityIndicator color={variant === 'ghost' ? '#374151' : '#ffffff'} />
        : <Text className={`${tc} font-semibold text-base`}>{label}</Text>}
    </TouchableOpacity>
  );
}
