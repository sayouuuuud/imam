"use client"

import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react"
import { publicImageKey } from "@/lib/utils/public-image"

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string }

/** Keep the original image and fall back to it if same-origin delivery fails. */
export function PublicImage({ src, onError, ...props }: Props) {
  const [directSource, setDirectSource] = useState<string | null>(null)
  const key = publicImageKey(src)
  const useProxy = !!key && directSource !== src
  const imageRef = useRef<HTMLImageElement>(null)

  // The server-rendered image can fail before React attaches onError.
  useEffect(() => {
    const image = imageRef.current
    if (useProxy && image?.complete && image.currentSrc && image.naturalWidth === 0) setDirectSource(src)
  }, [src, useProxy])

  return <img
    {...props}
    ref={imageRef}
    src={useProxy ? `/api/public-image/${key}` : src}
    onError={(event) => {
      if (useProxy) setDirectSource(src)
      else onError?.(event)
    }}
  />
}
