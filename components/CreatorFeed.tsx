'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  Crown,
  Gift,
  Heart,
  Image as ImageIcon,
  Lock,
  Maximize2,
  QrCode,
  Radio,
  Send,
  Unlock,
  UserPlus,
  X
} from 'lucide-react';

interface AlbumItem {
  id: string;
  post_id: string;
  media_url: string;
  sort_order: number;
  included_in_full_album?: boolean;
  is_blurred?: boolean;
  blur_from_here?: boolean;
}

interface FeedPost {
  id: string;
  title: string;
  description?: string | null;
  media_url: string;
  media_type?: string | null;
  album_name?: string | null;
  is_album?: boolean | null;
  album_price?: number | null;
  token_price?: number | null;
  is_vip?: boolean | null;
  is_secret?: boolean | null;
  is_story?: boolean | null;
  force_blur?: boolean | null;
  is_published?: boolean | null;
  created_at?: string | null;
}

interface StoryEntry {
  id: string;
  title: string;
  media_url: string;
  media_type?: 'image' | 'video';
  is_highlight?: boolean;
  highlight_label?: string;
}

interface TokenPackage {
  id: string;
  label: string;
  tokens_amount: number;
  price_brl: number;
  badge?: string | null;
  is_popular?: boolean | null;
}

interface GiftItem {
  id: string;
  name: string;
  icon: string;
  token_cost: number;
}

interface AlbumUnlockRow {
  id: string;
  post_id: string;
  user_id?: string | null;
  user_email?: string | null;
  unlocked_until: string;
}

interface LiveChatMessage {
  id: string;
  sender: string;
  text: string;
  createdAt: string;
}

interface PixCheckoutState {
  open: boolean;
  type: 'vip' | 'tokens' | 'album';
  title: string;
  value: number;
  tokensAmount?: number;
  albumId?: string;
  loading: boolean;
  error?: string;
  paymentId?: string;
  payload?: string | null;
  encodedImage?: string | null;
  invoiceUrl?: string | null;
  copied?: boolean;
}

interface CreatorFeedProps {
  user?: {
    id?: string | null;
    email?: string | null;
  } | null;
}

function isVideoMedia(url: string, mediaType?: string | null) {
  if (mediaType === 'video') return true;
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(String(url || '').trim());
}

