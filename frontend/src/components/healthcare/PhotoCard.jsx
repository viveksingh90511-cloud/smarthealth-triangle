import React from "react";

export default function PhotoCard({
  src,
  alt,
  badge,
  caption,
  aspectClass = "aspect-[16/10]",
  priority = false,
  className = "",
}) {
  return (
    <figure
      className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow duration-200 hover:shadow-md ${className}`}
    >
      <div className={`relative w-full overflow-hidden bg-slate-100 ${aspectClass}`}>
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover"
        />
        {badge && (
          <span className="absolute top-3 left-3 rounded-full border border-white/60 bg-white/92 px-3 py-1 text-[11px] font-bold tracking-wide text-slate-800 shadow-xs">
            {badge}
          </span>
        )}
      </div>
      {caption && (
        <figcaption className="border-t border-slate-100 px-4 py-2.5 text-xs font-medium text-slate-600">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
