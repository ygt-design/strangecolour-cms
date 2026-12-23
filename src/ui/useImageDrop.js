import { useRef, useState } from "react";

const isImage = (file) => file.type.startsWith("image/");

/** Drag, drop and paste handlers that hand over image files only. */
export default function useImageDrop(onFiles, { disabled = false } = {}) {
  const [isDragging, setIsDragging] = useState(false);
  const depth = useRef(0);

  function stop() {
    depth.current = 0;
    setIsDragging(false);
  }

  return {
    isDragging,
    dropProps: {
      onDragEnter: (e) => {
        e.preventDefault();
        depth.current += 1;
        if (!disabled) setIsDragging(true);
      },
      onDragLeave: () => {
        depth.current -= 1;
        if (depth.current <= 0) stop();
      },
      onDragOver: (e) => e.preventDefault(),
      onDrop: (e) => {
        e.preventDefault();
        stop();
        if (!disabled) onFiles(Array.from(e.dataTransfer.files).filter(isImage));
      },
      onPaste: (e) => {
        const files = Array.from(e.clipboardData?.files ?? []).filter(isImage);
        if (!files.length || disabled) return;
        e.preventDefault();
        onFiles(files);
      },
    },
  };
}
