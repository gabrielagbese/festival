import Image, { type ImageProps } from "next/image";
import { assetFile } from "@/lib/cms/media-path";

export default function CmsImage({ alt, ...props }: ImageProps) {
    return <Image {...props} alt={alt} unoptimized={props.unoptimized || (typeof props.src === "string" && !!assetFile(props.src))} />;
}
