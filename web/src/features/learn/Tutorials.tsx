import type { Video } from "@kajal/content";
import { useEffect, useRef, useState } from "react";

const cover = (video: Video) => `https://i.ytimg.com/vi/${video.id}/${video.short ? "oar2" : "hqdefault"}.jpg`;

/** YouTube's player opens over the page, and only when someone asks for it. */
function Player({ video, close }: { video: Video; close(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} onClose={close} onClick={e => { if (e.target === dialog.current) dialog.current?.close(); }} aria-label={video.title} className="on-dark m-auto max-h-none max-w-none overflow-visible rounded-k bg-ink text-paper backdrop:bg-ink/85">
      <iframe title={video.title} src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&playsinline=1`} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" className={`block rounded-t-k ${video.short ? "aspect-9/16 h-[min(80svh,150vw)]" : "aspect-video w-[min(92vw,70rem)]"}`} />
      <div className="flex items-center justify-between gap-3 p-3">
        <a href={`https://www.youtube.com/watch?v=${video.id}`} className="link">Open on YouTube</a>
        <button type="button" className="button-plain" onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}

/** The covers of the tutorials. `strip` puts them in one row that scrolls sideways. */
export function Tutorials({ videos, strip, list }: { videos: Video[]; strip?: boolean; list?: React.Ref<HTMLUListElement> }) {
  const [open, setOpen] = useState<Video | null>(null);
  return (
    <>
      <ul ref={list} className={strip ? "strip -mx-5 px-5 [scroll-padding-inline:1.25rem] sm:-mx-8 sm:px-8 lg:-mx-14 lg:px-14 lg:[scroll-padding-inline:3.5rem]" : "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"}>
        {videos.map(video => (
          <li key={video.id} className={strip ? "w-[min(60vw,17rem)]" : ""}>
            <button type="button" className="group block w-full text-left" onClick={() => setOpen(video)}>
              <span className="relative block aspect-9/16 overflow-hidden rounded-k bg-soft/20">
                <img src={cover(video)} alt="" loading="lazy" className="size-full object-cover" />
                <span aria-hidden="true" className="absolute right-3 bottom-3 grid size-12 place-items-center rounded-full bg-sun text-ink transition-transform group-hover:scale-115"><svg viewBox="0 0 24 24" className="ml-0.5 size-5" fill="currentColor"><path d="M6 3.500v17l14.500-8.500z" /></svg></span>
              </span>
              <span className="mt-3 block leading-snug font-semibold"><span className="sr-only">Play </span>{video.title}</span>
              <span className="opacity-75">{video.app}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && <Player video={open} close={() => setOpen(null)} />}
    </>
  );
}
