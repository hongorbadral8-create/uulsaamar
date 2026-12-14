import { MapPin, ExternalLink } from 'lucide-react';
import { parseGoogleMapsUrl } from '../utils/mapsParser';

interface LocationMapSectionProps {
  venueName: string;
  googleMapsUrl: string;
}

export function LocationMapSection({ venueName, googleMapsUrl }: LocationMapSectionProps) {
  const parsed = parseGoogleMapsUrl(googleMapsUrl, venueName);

  return (
    <div className="luxury-glass overflow-hidden rounded-2xl">
      <div className="flex flex-col gap-3 border-b border-white/10 p-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:p-6">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#FFD700]/30 bg-[#0F3824]/70 text-[#FFD700]">
            <MapPin className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#F5C451]">Арга хэмжээ болох байршил</p>
            <h3 className="font-display mt-0.5 text-lg font-semibold leading-snug text-white sm:text-xl">
              {venueName}
            </h3>
          </div>
        </div>

        <a
          href={parsed.openUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="uiverse-gold-btn shrink-0"
        >
          <span className="uiverse-gold-btn-inner px-4 py-2 text-xs font-semibold text-[#FFD700] whitespace-nowrap shrink-0 sm:px-5 sm:py-2.5 sm:text-sm">
            <span>Газрын зургаар харах</span>
            <ExternalLink className="h-4 w-4 text-[#F47900]" />
          </span>
        </a>
      </div>

      <div className="relative h-48 w-full bg-[#0A2E1C]/40 sm:h-60">
        <iframe
          title="Арга хэмжээний байршлын газрын зураг"
          src={parsed.embedUrl}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="h-full w-full border-0 brightness-95 contrast-105"
          allowFullScreen
        />
      </div>
    </div>
  );
}
