import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function ScrapbookCollage() {
  return (
    <section
      aria-labelledby="scrapbook-heading"
      className="relative overflow-hidden bg-[#0A0A0C] py-24 sm:py-32"
    >
      {/* Atmospheric valley backdrop */}
      <div className="pointer-events-none absolute inset-0">
        <Image
          src="/images/editorial/hero-still.jpg"
          alt="Northern mossy valley river landscape"
          fill
          sizes="100vw"
          className="object-cover opacity-55"
        />
        <div className="editorial-scrim absolute inset-0" />
        <div className="absolute inset-0 bg-[#0A0A0C]/45" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="scrapbook-heading"
            className="font-display text-4xl font-normal leading-tight text-[#F4EFE6] sm:text-5xl lg:text-6xl"
          >
            <span className="italic">Go Somewhere That</span>
            <br />
            <span>Stays With You</span>
          </h2>
        </div>

        <div className="mt-14 grid grid-cols-1 items-center gap-10 md:grid-cols-12">
          <p className="md:col-span-3 micro-label text-[#F4EFE6]/90 leading-relaxed">
            We plan routes for the mornings you&apos;ll still talk about years
            later.
          </p>

          {/* Center Scrapbook Paper + Polaroid Collage */}
          <div className="md:col-span-6 flex flex-col items-center">
            <div className="relative mx-auto w-72 sm:w-80">
              {/* Backing archival note sheet */}
              <div
                aria-hidden="true"
                className="absolute -left-5 -top-4 h-64 w-52 -rotate-6 rounded-sm border border-black/10 bg-[#e6dfd3] p-4 text-[#141418] shadow-xl"
              >
                <p className="font-mono text-[10px] tracking-wider uppercase text-[#555]">
                  Notes // Route 04
                </p>
                <p className="mt-2 font-display text-sm italic leading-snug text-[#2b2926]">
                  Dawn ferry across the fjord, cedar tea before the buses
                  arrive.
                </p>
              </div>

              {/* Backing lace/ticket layer */}
              <div
                aria-hidden="true"
                className="absolute -right-4 top-6 h-60 w-44 rotate-6 rounded-sm border border-dashed border-[#C9A96E]/40 bg-[#dcd5c7] shadow-lg"
              />

              {/* Masking tape accent */}
              <div
                aria-hidden="true"
                className="absolute left-1/2 -top-3 z-20 h-6 w-20 -translate-x-1/2 -rotate-3 bg-[#7A8B7B]/85 shadow-sm"
              />

              {/* Hero Polaroid card */}
              <div className="relative z-10 rotate-1 rounded-sm bg-[#F4EFE6] p-3 pb-7 text-[#0A0A0C] shadow-2xl">
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#141418]">
                  <Image
                    src="/images/editorial/dest-dolomites.jpg"
                    alt="Dolomites limestone spires emerging through alpine mist"
                    fill
                    sizes="320px"
                    className="object-cover"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-display text-base italic text-[#141418]">
                    Seceda Pass, Dusk
                  </span>
                  <span className="font-mono text-[11px] text-[#555]">
                    46.60° N
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-8 text-center font-display text-lg italic text-[#F4EFE6]/90">
              Less ticking places off a list. More actually being there.
            </p>
            <Link
              href="/nearby"
              className="micro-label mt-4 inline-flex min-h-[44px] items-center gap-1.5 border-b border-[#C9A96E] pb-0.5 text-[#C9A96E] transition-colors hover:text-[#F4EFE6]"
            >
              <span>Try Spontaneous Sidequests</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <p className="md:col-span-3 micro-label text-[#F4EFE6]/90 leading-relaxed md:text-right">
            The quiet mornings, the unexpected turns, the places you almost
            didn&apos;t find.
          </p>
        </div>
      </div>
    </section>
  );
}
