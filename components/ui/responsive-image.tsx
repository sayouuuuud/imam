"use client"

import Image, { type ImageProps } from "next/image"
import { useEffect, useRef, useState } from "react"
import { publicImageKey } from "@/lib/utils/public-image"

type Props = Omit<ImageProps, "src"> & { src: string }

/** Serve known public images from this origin, with their original as fallback. */
export function ResponsiveImage({ src, onError, ...props }: Props) {
  const [directSource, setDirectSource] = useState<string | null>(null)
  const key = publicImageKey(src)
  const useProxy = !!key && directSource !== src
  const imageRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const image = imageRef.current
    if (useProxy && image?.complete && image.currentSrc && image.naturalWidth === 0) setDirectSource(src)
  }, [src, useProxy])

  return <Image
    {...props}
    ref={imageRef}
    src={useProxy ? `/api/public-image/${key}` : src}
    unoptimized
    onError={(event) => {
      if (useProxy) setDirectSource(src)
      else onError?.(event)
    }}
  />
}