function formatBrl(amount: number) {
  return Number(amount || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

function formatRemainingDays(isoDate: string) {
  const diffMs = new Date(isoDate).getTime() - Date.now();
  const days = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  return `${days} ${days === 1 ? 'dia restante' : 'dias restantes'}`;
}

export default function CreatorFeed({ user }: CreatorFeedProps) {
  const supabase = useMemo(() => createClient() as any, []);

  // Usuário / perfil
  const [userId, setUserId] = useState<string | null>(user?.id || null);
  const [userEmail, setUserEmail] = useState<string | null>(
    user?.email ? user.email.trim().toLowerCase() : null
  );
  const [userRole, setUserRole] = useState<string>('free');
  const [tokensBalance, setTokensBalance] = useState<number>(0);

  // Auth modal (exigido para compra de álbum / cadastro)
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [authEmailInput, setAuthEmailInput] = useState('');
  const [authPasswordInput, setAuthPasswordInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);
  const [pendingAlbumAfterAuth, setPendingAlbumAfterAuth] =
    useState<FeedPost | null>(null);

  // Dados do feed
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [albumItemsByPost, setAlbumItemsByPost] = useState<
    Record<string, AlbumItem[]>
  >({});
  const [activePhotoIndexByPost, setActivePhotoIndexByPost] = useState<
    Record<string, number>
  >({});
  const [albumUnlocks, setAlbumUnlocks] = useState<AlbumUnlockRow[]>([]);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});

  // Site / VIP / Tokens / Presentes / Live
  const [siteInfo, setSiteInfo] = useState({
    brand_name: 'DIDIFOTOS VIP',
    creator_handle: '@didifotos',
    bio_text: 'Conteúdo exclusivo, álbuns completos e transmissões ao vivo.',
    avatar_url: '',
    vip_price_brl: 29.9,
    vip_duration_days: 30,
    vip_badge_text: 'VIP',
    show_stories: true,
    stories_json: [] as StoryEntry[]
  });
  const [tokenPackages, setTokenPackages] = useState<TokenPackage[]>([]);
  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [liveState, setLiveState] = useState({
    is_live: false,
    title: 'Live Exclusiva com Membros',
    stream_url: '',
    vip_only: false
  });
  const [liveFullscreen, setLiveFullscreen] = useState(false);
  const [liveChatMessages, setLiveChatMessages] = useState<LiveChatMessage[]>([
    {
      id: 'welcome-live',
      sender: '@didifotos',
      text: 'Bem-vindos à live! Mandem mensagens ou presentes no chat.',
      createdAt: 'Agora'
    }
  ]);
  const [liveChatInput, setLiveChatInput] = useState('');

  // Modal de Story em Tela Cheia
  const [storyViewerIndex, setStoryViewerIndex] = useState<number | null>(null);

  // Modal de Tokens / Presentes
  const [tokensModalOpen, setTokensModalOpen] = useState(false);
  const [giftTargetPost, setGiftTargetPost] = useState<FeedPost | null>(null);

  // Checkout Pix
  const [pixCheckout, setPixCheckout] = useState<PixCheckoutState>({
    open: false,
    type: 'tokens',
    title: '',
    value: 0,
    loading: false
  });

  // Verifica query ?live=fullscreen na abertura
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('live') === 'fullscreen') {
      setLiveFullscreen(true);
    }
  }, []);

  const loadFeedData = useCallback(async () => {
    try {
      const {
        data: { user: authUser }
      } = await supabase.auth.getUser();

      let currentUserId: string | null = authUser?.id || user?.id || null;
      let currentUserEmail: string | null =
        authUser?.email?.trim().toLowerCase() ||
        (user?.email ? user.email.trim().toLowerCase() : null);

      setUserId(currentUserId);
      setUserEmail(currentUserEmail);

      if (currentUserId) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('role, tokens_balance, email')
          .eq('id', currentUserId)
          .maybeSingle();

        if (prof) {
          setUserRole(prof.role || 'free');
          setTokensBalance(Number(prof.tokens_balance ?? 0));
          if (prof.email) {
            currentUserEmail = String(prof.email).trim().toLowerCase();
            setUserEmail(currentUserEmail);
          }
        }
      } else {
        setUserRole('free');
        setTokensBalance(0);
      }

      const [
        postsRes,
        itemsRes,
        siteRes,
        pkgsRes,
        giftsRes,
        liveRes,
        unlocksRes
      ] = await Promise.all([
        supabase
          .from('posts')
          .select('*')
          .eq('is_published', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('album_items')
          .select('*')
          .order('sort_order', { ascending: true }),
        supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
        supabase
          .from('token_packages')
          .select('*')
          .eq('active', true)
          .order('sort_order', { ascending: true }),
        supabase.from('gifts').select('*').eq('active', true),
        supabase.from('live_settings').select('*').eq('id', 1).maybeSingle(),
        supabase
          .from('album_unlocks')
          .select('id, post_id, user_id, user_email, unlocked_until')
          .gt('unlocked_until', new Date().toISOString())
      ]);

      const publishedPosts: FeedPost[] = postsRes.data || [];
      setPosts(publishedPosts);

      const initialLikes: Record<string, number> = {};
      publishedPosts.forEach((p, idx) => {
        initialLikes[p.id] = 48 + ((idx * 17) % 120);
      });
      setLikeCounts(initialLikes);

      const grouped: Record<string, AlbumItem[]> = {};
      for (const it of itemsRes.data || []) {
        const pid = String(it.post_id);
        if (!grouped[pid]) grouped[pid] = [];
        grouped[pid].push({
          id: it.id,
          post_id: it.post_id,
          media_url: it.media_url,
          sort_order: Number(it.sort_order ?? 0),
          included_in_full_album:
            it.included_in_full_album === undefined
              ? true
              : Boolean(it.included_in_full_album),
          is_blurred: Boolean(it.is_blurred),
          blur_from_here: Boolean(it.blur_from_here)
        });
      }
      setAlbumItemsByPost(grouped);

      if (siteRes.data) {
        setSiteInfo({
          brand_name: siteRes.data.brand_name || 'DIDIFOTOS VIP',
          creator_handle: siteRes.data.creator_handle || '@didifotos',
          bio_text:
            siteRes.data.bio_text ||
            'Conteúdo exclusivo, álbuns completos e transmissões ao vivo.',
          avatar_url: siteRes.data.avatar_url || '',
          vip_price_brl: Number(siteRes.data.vip_price_brl ?? 29.9),
          vip_duration_days: Number(siteRes.data.vip_duration_days ?? 30),
          vip_badge_text: siteRes.data.vip_badge_text || 'VIP',
          show_stories:
            siteRes.data.show_stories === undefined
              ? true
              : Boolean(siteRes.data.show_stories),
          stories_json: Array.isArray(siteRes.data.stories_json)
            ? siteRes.data.stories_json
            : []
        });
      }

      setTokenPackages(pkgsRes.data || []);
      setGifts(giftsRes.data || []);

      if (liveRes.data) {
        const isNowLive = Boolean(liveRes.data.is_live);
        setLiveState({
          is_live: isNowLive,
          title: liveRes.data.title || 'Live Exclusiva com Membros',
          stream_url: liveRes.data.stream_url || '',
          vip_only: Boolean(liveRes.data.vip_only)
        });
        if (!isNowLive) {
          setLiveFullscreen(false);
        }
      }

      const validUnlocks = (unlocksRes.data || []).filter((u: AlbumUnlockRow) => {
        if (!currentUserId && !currentUserEmail) return false;
        const matchUser = currentUserId && u.user_id === currentUserId;
        const matchEmail =
          currentUserEmail &&
          u.user_email &&
          u.user_email.toLowerCase() === currentUserEmail;
        return Boolean(matchUser || matchEmail);
      });
      setAlbumUnlocks(validUnlocks);
    } catch {
      // Mantém estado atual em caso de falha de rede temporária
    }
  }, [supabase, user?.email, user?.id]);

  useEffect(() => {
    loadFeedData();
  }, [loadFeedData]);

  // Registra presença leve no feed
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let sid = window.sessionStorage.getItem('didifotos_session_id');
    if (!sid) {
      sid = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem('didifotos_session_id', sid);
    }

    fetch('/api/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: sid,
        userId,
        visitorLabel: userEmail || 'Visitante',
        role: userRole,
        pagePath: window.location.pathname || '/'
      })
    }).catch(() => {});
  }, [userEmail, userId, userRole]);

  // Lista unificada de Stories (site_settings.stories_json + posts marcados como is_story)
  const storiesList = useMemo<StoryEntry[]>(() => {
    const fromSettings = Array.isArray(siteInfo.stories_json)
      ? siteInfo.stories_json
      : [];
    const fromPosts: StoryEntry[] = posts
      .filter((p) => Boolean(p.is_story))
      .map((p) => ({
        id: `post-story-${p.id}`,
        title: p.title,
        media_url: p.media_url,
        media_type: isVideoMedia(p.media_url, p.media_type) ? 'video' : 'image',
        is_highlight: true,
        highlight_label: p.album_name || 'Story'
      }));
    return [...fromSettings, ...fromPosts];
  }, [posts, siteInfo.stories_json]);

  const getAlbumUnlockForPost = useCallback(
    (postId: string): AlbumUnlockRow | undefined => {
      const now = Date.now();
      return albumUnlocks.find(
        (u) => u.post_id === postId && new Date(u.unlocked_until).getTime() > now
      );
    },
    [albumUnlocks]
  );

  // Calcula se uma foto específica dentro do álbum deve ter blur
  const isPhotoBlurredForUser = useCallback(
    (
      post: FeedPost,
      items: AlbumItem[],
      photoIndex: number,
      currentItem?: AlbumItem
    ) => {
      if (userRole === 'vip' || userRole === 'admin') return false;
      if (getAlbumUnlockForPost(post.id)) return false;

      if (post.force_blur) return true;

      if (currentItem?.is_blurred) return true;

      const cutoffIdx = items.findIndex((it) => Boolean(it.blur_from_here));
      if (cutoffIdx !== -1 && photoIndex >= cutoffIdx) {
        return true;
      }

      return false;
    },
    [getAlbumUnlockForPost, userRole]
  );

  const openPixCheckout = useCallback(
    async (opts: {
      type: 'vip' | 'tokens' | 'album';
      title: string;
      value: number;
      tokensAmount?: number;
      albumId?: string;
    }) => {
      setPixCheckout({
        open: true,
        type: opts.type,
        title: opts.title,
        value: opts.value,
        tokensAmount: opts.tokensAmount,
        albumId: opts.albumId,
        loading: true,
        error: undefined,
        paymentId: undefined,
        payload: null,
        encodedImage: null,
        invoiceUrl: null,
        copied: false
      });

      try {
        const res = await fetch('/api/create-pix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: opts.type,
            title: opts.title,
            value: opts.value,
            tokensAmount: opts.tokensAmount || 0,
            albumId: opts.albumId || null,
            userId,
            userEmail
          })
        });

        const data = await res.json();
        if (!res.ok || data?.error) {
          throw new Error(data?.error || 'Não foi possível gerar o Pix.');
        }

        setPixCheckout((prev) => ({
          ...prev,
          loading: false,
          paymentId: data.paymentId,
          payload: data.payload || null,
          encodedImage: data.encodedImage || null,
          invoiceUrl: data.invoiceUrl || null
        }));
      } catch (err: any) {
        setPixCheckout((prev) => ({
          ...prev,
          loading: false,
          error: err?.message || 'Erro ao gerar cobrança Pix.'
        }));
      }
    },
    [userEmail, userId]
  );

  // Compra de álbum completo exige conta cadastrada para vincular os 10 dias de acesso
  const handleBuyFullAlbum = useCallback(
    (post: FeedPost) => {
      const price = Number(post.album_price || 0);
      if (price <= 0) {
        openPixCheckout({
          type: 'album',
          title: `Álbum Completo: ${post.title} (10 dias)`,
          value: 29.9,
          albumId: post.id
        });
        return;
      }

      if (!userId && !userEmail) {
        setPendingAlbumAfterAuth(post);
        setAuthMode('signup');
        setAuthFeedback(
          'Crie sua conta ou entre para comprar o álbum completo e liberar o acesso por 10 dias.'
        );
        setAuthModalOpen(true);
        return;
      }

      openPixCheckout({
        type: 'album',
        title: `Álbum Completo: ${post.title} (10 dias)`,
        value: price,
        albumId: post.id
      });
    },
    [openPixCheckout, userEmail, userId]
  );

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailClean = authEmailInput.trim().toLowerCase();
    const passClean = authPasswordInput.trim();

    if (!emailClean || !passClean) {
      setAuthFeedback('Preencha e-mail e senha.');
      return;
    }

    setAuthLoading(true);
    setAuthFeedback(null);

    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: emailClean,
          password: passClean
        });
        if (error) throw new Error(error.message);

        if (data?.user?.id) {
          await supabase.from('profiles').upsert(
            [
              {
                id: data.user.id,
                email: emailClean,
                role: 'free',
                tokens_balance: 10
              }
            ],
            { onConflict: 'id' }
          );
        }

        setUserId(data?.user?.id || null);
        setUserEmail(emailClean);
        setAuthModalOpen(false);
        await loadFeedData();

        if (pendingAlbumAfterAuth) {
          const target = pendingAlbumAfterAuth;
          setPendingAlbumAfterAuth(null);
          openPixCheckout({
            type: 'album',
            title: `Álbum Completo: ${target.title} (10 dias)`,
            value: Number(target.album_price || 29.9),
            albumId: target.id
          });
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailClean,
          password: passClean
        });
        if (error) throw new Error(error.message);

        setUserId(data?.user?.id || null);
        setUserEmail(emailClean);
        setAuthModalOpen(false);
        await loadFeedData();

        if (pendingAlbumAfterAuth) {
          const target = pendingAlbumAfterAuth;
          setPendingAlbumAfterAuth(null);
          openPixCheckout({
            type: 'album',
            title: `Álbum Completo: ${target.title} (10 dias)`,
            value: Number(target.album_price || 29.9),
            albumId: target.id
          });
        }
      }
    } catch (err: any) {
      setAuthFeedback(err?.message || 'Falha na autenticação.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendGiftToPost = async (gift: GiftItem) => {
    if (!giftTargetPost) return;
    if (!userId) {
      setAuthMode('signup');
      setAuthFeedback('Faça cadastro ou login para enviar presentes com tokens.');
      setAuthModalOpen(true);
      return;
    }
    if (tokensBalance < gift.token_cost) {
      setGiftTargetPost(null);
      setTokensModalOpen(true);
      return;
    }

    const nextBalance = tokensBalance - gift.token_cost;
    setTokensBalance(nextBalance);

    await supabase
      .from('profiles')
      .update({ tokens_balance: nextBalance })
      .eq('id', userId);

    await supabase.from('gift_orders').insert([
      {
        gift_id: gift.id,
        gift_name: gift.name,
        gift_icon: gift.icon,
        tokens_spent: gift.token_cost,
        sender_name: userEmail || 'Membro VIP',
        sender_email: userEmail
      }
    ]);

    setGiftTargetPost(null);
  };

  const handleSendLiveChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveChatInput.trim()) return;
    setLiveChatMessages((prev) => [
      ...prev,
      {
        id: `msg-${Date.now()}`,
        sender: userEmail ? userEmail.split('@')[0] : 'Visitante',
        text: liveChatInput.trim(),
        createdAt: 'Agora'
      }
    ]);
    setLiveChatInput('');
  };

  const activeStory =
    storyViewerIndex !== null ? storiesList[storyViewerIndex] || null : null;

  return (
    <div className="min-h-screen bg-black text-white pb-20">
      {/* Cabeçalho Superior */}
      <header className="sticky top-0 z-30 bg-black/90 backdrop-blur-md border-b border-zinc-800/80 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-base font-extrabold tracking-wide bg-gradient-to-r from-pink-400 via-purple-400 to-amber-300 bg-clip-text text-transparent truncate">
              {siteInfo.brand_name}
            </span>
            {userRole === 'vip' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                <Crown className="w-3 h-3" />
                {siteInfo.vip_badge_text || 'VIP'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTokensModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-amber-500/40 px-3 py-1.5 text-xs font-bold text-amber-300 transition"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{tokensBalance}</span>
            </button>

            {!userId ? (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthFeedback(null);
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-pink-600 to-purple-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Cadastrar</span>
              </button>
            ) : (
              <a
                href="/account"
                className="rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200"
              >
                Conta
              </a>
            )}

            <a
              href="/admin"
              className="rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-3 py-1.5 text-xs font-semibold text-purple-300"
            >
              Painel
            </a>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-5">
        {/* Banner / Card de Live Ativa */}
        {liveState.is_live && (
          <div className="rounded-2xl bg-gradient-to-r from-rose-950/80 via-zinc-950 to-purple-950/80 border border-rose-500/40 p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white animate-pulse">
                  <Radio className="w-3 h-3" />
                  AO VIVO
                </span>
                <span className="text-xs text-zinc-300 truncate">
                  {liveState.title}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                Assista em tela cheia com chat e interação ao vivo.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setLiveFullscreen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-3.5 py-2 text-xs font-bold text-white shrink-0 transition"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Tela Cheia</span>
            </button>
          </div>
        )}

        {/* Stories & Destaques */}
        {siteInfo.show_stories && storiesList.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center gap-3 overflow-x-auto pb-2 no-scrollbar">
              {storiesList.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStoryViewerIndex(idx)}
                  className="flex flex-col items-center gap-1 shrink-0 group"
                >
                  <div className="w-16 h-16 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600">
                    <div className="w-full h-full rounded-full overflow-hidden bg-zinc-900 border-2 border-black">
                      {isVideoMedia(st.media_url, st.media_type) ? (
                        <video
                          src={st.media_url}
                          className="w-full h-full object-cover"
                          muted
                          playsInline
                        />
                      ) : (
                        <img
                          src={st.media_url}
                          alt={st.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition"
                        />
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-zinc-300 max-w-[72px] truncate">
                    {st.is_highlight && st.highlight_label
                      ? st.highlight_label
                      : st.title}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Feed de Álbuns e Postagens */}
        <section className="space-y-6">
          {posts.length === 0 ? (
            <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-8 text-center text-sm text-zinc-400">
              Nenhuma postagem publicada no momento. Acesse o{' '}
              <a href="/admin" className="text-pink-400 underline">
                Painel
              </a>{' '}
              para publicar álbuns e fotos.
            </div>
          ) : (
            posts.map((post) => {
              const items = albumItemsByPost[post.id] || [];
              const photoUrls: AlbumItem[] =
                items.length > 0
                  ? items
                  : [
                      {
                        id: `cover-${post.id}`,
                        post_id: post.id,
                        media_url: post.media_url,
                        sort_order: 1,
                        included_in_full_album: true,
                        is_blurred: Boolean(post.force_blur),
                        blur_from_here: false
                      }
                    ];

              const activeIdx = Math.min(
                activePhotoIndexByPost[post.id] || 0,
                Math.max(0, photoUrls.length - 1)
              );
              const currentItem = photoUrls[activeIdx];
              const currentUrl = currentItem?.media_url || post.media_url;
              const isBlurred = isPhotoBlurredForUser(
                post,
                photoUrls,
                activeIdx,
                currentItem
              );
              const activeUnlock = getAlbumUnlockForPost(post.id);
              const isAlbumPost = Boolean(post.is_album) || photoUrls.length > 1;
              const albumPrice = Number(post.album_price || 0);

              return (
                <article
                  key={post.id}
                  className="rounded-2xl bg-zinc-950 border border-zinc-800/90 overflow-hidden shadow-xl"
                >
                  {/* Cabeçalho do Post / Álbum */}
                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
                        {siteInfo.creator_handle
                          .replace('@', '')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-bold text-white truncate">
                            {post.title}
                          </h2>
                          {isAlbumPost && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/20 border border-purple-400/40 px-2 py-0.5 text-[10px] font-semibold text-purple-200 shrink-0">
                              <ImageIcon className="w-3 h-3" />
                              {photoUrls.length}{' '}
                              {photoUrls.length === 1 ? 'foto' : 'fotos'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {siteInfo.creator_handle}
                          {activeUnlock
                            ? ` • Liberado (${formatRemainingDays(
                                activeUnlock.unlocked_until
                              )})`
                            : ''}
                        </p>
                      </div>
                    </div>

                    {isAlbumPost &&
                      albumPrice > 0 &&
                      !activeUnlock &&
                      userRole !== 'vip' && (
                        <button
                          type="button"
                          onClick={() => handleBuyFullAlbum(post)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-3 py-1.5 text-xs font-bold text-white shrink-0 transition"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Álbum 10d • {formatBrl(albumPrice)}</span>
                        </button>
                      )}
                  </div>

                  {/* Mídia Principal com Blur Seletivo e Controles do Álbum */}
                  <div className="relative bg-black aspect-[4/5] max-h-[540px] w-full overflow-hidden">
                    {isVideoMedia(currentUrl, post.media_type) ? (
                      <video
                        src={currentUrl}
                        controls={!isBlurred}
                        playsInline
                        className={`w-full h-full object-cover transition duration-300 ${
                          isBlurred ? 'blur-2xl scale-110 brightness-75' : ''
                        }`}
                      />
                    ) : (
                      <img
                        src={currentUrl}
                        alt={`${post.title} - foto ${activeIdx + 1}`}
                        className={`w-full h-full object-cover transition duration-300 ${
                          isBlurred ? 'blur-2xl scale-110 brightness-75' : ''
                        }`}
                      />
                    )}

                    {isBlurred && (
                      <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center p-5 text-center space-y-3">
                        <div className="w-11 h-11 rounded-full bg-zinc-900/90 border border-pink-500/50 flex items-center justify-center text-pink-400">
                          <Lock className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-white">
                            Foto {activeIdx + 1} de {photoUrls.length} bloqueada
                          </p>
                          <p className="text-xs text-zinc-300 max-w-xs">
                            {isAlbumPost && albumPrice > 0
                              ? `Compre o álbum completo por ${formatBrl(
                                  albumPrice
                                )} e libere o acesso por 10 dias.`
                              : 'Assine o VIP para desbloquear o conteúdo.'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          {isAlbumPost && albumPrice > 0 && (
                            <button
                              type="button"
                              onClick={() => handleBuyFullAlbum(post)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 px-4 py-2 text-xs font-bold text-white shadow-lg"
                            >
                              <Unlock className="w-3.5 h-3.5" />
                              <span>
                                Comprar Álbum (10 dias) • {formatBrl(albumPrice)}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              openPixCheckout({
                                type: 'vip',
                                title: `Acesso VIP (${siteInfo.vip_duration_days} dias)`,
                                value: siteInfo.vip_price_brl
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 px-3.5 py-2 text-xs font-bold text-amber-200"
                          >
                            <Crown className="w-3.5 h-3.5" />
                            <span>VIP {formatBrl(siteInfo.vip_price_brl)}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {photoUrls.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setActivePhotoIndexByPost((prev) => ({
                              ...prev,
                              [post.id]:
                                activeIdx === 0
                                  ? photoUrls.length - 1
                                  : activeIdx - 1
                            }))
                          }
                          aria-label="Foto anterior"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 border border-white/15 flex items-center justify-center text-white"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setActivePhotoIndexByPost((prev) => ({
                              ...prev,
                              [post.id]:
                                activeIdx >= photoUrls.length - 1
                                  ? 0
                                  : activeIdx + 1
                            }))
                          }
                          aria-label="Próxima foto"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 border border-white/15 flex items-center justify-center text-white"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>

                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/60 px-2.5 py-1 rounded-full">
                          {photoUrls.map((it, dotIdx) => (
                            <button
                              key={it.id}
                              type="button"
                              onClick={() =>
                                setActivePhotoIndexByPost((prev) => ({
                                  ...prev,
                                  [post.id]: dotIdx
                                }))
                              }
                              className={`h-1.5 rounded-full transition-all ${
                                dotIdx === activeIdx
                                  ? 'w-4 bg-pink-400'
                                  : 'w-1.5 bg-white/45'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Faixa de miniaturas para ver todas as fotos do álbum diretamente no feed */}
                  {photoUrls.length > 1 && (
                    <div className="px-3.5 pt-3 flex items-center gap-2 overflow-x-auto pb-1">
                      {photoUrls.map((item, thumbIdx) => {
                        const thumbBlurred = isPhotoBlurredForUser(
                          post,
                          photoUrls,
                          thumbIdx,
                          item
                        );
                        const isCurrent = thumbIdx === activeIdx;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              setActivePhotoIndexByPost((prev) => ({
                                ...prev,
                                [post.id]: thumbIdx
                              }))
                            }
                            className={`relative w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition ${
                              isCurrent
                                ? 'border-pink-500 scale-105'
                                : 'border-zinc-800 opacity-75 hover:opacity-100'
                            }`}
                          >
                            {isVideoMedia(item.media_url) ? (
                              <video
                                src={item.media_url}
                                className={`w-full h-full object-cover ${
                                  thumbBlurred ? 'blur-sm' : ''
                                }`}
                                muted
                              />
                            ) : (
                              <img
                                src={item.media_url}
                                alt={`Miniatura ${thumbIdx + 1}`}
                                className={`w-full h-full object-cover ${
                                  thumbBlurred ? 'blur-sm' : ''
                                }`}
                              />
                            )}
                            {thumbBlurred && (
                              <span className="absolute inset-0 bg-black/45 flex items-center justify-center">
                                <Lock className="w-3.5 h-3.5 text-pink-300" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Ações e Descrição */}
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            const nextLiked = !likedIds[post.id];
                            setLikedIds((prev) => ({
                              ...prev,
                              [post.id]: nextLiked
                            }));
                            setLikeCounts((prev) => ({
                              ...prev,
                              [post.id]:
                                (prev[post.id] || 0) + (nextLiked ? 1 : -1)
                            }));
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200 hover:text-pink-400"
                        >
                          <Heart
                            className={`w-5 h-5 ${
                              likedIds[post.id]
                                ? 'fill-pink-500 text-pink-500'
                                : ''
                            }`}
                          />
                          <span>{likeCounts[post.id] ?? 0}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setGiftTargetPost(post)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
                        >
                          <Gift className="w-5 h-5" />
                          <span>Enviar Presente</span>
                        </button>
                      </div>

                      {isAlbumPost && albumPrice > 0 && !activeUnlock && (
                        <button
                          type="button"
                          onClick={() => handleBuyFullAlbum(post)}
                          className="text-xs font-bold text-emerald-400 hover:text-emerald-300"
                        >
                          Desbloquear álbum (10d) →
                        </button>
                      )}
                    </div>

                    {post.description && (
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        {post.description}
                      </p>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>

      {/* Visualizador de Story / Destaque em Tela Cheia */}
      {activeStory && storyViewerIndex !== null && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between">
          <div className="p-4 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent z-10">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-bold text-white">
                {activeStory.highlight_label || activeStory.title}
              </span>
              <span className="text-xs text-zinc-400">
                ({storyViewerIndex + 1}/{storiesList.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStoryViewerIndex(null)}
              className="w-9 h-9 rounded-full bg-zinc-900/90 border border-zinc-700 flex items-center justify-center text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 relative flex items-center justify-center overflow-hidden">
            {isVideoMedia(activeStory.media_url, activeStory.media_type) ? (
              <video
                src={activeStory.media_url}
                autoPlay
                controls
                playsInline
                className="w-full h-full object-contain max-h-screen"
              />
            ) : (
              <img
                src={activeStory.media_url}
                alt={activeStory.title}
                className="w-full h-full object-contain max-h-screen"
              />
            )}

            {storiesList.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setStoryViewerIndex((prev) =>
                      prev === null
                        ? null
                        : prev === 0
                        ? storiesList.length - 1
                        : prev - 1
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStoryViewerIndex((prev) =>
                      prev === null
                        ? null
                        : prev >= storiesList.length - 1
                        ? 0
                        : prev + 1
                    )
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          <div className="p-4 bg-gradient-to-t from-black/85 to-transparent text-xs text-zinc-300">
            {activeStory.title}
          </div>
        </div>
      )}

      {/* Visualizador de Live em Tela Cheia (Estilo TikTok) */}
      {liveState.is_live && liveFullscreen && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between">
          <div className="p-4 flex items-center justify-between bg-gradient-to-b from-black/85 via-black/40 to-transparent z-10">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                <Radio className="w-3.5 h-3.5" />
                AO VIVO
              </span>
              <span className="text-sm font-bold text-white">
                {liveState.title}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setGiftTargetPost(posts[0] || null)}
                className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/50 px-3 py-1.5 text-xs font-bold text-amber-200"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>Presente</span>
              </button>
              <button
                type="button"
                onClick={() => setLiveFullscreen(false)}
                className="w-9 h-9 rounded-full bg-zinc-900/90 border border-zinc-700 flex items-center justify-center text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 relative flex items-center justify-center bg-zinc-950 overflow-hidden">
            {liveState.stream_url ? (
              isVideoMedia(liveState.stream_url) ? (
                <video
                  src={liveState.stream_url}
                  autoPlay
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <iframe
                  src={liveState.stream_url}
                  title={liveState.title}
                  allow="camera; microphone; autoplay; fullscreen"
                  className="w-full h-full border-0"
                />
              )
            ) : (
              <div className="text-center p-6 space-y-2">
                <Radio className="w-10 h-10 text-rose-500 mx-auto animate-pulse" />
                <p className="text-sm font-bold text-white">
                  {liveState.title}
                </p>
                <p className="text-xs text-zinc-400">
                  Transmissão ativa — interaja pelo chat abaixo.
                </p>
              </div>
            )}

            <div className="absolute bottom-20 left-4 right-4 max-w-md space-y-1.5 pointer-events-none">
              {liveChatMessages.slice(-4).map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-black/65 backdrop-blur-sm border border-white/10 px-3 py-1.5 text-xs"
                >
                  <span className="font-bold text-pink-300 mr-1.5">
                    {m.sender}:
                  </span>
                  <span className="text-zinc-100">{m.text}</span>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSendLiveChat}
            className="p-3.5 bg-zinc-950/95 border-t border-zinc-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={liveChatInput}
              onChange={(e) => setLiveChatInput(e.target.value)}
              placeholder="Enviar mensagem na live..."
              className="flex-1 rounded-full bg-zinc-900 border border-zinc-700 px-4 py-2 text-xs text-white focus:outline-none focus:border-pink-500"
            />
            <button
              type="submit"
              className="rounded-full bg-pink-600 hover:bg-pink-500 p-2.5 text-white"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Modal de Cadastro / Login */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {authMode === 'signup'
                  ? 'Criar Conta para Comprar Álbum'
                  : 'Entrar na Conta'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setAuthModalOpen(false);
                  setPendingAlbumAfterAuth(null);
                }}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {authFeedback && (
              <p className="text-xs text-amber-200 bg-amber-950/50 border border-amber-500/30 rounded-xl p-3">
                {authFeedback}
              </p>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <input
                type="email"
                value={authEmailInput}
                onChange={(e) => setAuthEmailInput(e.target.value)}
                placeholder="Seu e-mail"
                className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="password"
                value={authPasswordInput}
                onChange={(e) => setAuthPasswordInput(e.target.value)}
                placeholder="Sua senha (mín. 6 caracteres)"
                className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
              />
              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 py-2.5 text-sm font-bold text-white"
              >
                {authLoading
                  ? 'Aguarde...'
                  : authMode === 'signup'
                  ? 'Cadastrar e Gerar Pix'
                  : 'Entrar e Gerar Pix'}
              </button>
            </form>

            <button
              type="button"
              onClick={() =>
                setAuthMode((m) => (m === 'signup' ? 'signin' : 'signup'))
              }
              className="w-full text-xs text-zinc-400 hover:text-white"
            >
              {authMode === 'signup'
                ? 'Já tem conta? Entrar'
                : 'Ainda não tem conta? Cadastrar'}
            </button>
          </div>
        </div>
      )}

      {/* Modal de Pacotes de Tokens */}
      {tokensModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-amber-300 flex items-center gap-2">
                <Coins className="w-4 h-4" />
                Recarregar Tokens
              </h3>
              <button
                type="button"
                onClick={() => setTokensModalOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {(tokenPackages.length > 0
                ? tokenPackages
                : [
                    {
                      id: 'default-20',
                      label: 'Pacote 20 Tokens',
                      tokens_amount: 20,
                      price_brl: 29.9
                    },
                    {
                      id: 'default-50',
                      label: 'Pacote 50 Tokens',
                      tokens_amount: 50,
                      price_brl: 69.9
                    }
                  ]
              ).map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => {
                    setTokensModalOpen(false);
                    openPixCheckout({
                      type: 'tokens',
                      title: `${pkg.label} (${pkg.tokens_amount} tokens)`,
                      value: Number(pkg.price_brl),
                      tokensAmount: Number(pkg.tokens_amount)
                    });
                  }}
                  className="w-full flex items-center justify-between rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-4 py-3 text-left transition"
                >
                  <div>
                    <p className="text-sm font-bold text-white">{pkg.label}</p>
                    <p className="text-xs text-amber-300">
                      +{pkg.tokens_amount} tokens
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-emerald-400">
                    {formatBrl(Number(pkg.price_brl))}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Presentes */}
      {giftTargetPost && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Enviar Presente • {giftTargetPost.title}
              </h3>
              <button
                type="button"
                onClick={() => setGiftTargetPost(null)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(gifts.length > 0
                ? gifts
                : [
                    { id: 'g1', name: 'Rosa', icon: '🌹', token_cost: 5 },
                    { id: 'g2', name: 'Champagne', icon: '🥂', token_cost: 15 },
                    { id: 'g3', name: 'Coroa', icon: '👑', token_cost: 30 },
                    { id: 'g4', name: 'Diamante', icon: '💎', token_cost: 50 }
                  ]
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSendGiftToPost(g)}
                  className="rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 p-3 text-center space-y-1 transition"
                >
                  <div className="text-2xl">{g.icon}</div>
                  <div className="text-xs font-bold text-white">{g.name}</div>
                  <div className="text-[11px] text-amber-300">
                    {g.token_cost} tokens
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Pagamento Pix */}
      {pixCheckout.open && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-emerald-400 flex items-center gap-2">
                <QrCode className="w-4 h-4" />
                Pagamento via Pix
              </h3>
              <button
                type="button"
                onClick={() => {
                  setPixCheckout((prev) => ({ ...prev, open: false }));
                  loadFeedData();
                }}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-zinc-900/80 border border-zinc-800 p-3.5">
              <p className="text-sm font-bold text-white">{pixCheckout.title}</p>
              <p className="text-lg font-extrabold text-emerald-400 mt-0.5">
                {formatBrl(pixCheckout.value)}
              </p>
              {pixCheckout.type === 'album' && (
                <p className="text-xs text-zinc-400 mt-1">
                  Após a confirmação do Pix, o acesso ao álbum fica liberado por{' '}
                  <strong className="text-white">10 dias</strong>.
                </p>
              )}
            </div>

            {pixCheckout.loading && (
              <p className="text-xs text-zinc-400 text-center py-6">
                Gerando QR Code Pix...
              </p>
            )}

            {pixCheckout.error && (
              <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-xl p-3">
                {pixCheckout.error}
              </p>
            )}

            {!pixCheckout.loading && !pixCheckout.error && (
              <div className="space-y-3">
                {pixCheckout.encodedImage && (
                  <div className="flex justify-center">
                    <img
                      src={`data:image/png;base64,${pixCheckout.encodedImage}`}
                      alt="QR Code Pix"
                      className="w-44 h-44 rounded-xl bg-white p-2"
                    />
                  </div>
                )}

                {pixCheckout.payload && (
                  <div className="space-y-1.5">
                    <label className="block text-xs text-zinc-400">
                      Pix Copia e Cola
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={pixCheckout.payload}
                        className="flex-1 rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-xs text-zinc-200 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            typeof navigator !== 'undefined' &&
                            pixCheckout.payload
                          ) {
                            navigator.clipboard?.writeText(pixCheckout.payload);
                            setPixCheckout((prev) => ({
                              ...prev,
                              copied: true
                            }));
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-bold text-white"
                      >
                        {pixCheckout.copied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    loadFeedData();
                    setPixCheckout((prev) => ({ ...prev, open: false }));
                  }}
                  className="w-full rounded-xl bg-zinc-800 hover:bg-zinc-700 py-2.5 text-xs font-bold text-white"
                >
                  Já paguei — Atualizar Acesso
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}