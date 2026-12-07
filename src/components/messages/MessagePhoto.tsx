import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Loader2, RefreshCw, Maximize2 } from 'lucide-react';
import { fetchMessageMedia, getCachedMessageMedia } from '../../services/messageService';
import { formatFileSize, isSafeImageDataUrl } from '../../services/imageUtils';

interface MessagePhotoProps {
  mediaId: string;
  fileName?: string;
  sizeBytes?: number;
  isOutgoing: boolean;
  onOpenLightbox: (dataUrl: string, fileName: string) => void;
}

export const MessagePhoto: React.FC<MessagePhotoProps> = ({
  mediaId,
  fileName = 'photo.jpg',
  sizeBytes,
  isOutgoing,
  onOpenLightbox,
}) => {
  const [dataUrl, setDataUrl] = useState<string | null>(() => getCachedMessageMedia(mediaId) || null);
  const [loading, setLoading] = useState<boolean>(() => !getCachedMessageMedia(mediaId));
  const [error, setError] = useState<boolean>(false);
  const [retryCount, setRetryCount] = useState<number>(0);

  useEffect(() => {
    const cached = getCachedMessageMedia(mediaId);
    if (cached) {
      setDataUrl(cached);
      setLoading(false);
      setError(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(false);

    fetchMessageMedia(mediaId)
      .then((url) => {
        if (cancelled) return;
        if (url && isSafeImageDataUrl(url)) {
          setDataUrl(url);
        } else {
          setError(true);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mediaId, retryCount]);

  if (loading) {
    return (
      <div
        className={`w-56 sm:w-64 h-40 rounded-xl flex flex-col items-center justify-center gap-2 border ${
          isOutgoing
            ? 'bg-teal-900/40 border-teal-700 text-teal-100'
            : 'bg-neutral-100 border-neutral-200 text-neutral-500'
        }`}
      >
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-[11px] font-medium">Loading photo...</span>
      </div>
    );
  }

  if (error || !dataUrl || !isSafeImageDataUrl(dataUrl)) {
    return (
      <div
        className={`w-56 sm:w-64 p-3 rounded-xl flex items-center justify-between gap-2 border text-xs ${
          isOutgoing
            ? 'bg-teal-900/40 border-teal-700 text-teal-100'
            : 'bg-neutral-100 border-neutral-200 text-neutral-600'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <ImageIcon className="w-4 h-4 shrink-0 opacity-75" />
          <span className="truncate text-[11px]">Photo unavailable</span>
        </div>
        <button
          type="button"
          onClick={() => setRetryCount((c) => c + 1)}
          className={`px-2 py-1 rounded-md text-[10px] font-semibold flex items-center gap-1 cursor-pointer shrink-0 ${
            isOutgoing
              ? 'bg-teal-700 hover:bg-teal-600 text-white'
              : 'bg-white hover:bg-neutral-50 border border-neutral-300 text-neutral-700'
          }`}
        >
          <RefreshCw className="w-3 h-3" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onOpenLightbox(dataUrl, fileName)}
      className="group relative block rounded-xl overflow-hidden text-left cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-teal-500 max-w-full"
      title="Tap to view full photo"
    >
      <img
        src={dataUrl}
        alt={fileName}
        loading="lazy"
        className="w-full max-w-[260px] sm:max-w-[300px] max-h-64 object-cover rounded-xl bg-neutral-900/5 block"
      />
      <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-black/65 via-black/25 to-transparent flex items-center justify-between gap-2 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
        <span className="text-[10px] text-white font-medium truncate">
          {sizeBytes ? formatFileSize(sizeBytes) : 'Tap to zoom'}
        </span>
        <Maximize2 className="w-3 h-3 text-white shrink-0" />
      </div>
    </button>
  );
};
