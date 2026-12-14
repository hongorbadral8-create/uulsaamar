import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  LogOut,
  Save,
  Search,
  Trash2,
  Unlock,
  UserPlus,
  XCircle,
} from 'lucide-react';
import type { CompanyName, EventSettings, Guest, GuestStats, RsvpStatus } from '../types';
import { CompanyLogoMedallion } from '../components/CompanyCrests';
import { parseGoogleMapsUrl } from '../utils/mapsParser';

type AdminTab = 'guests' | 'settings';
type StatusFilter = 'all' | RsvpStatus;

function toDatetimeLocalValue(iso: string): string {
  const trimmed = (iso || '').trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 16);
  }
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return '2026-12-28T18:30';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminPage() {
  const [token, setToken] = useState<string | null>(null);
  const [passcode, setPasscode] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('guests');
  const [guests, setGuests] = useState<Guest[]>([]);
  const [stats, setStats] = useState<GuestStats>({
    total_invited: 0,
    attending_count: 0,
    declined_count: 0,
    pending_count: 0,
    total_headcount: 0,
  });
  const [loadingData, setLoadingData] = useState(false);

  // Add Guest form
  const [newName, setNewName] = useState('');
  const [newCompany, setNewCompany] = useState<CompanyName>('Уулс Заамар');
  const [guestError, setGuestError] = useState<string | null>(null);
  const [creatingGuest, setCreatingGuest] = useState(false);

  // Filter & Copy states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Event settings form
  const [settingsForm, setSettingsForm] = useState<Omit<EventSettings, 'id'> | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const fetchDashboardData = useCallback(async (authToken: string) => {
    setLoadingData(true);
    try {
      const [guestsRes, settingsRes] = await Promise.all([
        fetch('/api/admin/guests', {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
        fetch('/api/admin/settings', {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
      ]);

      if (guestsRes.status === 401 || settingsRes.status === 401) {
        setToken(null);
        return;
      }

      if (guestsRes.ok) {
        const gData = await guestsRes.json();
        setGuests(gData.guests as Guest[]);
        setStats(gData.stats as GuestStats);
      }

      if (settingsRes.ok) {
        const sData = await settingsRes.json();
        const s = sData.settings as EventSettings;
        setSettingsForm({
          title: s.title,
          typewriter_motto: s.typewriter_motto,
          event_date: toDatetimeLocalValue(s.event_date),
          venue_name: s.venue_name,
          google_maps_url: s.google_maps_url,
          dress_code: s.dress_code,
          program_json: s.program_json,
          ceo_message: s.ceo_message,
          ceo_name: s.ceo_name,
        });
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      fetchDashboardData(token);
    }
  }, [token, fetchDashboardData]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || loggingIn) return;
    setLoggingIn(true);
    setLoginError(null);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Нууц үг буруу байна.');
        return;
      }
      setPasscode('');
      setToken(data.token as string);
    } catch {
      setLoginError('Сервертэй холбогдож чадсангүй.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleCreateGuest = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || creatingGuest) return;
    setGuestError(null);

    if (newName.trim().length < 2) {
      setGuestError('Зочны нэр хамгийн багадаа 2 тэмдэгт байх ёстой.');
      return;
    }

    setCreatingGuest(true);
    try {
      const res = await fetch('/api/admin/guests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newName.trim(), company: newCompany }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGuestError(data.error || 'Зочин нэмэхэд алдаа гарлаа.');
        return;
      }
      setGuests((prev) => [data.guest as Guest, ...prev]);
      setStats(data.stats as GuestStats);
      setNewName('');
    } catch {
      setGuestError('Сүлжээний алдаа гарлаа.');
    } finally {
      setCreatingGuest(false);
    }
  };

  const handleResetLock = async (guestId: number) => {
    if (!token) return;
    const res = await fetch(`/api/admin/guests/${guestId}/reset-lock`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      const updated = data.guest as Guest;
      setGuests((prev) => prev.map((g) => (g.id === guestId ? updated : g)));
    }
  };

  const handleDeleteGuest = async (guestId: number) => {
    if (!token) return;
    const res = await fetch(`/api/admin/guests/${guestId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setGuests((prev) => prev.filter((g) => g.id !== guestId));
      if (data.stats) setStats(data.stats as GuestStats);
    }
  };

  const handleCopyInviteLink = async (slug: string) => {
    const url = `${window.location.origin}/invite/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback copy
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopiedSlug(slug);
    window.setTimeout(() => {
      setCopiedSlug((prev) => (prev === slug ? null : prev));
    }, 2000);
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !settingsForm || savingSettings) return;
    setSavingSettings(true);
    setSettingsNotice(null);

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(settingsForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setSettingsNotice({ type: 'err', text: data.error || 'Хадгалах үед алдаа гарлаа.' });
        return;
      }
      setSettingsNotice({
        type: 'ok',
        text: 'Өөрчлөлт амжилттай хадгалагдлаа. Бүх урилга дээр шууд шинэчлэгдлээ.',
      });
    } catch {
      setSettingsNotice({ type: 'err', text: 'Сүлжээний алдаа гарлаа.' });
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredGuests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return guests.filter((g) => {
      if (statusFilter !== 'all' && g.rsvp_status !== statusFilter) return false;
      if (q && !g.name.toLowerCase().includes(q) && !g.company.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [guests, searchQuery, statusFilter]);

  // Glassmorphic Admin Login Screen
  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_50%_25%,rgba(15,56,36,0.52)_0%,#060A08_72%)] px-4 py-12">
        <main className="luxury-glass w-full max-w-md rounded-2xl p-8 sm:p-10">
          <div className="flex items-center justify-center gap-3">
            <CompanyLogoMedallion company="uuls" size="sm" />
            <CompanyLogoMedallion company="sharnarst" size="sm" />
          </div>

          <div className="mt-6 text-center">
            <h1 className="font-display text-3xl font-semibold text-[#FFD700]">
              Удирдлагын хэсэг
            </h1>
            <p className="mt-2 text-sm text-white/70">
              Зочдын бүртгэл болон баярын тохиргоог удирдахын тулд админ нууц үгээ оруулна уу.
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-7 space-y-5">
            <div>
              <label htmlFor="admin-passcode" className="block text-sm font-medium text-white/85">
                Админ нууц үг
              </label>
              <div className="relative mt-2">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FFD700]/70" />
                <input
                  id="admin-passcode"
                  type="password"
                  autoComplete="current-password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="min-h-[46px] w-full rounded-xl border border-[#FFD700]/25 bg-[#060A08]/85 pl-10 pr-4 text-sm text-white placeholder:text-white/35 focus:border-[#FFD700] focus:outline-none"
                />
              </div>
            </div>

            {loginError && (
              <p role="alert" className="text-sm text-[#F47900]">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn || !passcode.trim()}
              className="uiverse-gold-btn w-full disabled:opacity-50"
            >
              <span className="uiverse-gold-btn-inner py-3 text-sm font-semibold text-[#FFD700]">
                {loggingIn ? 'Шалгаж байна...' : 'Нэвтрэх'}
              </span>
            </button>
          </form>

          <div className="mt-6 border-t border-white/10 pt-4 text-center">
            <a href="/" className="text-xs text-white/55 hover:text-[#FFD700]">
              Урилгын хуудас руу буцах
            </a>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060A08] text-white">
      {/* Top Bar Contract: 3 zones */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060A08]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:flex-nowrap sm:gap-8 sm:px-6">
          <span className="font-display text-lg font-semibold text-[#FFD700] whitespace-nowrap shrink-0 sm:text-xl">
            Алтан Оргил · Удирдлага
          </span>

          <div
            role="tablist"
            aria-label="Удирдлагын цэс"
            className="order-3 flex w-full items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#0A2E1C]/40 p-1 sm:order-none sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'guests'}
              onClick={() => setActiveTab('guests')}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                activeTab === 'guests'
                  ? 'bg-[#0F3824] text-[#FFD700]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              Зочид ба Холбоос
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'settings'}
              onClick={() => setActiveTab('settings')}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                activeTab === 'settings'
                  ? 'bg-[#0F3824] text-[#FFD700]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              Арга хэмжээний тохиргоо
            </button>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-white/70 hover:text-[#FFD700] whitespace-nowrap shrink-0"
            >
              <span>Урилга харах</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setToken(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 hover:border-[#F47900]/50 hover:text-white whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Гарах</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Live RSVP Statistics Strip */}
        <section aria-label="Оролцооны статистик" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-[#0A2E1C]/25 p-5">
            <p className="text-xs font-medium text-white/60">Нийт уригдсан</p>
            <p className="font-mono-tabular mt-2 text-3xl font-semibold text-white">
              {stats.total_invited}
            </p>
          </div>
          <div className="rounded-xl border border-[#FFD700]/25 bg-[#0F3824]/35 p-5">
            <p className="text-xs font-medium text-[#F5C451]">Хүрэлцэн ирэх</p>
            <p className="font-mono-tabular mt-2 text-3xl font-semibold text-[#FFD700]">
              {stats.attending_count}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0A2E1C]/25 p-5">
            <p className="text-xs font-medium text-white/60">Боломжгүй</p>
            <p className="font-mono-tabular mt-2 text-3xl font-semibold text-[#F47900]">
              {stats.declined_count}
            </p>
          </div>
          <div className="rounded-xl border border-[#FFD700]/25 bg-[#0F3824]/35 p-5">
            <p className="text-xs font-medium text-[#F5C451]">Нийт зочдын тоо</p>
            <p className="font-mono-tabular mt-2 text-3xl font-semibold text-white">
              {stats.total_headcount}
            </p>
          </div>
        </section>

        {activeTab === 'guests' ? (
          <div className="mt-8 space-y-6">
            {/* Add Guest Form */}
            <section className="rounded-2xl border border-white/10 bg-[#0A2E1C]/20 p-6">
              <h2 className="font-display text-2xl font-semibold text-[#FFD700]">
                Шинэ зочин нэмэх ба урилгын холбоос үүсгэх
              </h2>
              <form
                onSubmit={handleCreateGuest}
                className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[1fr_220px_auto]"
              >
                <div>
                  <label htmlFor="guest-name-input" className="block text-xs font-medium text-white/75">
                    Зочны овог, нэр
                  </label>
                  <input
                    id="guest-name-input"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Жишээ нь: Б. Тэмүүлэн"
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#060A08] px-4 text-sm text-white placeholder:text-white/35 focus:border-[#FFD700] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="guest-company-select" className="block text-xs font-medium text-white/75">
                    Компани
                  </label>
                  <select
                    id="guest-company-select"
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value as CompanyName)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#060A08] px-4 text-sm text-white focus:border-[#FFD700] focus:outline-none"
                  >
                    <option value="Уулс Заамар">Уулс Заамар</option>
                    <option value="Шар Нарст">Шар Нарст</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={creatingGuest}
                    className="uiverse-gold-btn w-full md:w-auto disabled:opacity-50"
                  >
                    <span className="uiverse-gold-btn-inner min-h-[44px] px-5 text-sm font-semibold text-[#FFD700] whitespace-nowrap shrink-0">
                      <UserPlus className="h-4 w-4 text-[#F47900]" />
                      <span>{creatingGuest ? 'Үүсгэж байна...' : 'Урилга үүсгэх'}</span>
                    </span>
                  </button>
                </div>
              </form>
              {guestError && (
                <p role="alert" className="mt-3 text-sm text-[#F47900]">
                  {guestError}
                </p>
              )}
            </section>

            {/* Filter & Search Bar */}
            <section className="rounded-2xl border border-white/10 bg-[#0A2E1C]/15">
              <div className="flex flex-col gap-4 border-b border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                  <label htmlFor="guest-search" className="sr-only">
                    Зочин хайх
                  </label>
                  <input
                    id="guest-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Зочны нэр эсвэл компаниар хайх..."
                    className="min-h-[40px] w-full rounded-xl border border-white/15 bg-[#060A08] pl-10 pr-4 text-sm text-white placeholder:text-white/40 focus:border-[#FFD700] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[#060A08] p-1">
                  {(
                    [
                      { key: 'all', label: 'Бүгд' },
                      { key: 'attending', label: 'Ирэх' },
                      { key: 'pending', label: 'Хүлээгдэж буй' },
                      { key: 'declined', label: 'Боломжгүй' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setStatusFilter(item.key)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        statusFilter === item.key
                          ? 'bg-[#0F3824] text-[#FFD700]'
                          : 'text-white/65 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Guest Table */}
              {loadingData && guests.length === 0 ? (
                <div className="p-8 text-center text-sm text-white/60">
                  Зочдын мэдээлэл ачаалж байна...
                </div>
              ) : filteredGuests.length === 0 ? (
                <div className="p-10 text-center text-sm text-white/60">
                  Тохирох зочин олдсонгүй. Дээрх хэсгээс шинэ урилга үүсгэнэ үү.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-xs text-white/55">
                        <th className="px-5 py-3.5 font-medium">Зочин</th>
                        <th className="px-5 py-3.5 font-medium">Төлөв</th>
                        <th className="px-5 py-3.5 text-right font-medium">Тоо</th>
                        <th className="px-5 py-3.5 font-medium">Төхөөрөмжийн түгжээ</th>
                        <th className="px-5 py-3.5 text-right font-medium">Үйлдэл</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {filteredGuests.map((guest) => (
                        <tr key={guest.id} className="hover:bg-white/[0.02]">
                          <td className="px-5 py-4">
                            <div className="font-medium text-white">{guest.name}</div>
                            <div className="mt-0.5 text-xs text-white/55">
                              {guest.company} · <span className="font-mono-tabular">{guest.slug}</span>
                            </div>
                            {guest.guest_note && (
                              <div className="mt-1 text-xs text-[#F5C451]">
                                Тэмдэглэл: {guest.guest_note}
                              </div>
                            )}
                          </td>

                          <td className="px-5 py-4 whitespace-nowrap">
                            {guest.rsvp_status === 'attending' && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FFD700]">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Хүрэлцэн ирнэ</span>
                              </span>
                            )}
                            {guest.rsvp_status === 'declined' && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F47900]">
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Боломжгүй</span>
                              </span>
                            )}
                            {guest.rsvp_status === 'pending' && (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/60">
                                <Clock className="h-3.5 w-3.5" />
                                <span>Хүлээгдэж буй</span>
                              </span>
                            )}
                          </td>

                          <td className="font-mono-tabular px-5 py-4 text-right text-white">
                            {guest.rsvp_status === 'attending' ? guest.guest_count : '—'}
                          </td>

                          <td className="px-5 py-4 whitespace-nowrap">
                            {guest.device_token ? (
                              <div className="flex items-center gap-3">
                                <span className="inline-flex items-center gap-1.5 text-xs text-[#F5C451]">
                                  <Lock className="h-3.5 w-3.5" />
                                  <span>Идэвхжсэн</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleResetLock(guest.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-xs text-white/80 hover:border-[#FFD700]/60 hover:text-[#FFD700]"
                                >
                                  <Unlock className="h-3 w-3" />
                                  <span>Түгжээ тайлах</span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-white/45">Нээгдээгүй</span>
                            )}
                          </td>

                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopyInviteLink(guest.slug)}
                                aria-label={`${guest.name} зочны линкийг хуулах`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFD700]/30 bg-[#0F3824]/60 px-3 py-1.5 text-xs font-medium text-[#FFD700] hover:border-[#FFD700] whitespace-nowrap shrink-0"
                              >
                                {copiedSlug === guest.slug ? (
                                  <>
                                    <Check className="h-3.5 w-3.5" />
                                    <span>Хуулагдлаа</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" />
                                    <span>Линк хуулах</span>
                                  </>
                                )}
                              </button>

                              <a
                                href={`/invite/${guest.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${guest.name} урилгыг нээх`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-white/70 hover:border-[#FFD700]/50 hover:text-white"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>

                              <button
                                type="button"
                                onClick={() => handleDeleteGuest(guest.id)}
                                aria-label={`${guest.name} зочныг устгах`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-white/60 hover:border-[#F47900]/60 hover:text-[#F47900]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        ) : (
          /* Tab 2: Live Event Settings Editor */
          <section className="mt-8 rounded-2xl border border-white/10 bg-[#0A2E1C]/20 p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-[#FFD700]">
              Арга хэмжээний мэдээлэл ба шууд засвар
            </h2>
            <p className="mt-1 text-sm text-white/65">
              Энд хадгалсан бүх өөрчлөлт зочдын урилга дээр шууд шинэчлэгдэнэ.
            </p>

            {settingsForm && (
              <form onSubmit={handleSaveSettings} className="mt-6 space-y-6">
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor="setting-title" className="block text-xs font-medium text-white/80">
                      Арга хэмжээний гарчиг
                    </label>
                    <input
                      id="setting-title"
                      type="text"
                      value={settingsForm.title}
                      onChange={(e) => setSettingsForm({ ...settingsForm, title: e.target.value })}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#060A08] px-4 text-sm text-white focus:border-[#FFD700] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-motto" className="block text-xs font-medium text-white/80">
                      Бичгийн машины уриа (Typewriter Motto)
                    </label>
                    <input
                      id="setting-motto"
                      type="text"
                      value={settingsForm.typewriter_motto}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, typewriter_motto: e.target.value })
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#060A08] px-4 text-sm text-white focus:border-[#FFD700] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-date" className="block text-xs font-medium text-white/80">
                      Огноо ба цаг
                    </label>
                    <input
                      id="setting-date"
                      type="datetime-local"
                      value={settingsForm.event_date}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, event_date: e.target.value })
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#060A08] px-4 text-sm text-white focus:border-[#FFD700] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-venue" className="block text-xs font-medium text-white/80">
                      Зохион байгуулагдах газар (Venue Name)
                    </label>
                    <input
                      id="setting-venue"
                      type="text"
                      value={settingsForm.venue_name}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, venue_name: e.target.value })
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#060A08] px-4 text-sm text-white focus:border-[#FFD700] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="setting-maps" className="block text-xs font-medium text-white/80">
                      Google Maps холбоос эсвэл координат (Жишээ: 47.9126, 106.9248 эсвэл Google Maps URL)
                    </label>
                    <input
                      id="setting-maps"
                      type="text"
                      value={settingsForm.google_maps_url}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, google_maps_url: e.target.value })
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#060A08] px-4 text-sm text-white focus:border-[#FFD700] focus:outline-none"
                    />
                    <p className="mt-1.5 text-xs text-white/50">
                      Хөрвүүлсэн цэг:{' '}
                      <span className="text-[#F5C451]">
                        {parseGoogleMapsUrl(settingsForm.google_maps_url, settingsForm.venue_name).label}
                      </span>
                    </p>
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="setting-dress" className="block text-xs font-medium text-white/80">
                      Хувцаслалтын код (Dress Code)
                    </label>
                    <input
                      id="setting-dress"
                      type="text"
                      value={settingsForm.dress_code}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, dress_code: e.target.value })
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#060A08] px-4 text-sm text-white focus:border-[#FFD700] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="setting-ceo-name" className="block text-xs font-medium text-white/80">
                      Захирлын нэр / албан тушаал
                    </label>
                    <input
                      id="setting-ceo-name"
                      type="text"
                      value={settingsForm.ceo_name}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, ceo_name: e.target.value })
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#060A08] px-4 text-sm text-white focus:border-[#FFD700] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="setting-ceo-message" className="block text-xs font-medium text-white/80">
                      Захирлын урилгын үг (2-р слайд)
                    </label>
                    <textarea
                      id="setting-ceo-message"
                      rows={4}
                      value={settingsForm.ceo_message}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, ceo_message: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060A08] p-4 text-sm leading-relaxed text-white focus:border-[#FFD700] focus:outline-none"
                    />
                  </div>
                </div>

                {settingsNotice && (
                  <p
                    role="status"
                    className={`text-sm font-medium ${
                      settingsNotice.type === 'ok' ? 'text-[#FFD700]' : 'text-[#F47900]'
                    }`}
                  >
                    {settingsNotice.text}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="uiverse-gold-btn disabled:opacity-50"
                  >
                    <span className="uiverse-gold-btn-inner px-7 py-3 text-sm font-semibold text-[#FFD700]">
                      <Save className="h-4 w-4 text-[#F47900]" />
                      <span>{savingSettings ? 'Хадгалж байна...' : 'Өөрчлөлт хадгалах'}</span>
                    </span>
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
