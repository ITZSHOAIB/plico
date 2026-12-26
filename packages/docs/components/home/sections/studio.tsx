"use client";
import { useRef } from "react";
import { useTurns } from "../lib/use-turns";
import { Panel } from "../ui/panel";

const VIEWS = [
  {
    id: "approval",
    label: "Decide",
    text: "The run stops and shows you the call. Approve or deny it here.",
    alt: "Studio with a chat on the left and the paused run on the right. It asks for approval of issue_refund, because refunds move money and cannot be undone.",
    phone: [1127, 1513],
  },
  {
    id: "timeline",
    label: "Inspect",
    text: "Every model call, tool call and decision, in order.",
    alt: "Studio’s run timeline: numbered events from run.started to approval.decided, each with its time.",
    phone: [1000, 1376],
  },
  {
    id: "overview",
    label: "Check",
    text: "What works, what fails and what is still missing.",
    alt: "Studio’s overview: runs, three of three evals passed, and a list of readiness checks.",
    phone: [860, 1520],
  },
];

export function Studio() {
  const film = useRef<HTMLDialogElement>(null);
  const { ref, at, pick, timer } = useTurns(VIEWS.length, 4200);
  return (
    <section ref={ref} className="pl-s pl-studio" aria-labelledby="studio">
      <div className="pl-text">
        <h2 id="studio">See inside while it runs.</h2>
        <p>
          There is no dashboard to build. Run <code>plico serve --studio</code> and work with your
          agent in the browser, on your own machine, with no account.
        </p>
        <button type="button" className="pl-btn" onClick={() => film.current?.showModal()}>
          Watch the one-minute film
        </button>
      </div>
      <fieldset className="pl-tabs" {...timer}>
        <legend className="sr-only">Studio views</legend>
        {VIEWS.map(({ id, label }, i) => (
          <button key={id} type="button" aria-pressed={i === at} onClick={() => pick(i)}>
            {label}
          </button>
        ))}
      </fieldset>
      <Panel tone={at === 0 ? "wait" : at === 1 ? "work" : "done"} className="pl-window pl-stack">
        {VIEWS.map(({ id, alt, phone, text }, i) => (
          <figure key={id} data-off={i !== at || undefined}>
            <figcaption>{text}</figcaption>
            <picture>
              <source
                media="(max-width: 699px)"
                srcSet={`/media/studio-${id}-phone.webp`}
                width={phone[0]}
                height={phone[1]}
              />
              <img
                src={`/media/studio-${id}.webp`}
                alt={alt}
                width={2160}
                height={1290}
                loading="lazy"
              />
            </picture>
          </figure>
        ))}
      </Panel>
      <dialog
        ref={film}
        className="pl-film"
        aria-label="Plico in one minute"
        onClose={(e) => e.currentTarget.querySelector("video")?.pause()}
      >
        <form method="dialog">
          <button type="submit" className="pl-btn">
            Close
          </button>
        </form>
        <video controls playsInline preload="none" poster="/media/plico-launch.jpg">
          <source src="/media/plico-launch.mp4" type="video/mp4" />
          <track kind="captions" src="/media/plico-launch.en.vtt" srcLang="en" label="English" />
        </video>
      </dialog>
    </section>
  );
}
