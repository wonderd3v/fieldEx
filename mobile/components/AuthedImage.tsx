import { Image } from 'expo-image';
import { useAuth } from '../lib/authContext';

interface Props {
  uri: string;
  width?: number;
  height?: number;
  className?: string;
}

export default function AuthedImage({ uri, width = 80, height = 80, className }: Props) {
  const { token } = useAuth();

  return (
    <Image
      source={{
        uri,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      }}
      style={{ width, height, borderRadius: 8 }}
      contentFit="cover"
      className={className}
    />
  );
}
