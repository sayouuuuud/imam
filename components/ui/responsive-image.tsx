"use client"

import Image, { type ImageProps } from "next/image"

type Props = Omit<ImageProps, "src"> & { src: string }

/** Render the original image directly without server-side compression. */
export function ResponsiveImage(props: Props) {
  return <Image {...props} unoptimized />
}
