"use client";
import { Play } from "lucide-react";
import { useRef } from "react";

/** The film's picture and play button. A click opens the film and starts it */
export function Film() {
  const film = useRef<HTMLDialogElement>(null);
  const open = () => {
    film.current?.showModal();
    // a browser may refuse to start sound; the controls are there for that
    film.current
      ?.querySelector("video")
      ?.play()
      .catch(() => {});
  };
  return (
    <>
      <button type="button" className="pl-watch" onClick={open}>
        <span>
          <img src="/media/plico-launch-small.webp" alt="" width={320} height={180} />
          <i>
            <Play aria-hidden="true" />
          </i>
        </span>
        <b>Watch the film</b> <small>26 seconds</small>
      </button>
      <dialog
        ref={film}
        className="pl-film"
        aria-label="Plico in 26 seconds"
        onClose={(e) => e.currentTarget.querySelector("video")?.pause()}
      >
        <form method="dialog">
          <button type="submit" className="pl-btn">
            Close
          </button>
        </form>
        <p id="film-text" className="sr-only">
          The film has music and no speech. Three files, agent.md, plico.config.ts and
          issue-refund.tool.ts, drop into a stack and become a refund agent. Its model changes from
          Claude to GPT to Gemini. It is told that an order arrived broken and asks to refund it. It
          waits from Friday to Monday, asleep while the server is off. A person approves, the order
          is refunded, and all 50 events of the run are saved. Three sheets of paper then fold into
          the Plico logo.
        </p>
        <video
          controls
          playsInline
          preload="none"
          aria-describedby="film-text"
          poster="/media/plico-launch.jpg"
        >
          <source src="/media/plico-launch.mp4" type="video/mp4" />
          <track kind="captions" src="/media/plico-launch.en.vtt" srcLang="en" label="English" />
        </video>
      </dialog>
    </>
  );
}
