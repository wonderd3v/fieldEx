import { useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { uploadTaskPhoto, deleteTaskPhoto, type TaskPhoto } from '../lib/api'
import { Camera, Trash2 } from 'lucide-react'
import AuthedImg from './AuthedImg'

interface Props {
  taskId: number
  visitId: number
  photos: TaskPhoto[]
  minPhotos: number | null
  disabled?: boolean
}

export default function PhotoUpload({ taskId, visitId, photos, minPhotos, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: ['visit-tasks', visitId] })

  const uploadMut = useMutation({
    mutationFn: (file: File) => uploadTaskPhoto(taskId, file),
    onSuccess: invalidate,
  })
  const deleteMut = useMutation({
    mutationFn: deleteTaskPhoto,
    onSuccess: invalidate,
  })

  return (
    <div className="mt-1">
      <div className="flex flex-wrap gap-2">
        {photos.map(p => (
          <div key={p.id} className="relative group w-16 h-16">
            <AuthedImg src={p.url} alt="evidencia" className="w-16 h-16 object-cover rounded border" />
            {!disabled && (
              <button type="button" onClick={() => deleteMut.mutate(p.id)}
                className="absolute top-0 right-0 hidden group-hover:flex bg-red-600 text-white rounded-full p-0.5">
                <Trash2 size={10} />
              </button>
            )}
          </div>
        ))}
        {!disabled && (
          <button type="button" onClick={() => inputRef.current?.click()}
            disabled={uploadMut.isPending}
            className="w-16 h-16 border-2 border-dashed border-gray-300 rounded flex items-center justify-center text-gray-400 hover:border-indigo-400 hover:text-indigo-500">
            <Camera size={20} />
          </button>
        )}
      </div>
      {minPhotos != null && (
        <p className="text-xs text-gray-400 mt-1">
          {photos.length}/{minPhotos} foto{minPhotos !== 1 ? 's' : ''} requerida{minPhotos !== 1 ? 's' : ''}
        </p>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) uploadMut.mutate(f); e.target.value = '' }} />
    </div>
  )
}
