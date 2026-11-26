import React, { useEffect, useState } from "react";
import { Camera } from "lucide-react";

const SIZE_CLASSES = {
  xs: "h-7 w-7 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-16 w-16 text-lg",
  xl: "h-24 w-24 text-2xl sm:h-28 sm:w-28 sm:text-3xl",
};

const OVERLAY_ICON_SIZE = {
  xs: "h-3 w-3",
  sm: "h-3 w-3",
  md: "h-3.5 w-3.5",
  lg: "h-4 w-4",
  xl: "h-4 w-4",
};

export function getInitials(name) {
  return (
    String(name || "U")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "U"
  );
}

export default function UserAvatar({
  src,
  name,
  size = "sm",
  ring = false,
  editable = false,
  onEditClick,
  className = "",
  alt,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const showImage = Boolean(src) && !imgFailed;
  const dimensions = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
  const initials = getInitials(name);

  const innerContent = (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#4F46E5] via-[#2563EB] to-[#06B6D4] font-extrabold tracking-wide text-white shadow-inner transition-transform duration-200 group-hover:scale-[1.03] ${dimensions}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt || `${name || "User"} profile photo`}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true" className="select-none">
          {initials}
        </span>
      )}
    </div>
  );

  const wrappedAvatar = ring ? (
    <div
      className={`inline-flex rounded-full bg-gradient-to-tr from-[#4F46E5] via-[#06B6D4] to-[#14B8A6] p-[2.5px] shadow-[0_0_22px_-5px_rgba(6,182,212,0.65)] ${className}`}
    >
      <div className="rounded-full bg-[#060E21] p-[1.5px]">{innerContent}</div>
    </div>
  ) : (
    <div className={`inline-flex rounded-full ${className}`}>{innerContent}</div>
  );

  if (!editable) {
    return <span className="group inline-flex shrink-0 items-center justify-center">{wrappedAvatar}</span>;
  }

  return (
    <div className="group relative inline-flex shrink-0 items-center justify-center">
      {wrappedAvatar}
      <button
        type="button"
        onClick={onEditClick}
        aria-label="Upload or change profile photo"
        title="Upload or change profile photo"
        className="absolute right-0 bottom-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#081228] bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white shadow-lg transition duration-200 hover:scale-110 hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-cyan-400"
      >
        <Camera className={OVERLAY_ICON_SIZE[size] || "h-4 w-4"} />
      </button>
    </div>
  );
}

