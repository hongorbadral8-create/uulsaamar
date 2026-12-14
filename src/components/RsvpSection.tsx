import { useState, type FormEvent } from 'react';
import { CheckCircle2, Minus, Plus, XCircle, Send } from 'lucide-react';
import type { Guest } from '../types';

interface RsvpSectionProps {
  guest: Guest | null;
  deviceToken: string;
  onRsvpSuccess: (updatedGuest: Guest) => void;
  onFireworks: () => void;
  onOpenCode?: (slug: string) => void;
}

export function RsvpSection({
  guest,
  deviceToken,
  onRsvpSuccess,
  onFireworks,
  onOpenCode,
}: RsvpSectionProps) {
  const [choice, setChoice] = useState<'attending' | 'declined' | null>(null);
  const [guestCount, setGuestCount] = useState<number>(1);
  const [guestNote, setGuestNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!guest || !choice || submitting) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const response = await fetch(`/api/invite/${encodeURIComponent(guest.slug)}/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceToken,
          rsvp_status: choice,
          guest_count: choice === 'attending' ? guestCount : 0,
          guest_note: guestNote,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.guest) {
          onRsvpSuccess(data.guest as Guest);
        }
        setErrorMsg(data.error || 'Хариу хадгалах үед алдаа гарлаа.');
        return;
      }

      onRsvpSuccess(data.guest as Guest);
      if (choice === 'attending') {
        onFireworks();
      }
    } catch {
      setErrorMsg('Сүлжээний алдаа гарлаа. Дахин оролдоно уу.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!guest) {
    return null;
  }

  // Already confirmed RSVP (prevents duplicate submission)
  if (guest.rsvp_status !== 'pending') {
    const isAttending = guest.rsvp_status === 'attending';
    return (
      <div
        data-testid="rsvp-confirmed-card"
        className="luxury-glass mx-auto max-w-2xl rounded-2xl p-6 text-center sm:p-10"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#FFD700]/40 bg-[#0F3824]/80 text-[#FFD700]">
          {isAttending ? <CheckCircle2 className="h-7 w-7" /> : <XCircle className="h-7 w-7 text-white/70" />}
        </div>
        <h3 className="font-display mt-4 text-2xl font-semibold text-[#FFD700] sm:text-3xl">
          {isAttending ? 'Таны оролцоо баталгаажлаа' : 'Таны хариу бүртгэгдлээ'}
        </h3>
        <p className="mt-2 text-sm text-white/80">
          {isAttending
            ? 'Алтан оргилын баярын үдэш тантай хамт байх болсондоо туйлын баяртай байна.'
            : 'Оролцох боломжгүй болсон ч танд ирж буй шинэ оны хамгийн сайн сайхан бүхнийг хүсье.'}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-white/10 pt-5 text-sm text-white/75">
          <span>
            Төлөв:{' '}
            <strong className="font-semibold text-white">
              {isAttending ? 'Хүрэлцэн ирнэ' : 'Боломжгүй'}
            </strong>
          </span>
          {isAttending && (
            <>
              <span aria-hidden="true" className="text-[#FFD700]/50">
                ·
              </span>
              <span>
                Зочдын тоо:{' '}
                <strong className="font-mono-tabular font-semibold text-[#FFD700]">
                  {guest.guest_count} хүн
                </strong>
              </span>
            </>
          )}
          {guest.guest_note && (
            <>
              <span aria-hidden="true" className="text-[#FFD700]/50">
                ·
              </span>
              <span>Тэмдэглэл: {guest.guest_note}</span>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="luxury-glass mx-auto max-w-2xl rounded-2xl p-6 sm:p-10"
    >
      <div className="text-center">
        <h3 className="font-display text-2xl font-semibold text-[#FFD700] sm:text-3xl">
          Оролцох эсэхээ баталгаажуулна уу
        </h3>
        <p className="mt-2 text-sm text-white/70">
          Доорх сонголтоос нэгийг сонгон суудлаа баталгаажуулна уу.
        </p>
      </div>

      {/* Tactile Uiverse-inspired 3D RSVP Buttons */}
      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          data-selected={choice === 'attending'}
          onClick={() => setChoice('attending')}
          className="uiverse-rsvp-card flex min-h-[76px] items-center justify-center gap-3 px-5 py-4 text-left focus-visible:outline-2 focus-visible:outline-[#FFD700]"
        >
          <CheckCircle2
            className={`h-5 w-5 shrink-0 ${
              choice === 'attending' ? 'text-[#FFD700]' : 'text-white/55'
            }`}
          />
          <div>
            <div className="text-base font-semibold text-white">Хүрэлцэн ирнэ</div>
            <div className="text-xs text-white/60">Баярын цэнгүүнд оролцоно</div>
          </div>
        </button>

        <button
          type="button"
          data-selected={choice === 'declined'}
          onClick={() => setChoice('declined')}
          className="uiverse-rsvp-card flex min-h-[76px] items-center justify-center gap-3 px-5 py-4 text-left focus-visible:outline-2 focus-visible:outline-[#FFD700]"
        >
          <XCircle
            className={`h-5 w-5 shrink-0 ${
              choice === 'declined' ? 'text-[#F47900]' : 'text-white/55'
            }`}
          />
          <div>
            <div className="text-base font-semibold text-white">Боломжгүй</div>
            <div className="text-xs text-white/60">Уучлаарай, энэ удаа амжихгүй</div>
          </div>
        </button>
      </div>

      {/* Accompanying guest count when attending */}
      {choice === 'attending' && (
        <div className="mt-6 space-y-5 border-t border-white/10 pt-6">
          <div>
            <label className="block text-sm font-medium text-white/85">
              Нийт оролцох хүний тоо (та өөрийгөө оролцуулан)
            </label>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {[1, 2, 3].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGuestCount(preset)}
                  className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    guestCount === preset
                      ? 'border-[#FFD700] bg-[#0F3824] text-[#FFD700]'
                      : 'border-white/15 bg-[#060A08]/60 text-white/75 hover:border-[#FFD700]/45'
                  }`}
                >
                  {preset} хүн
                </button>
              ))}

              <div className="ml-auto flex items-center gap-2 rounded-xl border border-white/15 bg-[#060A08]/70 px-2 py-1">
                <button
                  type="button"
                  aria-label="Хүний тоо хасах"
                  onClick={() => setGuestCount((prev) => Math.max(1, prev - 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono-tabular w-8 text-center text-sm font-semibold text-[#FFD700]">
                  {guestCount}
                </span>
                <button
                  type="button"
                  aria-label="Хүний тоо нэмэх"
                  onClick={() => setGuestCount((prev) => Math.min(10, prev + 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="guest-note-input" className="block text-sm font-medium text-white/85">
              Нэмэлт тэмдэглэл эсвэл хоолны онцгой хүсэлт (заавал биш)
            </label>
            <textarea
              id="guest-note-input"
              rows={2}
              maxLength={250}
              value={guestNote}
              onChange={(e) => setGuestNote(e.target.value)}
              placeholder="Жишээ нь: Цагаан хоолтой, эсвэл мэндчилгээний үг..."
              className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A08]/75 px-4 py-3 text-sm text-white placeholder:text-white/40 focus:border-[#FFD700] focus:outline-none"
            />
          </div>
        </div>
      )}

      {choice === 'declined' && (
        <div className="mt-6 border-t border-white/10 pt-5">
          <label htmlFor="decline-note-input" className="block text-sm font-medium text-white/85">
            Хамт олондоо илгээх шинэ жилийн мэндчилгээ (заавал биш)
          </label>
          <textarea
            id="decline-note-input"
            rows={2}
            maxLength={250}
            value={guestNote}
            onChange={(e) => setGuestNote(e.target.value)}
            placeholder="Сайхан баярлаарай..."
            className="mt-2 w-full rounded-xl border border-white/15 bg-[#060A08]/75 px-4 py-3 text-sm text-white placeholder:text-white/40 focus:border-[#FFD700] focus:outline-none"
          />
        </div>
      )}

      {errorMsg && (
        <p role="alert" className="mt-4 text-center text-sm text-[#F47900]">
          {errorMsg}
        </p>
      )}

      <div className="mt-7 flex justify-center">
        <button
          type="submit"
          disabled={!choice || submitting}
          className="uiverse-gold-btn w-full sm:w-auto disabled:opacity-45"
        >
          <span className="uiverse-gold-btn-inner px-8 py-3.5 text-sm font-semibold text-[#FFD700] whitespace-nowrap shrink-0">
            <Send className="h-4 w-4 text-[#F47900]" />
            <span>{submitting ? 'Хадгалж байна...' : 'Хариу илгээх'}</span>
          </span>
        </button>
      </div>
    </form>
  );
}
