'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { createClient } from '@/utils/supabase/client';

interface Post {
  id: string;
  title: string;
  description?: string;
  media_url: string;
  media_urls?: string[];
  creator_name?: string;
  is_album?: boolean;
  album_price?: number;
  token_price?: number;
  is_vip: boolean;
  is_secret: boolean;
  force_blur?: boolean;
  is_published?: boolean;
}

interface StoryItem {
  id: string;
  label: string;
  image: string;
}

interface CommentItem {
  id: string;
  post_id: string;
  author_name: string;
  content: string;
  created_at?: string;
}

interface GiftItem {
  id: string;
  name: string;
  icon: string;
  token_cost: number;
  active: boolean;
}

interface LiveSettings {
  is_live: boolean;
  title: string;
  stream_url: string;
  vip_only: boolean;
}

interface SiteSettings {
  brand_name: string;
  creator_handle: string;
  bio_text: string;
  avatar_url: string;
  vip_price_brl: number;
  vip_duration_days: number;
  vip_badge_text: string;
  vip_description: string;
  show_demo_posts: boolean;
  show_stories: boolean;
  stories_json: StoryItem[];
}

interface TokenSettings {
  unit_price_brl: number;
  min_tokens_purchase: number;
  welcome_tokens: number;
  bonus_percent: number;
  popup_title: string;
  popup_subtitle: string;
  allow_custom_amount: boolean;
}

interface TokenPackage {
  id: string;
  label: string;
  tokens_amount: number;
  price_brl: number;
  badge?: string;
  is_popular: boolean;
  active: boolean;
  sort_order: number;
}

interface CreatorFeedProps {
  user?: any;
}

const DEFAULT_NOTIFY_EMAIL = 'diegopixcaixa01@gmail.com';

const DEFAULT_STORIES: StoryItem[] = [
  { id: 's1', label: 'Destaques', image: 'https://picsum.photos/120/120?random=50' },
  { id: 's2', label: 'Ensaios', image: 'https://picsum.photos/120/120?random=51' },
  { id: 's3', label: 'Bastidores', image: 'https://picsum.photos/120/120?random=52' },
  { id: 's4', label: 'Ao Vivo', image: 'https://picsum.photos/120/120?random=53' },
  { id: 's5', label: 'Pedidos', image: 'https://picsum.photos/120/120?random=54' }
];

const DEFAULT_SITE_SETTINGS: SiteSettings = {
  brand_name: 'DIDIFOTOS VIP',
  creator_handle: 'Didifotos Official',
  bio_text: 'Conteúdos exclusivos, álbuns completos, fotos secretas e transmissões.',
  avatar_url:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
  vip_price_brl: 49.9,
  vip_duration_days: 30,
  vip_badge_text: 'Acesso VIP Liberado',
  vip_description:
    'Assine o plano completo via Pix ou Cartão para liberar conteúdos VIP exclusivos.',
  show_demo_posts: false,
  show_stories: true,
  stories_json: DEFAULT_STORIES
};

const DEFAULT_TOKEN_SETTINGS: TokenSettings = {
  unit_price_brl: 1.5,
  min_tokens_purchase: 10,
  welcome_tokens: 10,
  bonus_percent: 0,
  popup_title: 'Recarregar Tokens',
  popup_subtitle:
    'Use tokens para abrir fotos secretas, enviar mimos ou pedir conteúdos personalizados.',
  allow_custom_amount: true
};

const DEFAULT_GIFTS: GiftItem[] = [
  { id: 'g-1', name: 'Rosa VIP', icon: '🌹', token_cost: 10, active: true },
  { id: 'g-2', name: 'Champagne', icon: '🥂', token_cost: 25, active: true },
  { id: 'g-3', name: 'Coroa Diamante', icon: '👑', token_cost: 50, active: true }
];

const FALLBACK_PACKAGES: TokenPackage[] = [
  {
    id: 'fallback-1',
    label: 'Inicial',
    tokens_amount: 20,
    price_brl: 19.9,
    badge: '',
    is_popular: false,
    active: true,
    sort_order: 1
  },
  {
    id: 'fallback-2',
    label: 'Popular',
    tokens_amount: 50,
    price_brl: 39.9,
    badge: 'Mais escolhido',
    is_popular: true,
    active: true,
    sort_order: 2
  },
  {
    id: 'fallback-3',
    label: 'VIP Pack',
    tokens_amount: 120,
    price_brl: 79.9,
    badge: '',
    is_popular: false,
    active: true,
    sort_order: 3
  }
];

const DEMO_POSTS: Post[] = [
  {
    id: 'demo-1',
    title: 'Ensaio Exclusivo Urbano',
    media_url:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
    is_vip: false,
    is_secret: false,
    token_price: 10
  },
  {
    id: 'demo-2',
    title: 'Bastidores de Hoje',
    media_url:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80',
    is_vip: false,
    is_secret: false,
    token_price: 10
  },
  {
    id: 'demo-3',
    title: 'Foto Secreta (Desbloqueie com Tokens)',
    media_url:
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=800&q=80',
    is_vip: false,
    is_secret: true,
    token_price: 10
  },
  {
    id: 'demo-4',
    title: 'Conteúdo VIP Exclusivo',
    media_url:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80',
    is_vip: true,
    is_secret: false,
    token_price: 10
  }
];

function getVisitorKey() {
  if (typeof window === 'undefined') return 'server_visitor';
  let key = localStorage.getItem('didifotos_visitor_key');
  if (!key) {
    key = `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('didifotos_visitor_key', key);
  }
  return key;
}

function getPostMediaList(post: Post): string[] {
  if (Array.isArray(post.media_urls) && post.media_urls.length > 0) {
    return post.media_urls.filter(Boolean);
  }
  const raw = String(post.media_url || '').trim();
  if (!raw) return [];
  if (raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch {
      // Segue como string normal
    }
  }
  if (raw.includes(',')) {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.startsWith('http') || s.startsWith('/'));
    if (parts.length > 1) return parts;
  }
  return [raw];
}

export default function CreatorFeed({ user: initialUser }: CreatorFeedProps) {
  const supabase = createClient() as any;

  const [currentUser, setCurrentUser] = useState<any>(initialUser || null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<'free' | 'vip'>('free');
  const [isBlocked, setIsBlocked] = useState<boolean>(false);
  const [tokensBalance, setTokensBalance] = useState<number>(DEFAULT_TOKEN_SETTINGS.welcome_tokens);
  const [unlockedPosts, setUnlockedPosts] = useState<string[]>([]);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [tokenSettings, setTokenSettings] = useState<TokenSettings>(DEFAULT_TOKEN_SETTINGS);
  const [tokenPackages, setTokenPackages] = useState<TokenPackage[]>(FALLBACK_PACKAGES);
  const [customTokensQty, setCustomTokensQty] = useState<number>(
    DEFAULT_TOKEN_SETTINGS.min_tokens_purchase
  );

  // Live & Regra dos 5 minutos (300 segundos)
  const [liveSettings, setLiveSettings] = useState<LiveSettings>({
    is_live: false,
    title: 'Live Exclusiva com Membros',
    stream_url: '',
    vip_only: false
  });
  const [isWatchingLive, setIsWatchingLive] = useState<boolean>(false);
  const [liveSecondsWatched, setLiveSecondsWatched] = useState<number>(0);
  const [showLiveRegisterWall, setShowLiveRegisterWall] = useState<boolean>(false);

  const [gifts, setGifts] = useState<GiftItem[]>(DEFAULT_GIFTS);
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [sendingGiftId, setSendingGiftId] = useState<string | null>(null);

  // Curtidas e Comentários Inline (abaixo de cada foto, sem popup)
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [likedPostIds, setLikedPostIds] = useState<string[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommentItem[]>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentAuthor, setCommentAuthor] = useState<string>(
    initialUser?.email?.split('@')[0] || 'Membro'
  );
  const [submittingCommentPostId, setSubmittingCommentPostId] = useState<string | null>(null);

  // Lightbox Tela Cheia + Arraste lateral para Álbuns
  const [lightboxMedia, setLightboxMedia] = useState<string[] | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number>(0);
  const dragStartX = useRef<number | null>(null);

  // Modal de Cadastro Obrigatório (compra de Tokens)
  const [authRequiredMessage, setAuthRequiredMessage] = useState<string | null>(null);

  const [isTokensModalOpen, setIsTokensModalOpen] = useState(false);
  const [pixModalData, setPixModalData] = useState<{
    title: string;
    price: string;
    encodedImage?: string;
    payload?: string;
    invoiceUrl?: string;
  } | null>(null);
  const [generatingPix, setGeneratingPix] = useState(false);

  // 1. Carregamento inicial completo do feed, configurações, likes, comentários e perfil
  useEffect(() => {
    let active = true;

    const initFeed = async () => {
      let resolvedUser = initialUser || null;
      if (!resolvedUser) {
        try {
          const { data } = await supabase.auth.getUser();
          resolvedUser = data?.user || null;
        } catch {
          // Visitante anônimo
        }
      }
      if (!active) return;
      setCurrentUser(resolvedUser);
      if (resolvedUser?.email) {
        setCommentAuthor(resolvedUser.email.split('@')[0]);
      }

      const allowDemos = await fetchSiteAndTokenConfig(resolvedUser);
      await Promise.all([
        fetchPosts(allowDemos),
        fetchLiveAndGifts(),
        fetchLikesAndComments(),
        resolvedUser ? fetchUserProfile(resolvedUser.id) : Promise.resolve()
      ]);
    };

    initFeed();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event: string, session: any) => {
      const nextUser = session?.user || null;
      setCurrentUser(nextUser);
      if (nextUser) {
        setShowLiveRegisterWall(false);
        setAuthRequiredMessage(null);
        if (nextUser.email) setCommentAuthor(nextUser.email.split('@')[0]);
        fetchUserProfile(nextUser.id);
      }
    });

    return () => {
      active = false;
      authListener?.subscription?.unsubscribe();
    };
  }, [initialUser]);

  // 2. Heartbeat de presença e tempo na página (Mapa ao vivo no painel Admin)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let sessionId = sessionStorage.getItem('didifotos_live_session_id');
    if (!sessionId) {
      sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      sessionStorage.setItem('didifotos_live_session_id', sessionId);
    }

    let startedAt = sessionStorage.getItem('didifotos_live_started_at');
    if (!startedAt) {
      startedAt = new Date().toISOString();
      sessionStorage.setItem('didifotos_live_started_at', startedAt);
    }

    const sendPresence = () => {
      fetch('/api/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          startedAt,
          userId: currentUser?.id || null,
          visitorLabel: currentUser?.email || 'Visitante',
          role,
          pagePath: window.location.pathname
        })
      }).catch(() => {});
    };

    sendPresence();
    const timer = window.setInterval(sendPresence, 15000);
    return () => window.clearInterval(timer);
  }, [currentUser, role]);

  // 3. Cronômetro de 5 minutos (300s) na Live para visitantes sem cadastro
  useEffect(() => {
    if (!liveSettings.is_live || !isWatchingLive || currentUser) return;

    const timer = window.setInterval(() => {
      setLiveSecondsWatched((prev) => {
        const next = prev + 1;
        if (next >= 300) {
          setShowLiveRegisterWall(true);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [liveSettings.is_live, isWatchingLive, currentUser]);

  // 4. Atalhos de teclado no Lightbox (Esc, Seta Esquerda, Seta Direita)
  useEffect(() => {
    if (!lightboxMedia) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxMedia(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev + 1) % lightboxMedia.length);
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) => (prev - 1 + lightboxMedia.length) % lightboxMedia.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxMedia]);

  const fetchSiteAndTokenConfig = async (resolvedUser: any): Promise<boolean> => {
    let allowDemos = DEFAULT_SITE_SETTINGS.show_demo_posts;
    try {
      const { data: siteData } = await supabase
        .from('site_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (siteData) {
        allowDemos = Boolean(siteData.show_demo_posts ?? false);
        const parsedStories =
          Array.isArray(siteData.stories_json) && siteData.stories_json.length > 0
            ? siteData.stories_json
            : DEFAULT_STORIES;

        setSiteSettings({
          brand_name: siteData.brand_name || DEFAULT_SITE_SETTINGS.brand_name,
          creator_handle: siteData.creator_handle || DEFAULT_SITE_SETTINGS.creator_handle,
          bio_text: siteData.bio_text || DEFAULT_SITE_SETTINGS.bio_text,
          avatar_url: siteData.avatar_url || DEFAULT_SITE_SETTINGS.avatar_url,
          vip_price_brl: Number(siteData.vip_price_brl ?? DEFAULT_SITE_SETTINGS.vip_price_brl),
          vip_duration_days: Math.max(
            1,
            Number(siteData.vip_duration_days ?? DEFAULT_SITE_SETTINGS.vip_duration_days)
          ),
          vip_badge_text: siteData.vip_badge_text || DEFAULT_SITE_SETTINGS.vip_badge_text,
          vip_description: siteData.vip_description || DEFAULT_SITE_SETTINGS.vip_description,
          show_demo_posts: allowDemos,
          show_stories: Boolean(siteData.show_stories ?? true),
          stories_json: parsedStories
        });
      }
    } catch {
      // Usa padrão
    }

    try {
      const { data: tokData } = await supabase
        .from('token_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (tokData) {
        const minTokens = Math.max(1, Number(tokData.min_tokens_purchase ?? 10));
        const welcome = Math.max(0, Number(tokData.welcome_tokens ?? 10));
        setTokenSettings({
          unit_price_brl: Number(tokData.unit_price_brl ?? 1.5),
          min_tokens_purchase: minTokens,
          welcome_tokens: welcome,
          bonus_percent: Math.max(0, Number(tokData.bonus_percent ?? 0)),
          popup_title: tokData.popup_title || DEFAULT_TOKEN_SETTINGS.popup_title,
          popup_subtitle: tokData.popup_subtitle || DEFAULT_TOKEN_SETTINGS.popup_subtitle,
          allow_custom_amount: Boolean(tokData.allow_custom_amount ?? true)
        });
        setCustomTokensQty(minTokens);
        if (!resolvedUser) {
          setTokensBalance(welcome);
        }
      }
    } catch {
      // Usa padrão
    }

    try {
      const { data: pkgData } = await supabase
        .from('token_packages')
        .select('*')
        .eq('active', true)
        .order('sort_order', { ascending: true })
        .order('tokens_amount', { ascending: true });

      if (Array.isArray(pkgData) && pkgData.length > 0) {
        setTokenPackages(pkgData);
      }
    } catch {
      // Mantém fallback
    }

    return allowDemos;
  };

  const fetchLiveAndGifts = async () => {
    try {
      const { data: liveData } = await supabase
        .from('live_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (liveData) {
        setLiveSettings({
          is_live: Boolean(liveData.is_live),
          title: liveData.title || 'Live Exclusiva com Membros',
          stream_url: liveData.stream_url || '',
          vip_only: Boolean(liveData.vip_only)
        });
      }
    } catch {
      // Ignora
    }

    try {
      const { data: giftData } = await supabase
        .from('gifts')
        .select('*')
        .eq('active', true)
        .order('token_cost', { ascending: true });

      if (Array.isArray(giftData) && giftData.length > 0) {
        setGifts(giftData);
      }
    } catch {
      // Mantém DEFAULT_GIFTS
    }
  };

  const fetchUserProfile = async (userId: string) => {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('role, tokens_balance, is_blocked')
        .eq('id', userId)
        .maybeSingle();

      if (data) {
        if (data.role === 'vip') setRole('vip');
        else setRole('free');
        if (typeof data.tokens_balance === 'number') {
          setTokensBalance(data.tokens_balance);
        }
        setIsBlocked(Boolean(data.is_blocked));
      }
    } catch {
      // Mantém padrão
    }
  };

  const fetchPosts = async (allowDemos: boolean) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        const visiblePosts = (data as Post[]).filter((p) => p.is_published !== false);
        setPosts(visiblePosts);
      } else if (allowDemos) {
        setPosts(DEMO_POSTS);
      } else {
        setPosts([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchLikesAndComments = async () => {
    const visitorKey = getVisitorKey();
    try {
      const { data: likesData } = await supabase.from('post_likes').select('post_id, visitor_key');
      if (Array.isArray(likesData)) {
        const counts: Record<string, number> = {};
        const mine: string[] = [];
        for (const row of likesData) {
          counts[row.post_id] = (counts[row.post_id] || 0) + 1;
          if (row.visitor_key === visitorKey) {
            mine.push(row.post_id);
          }
        }
        setLikeCounts(counts);
        setLikedPostIds(mine);
      }
    } catch {
      // Ignora caso tabela ainda não exista
    }

    try {
      const { data: commentsData } = await supabase
        .from('post_comments')
        .select('*')
        .order('created_at', { ascending: true });

      if (Array.isArray(commentsData)) {
        const grouped: Record<string, CommentItem[]> = {};
        for (const c of commentsData as CommentItem[]) {
          if (!grouped[c.post_id]) grouped[c.post_id] = [];
          grouped[c.post_id].push(c);
        }
        setCommentsByPost(grouped);
      }
    } catch {
      // Ignora caso tabela ainda não exista
    }
  };

  // Lightbox Tela Cheia + Arraste lateral para Álbuns
  const openLightbox = (urls: string[], startIndex = 0) => {
    if (!urls.length) return;
    setLightboxMedia(urls);
    setLightboxIndex(startIndex);
  };

  const handleDragStart = (clientX: number) => {
    dragStartX.current = clientX;
  };

  const handleDragEnd = (clientX: number) => {
    if (dragStartX.current === null || !lightboxMedia || lightboxMedia.length <= 1) {
      dragStartX.current = null;
      return;
    }
    const deltaX = clientX - dragStartX.current;
    if (deltaX <= -45) {
      setLightboxIndex((prev) => (prev + 1) % lightboxMedia.length);
    } else if (deltaX >= 45) {
      setLightboxIndex((prev) => (prev - 1 + lightboxMedia.length) % lightboxMedia.length);
    }
    dragStartX.current = null;
  };

  const handleToggleLike = async (postId: string) => {
    if (isBlocked) {
      alert('Sua conta está bloqueada no momento.');
      return;
    }
    const visitorKey = getVisitorKey();
    const alreadyLiked = likedPostIds.includes(postId);

    setLikedPostIds((prev) =>
      alreadyLiked ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
    setLikeCounts((prev) => ({
      ...prev,
      [postId]: Math.max(0, (prev[postId] || 0) + (alreadyLiked ? -1 : 1))
    }));

    try {
      if (alreadyLiked) {
        await supabase
          .from('post_likes')
          .delete()
          .eq('post_id', postId)
          .eq('visitor_key', visitorKey);
      } else {
        await supabase.from('post_likes').insert([
          {
            post_id: postId,
            visitor_key: visitorKey,
            user_id: currentUser?.id || null
          }
        ]);
      }
    } catch {
      // Mantém estado otimista local
    }
  };

  // Comentário direto abaixo da foto (sem abrir popup)
  const handleAddCommentInline = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (isBlocked) {
      alert('Sua conta está bloqueada para enviar comentários.');
      return;
    }
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;

    setSubmittingCommentPostId(postId);
    try {
      const payload = {
        post_id: postId,
        author_name:
          (currentUser?.email ? currentUser.email.split('@')[0] : commentAuthor.trim()) ||
          'Visitante',
        user_id: currentUser?.id || null,
        content: text
      };

      const { data, error } = await supabase
        .from('post_comments')
        .insert([payload])
        .select()
        .single();

      const savedItem: CommentItem = data || {
        id: `local_${Date.now()}`,
        ...payload
      };

      if (!error || !data) {
        setCommentsByPost((prev) => ({
          ...prev,
          [postId]: [...(prev[postId] || []), savedItem]
        }));
      }
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    } finally {
      setSubmittingCommentPostId(null);
    }
  };

  // Exige cadastro antes de abrir compra de tokens
  const handleOpenTokensPurchase = () => {
    if (!currentUser) {
      setAuthRequiredMessage(
        'Para comprar tokens e enviar mimos nas lives, faça seu cadastro gratuito ou entre na sua conta de membro.'
      );
      return;
    }
    setIsTokensModalOpen(true);
  };

  const handleSendGift = async (gift: GiftItem) => {
    if (isBlocked) {
      alert('Sua conta está bloqueada no momento.');
      return;
    }
    const cost = Math.max(1, Number(gift.token_cost || 10));
    if (tokensBalance < cost) {
      alert(`Você tem ${tokensBalance} tokens e precisa de ${cost} para enviar ${gift.name}.`);
      setIsGiftModalOpen(false);
      handleOpenTokensPurchase();
      return;
    }

    setSendingGiftId(gift.id);
    try {
      const nextBalance = tokensBalance - cost;
      setTokensBalance(nextBalance);

      if (currentUser) {
        await supabase
          .from('profiles')
          .update({ tokens_balance: nextBalance })
          .eq('id', currentUser.id);
      }

      await supabase.from('gift_orders').insert([
        {
          gift_id: gift.id,
          gift_name: gift.name,
          gift_icon: gift.icon || '🎁',
          tokens_spent: cost,
          sender_name: commentAuthor.trim() || 'Membro',
          sender_email: currentUser?.email || DEFAULT_NOTIFY_EMAIL
        }
      ]);

      fetch('/api/notifications/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: 'gift_sent',
          subject: `Novo Mimo Recebido: ${gift.icon} ${gift.name}`,
          details: `${commentAuthor.trim() || 'Membro'} (${currentUser?.email || 'visitante'}) enviou ${gift.name} por ${cost} tokens.`
        })
      }).catch(() => {});

      alert(`${gift.icon} Presente "${gift.name}" enviado com sucesso!`);
      setIsGiftModalOpen(false);
    } finally {
      setSendingGiftId(null);
    }
  };

  const handleCreateAsaasPayment = async (
    title: string,
    value: number,
    type: 'vip' | 'tokens',
    tokensAmount = 0
  ) => {
    if (type === 'tokens' && !currentUser) {
      setAuthRequiredMessage(
        'Cadastre-se gratuitamente antes de gerar o Pix para recarregar seus tokens.'
      );
      return;
    }
    if (isBlocked) {
      alert('Sua conta está bloqueada no momento.');
      return;
    }
    setGeneratingPix(true);
    try {
      const res = await fetch('/api/create-pix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          value,
          type,
          tokensAmount,
          userId: currentUser?.id || null,
          userEmail: currentUser?.email || DEFAULT_NOTIFY_EMAIL
        })
      });
      const data = await res.json();
      if (data.encodedImage || data.payload || data.invoiceUrl) {
        setPixModalData({
          title,
          price: `R$ ${value.toFixed(2).replace('.', ',')}`,
          encodedImage: data.encodedImage,
          payload: data.payload,
          invoiceUrl: data.invoiceUrl
        });
      } else {
        alert(data.error || 'Não foi possível gerar a cobrança no Asaas agora.');
      }
    } catch (err) {
      console.error(err);
      alert('Erro ao conectar com o servidor de pagamentos.');
    } finally {
      setGeneratingPix(false);
    }
  };

  const unlockSecretPost = async (post: Post) => {
    if (isBlocked) {
      alert('Sua conta está bloqueada no momento.');
      return;
    }
    const cost = Math.max(1, Number(post.token_price || 10));
    if (tokensBalance < cost) {
      alert(`Saldo insuficiente! Você precisa de ${cost} tokens para abrir esta mídia.`);
      handleOpenTokensPurchase();
      return;
    }

    const newBalance = tokensBalance - cost;
    setTokensBalance(newBalance);
    setUnlockedPosts((prev) => [...prev, post.id]);

    if (currentUser) {
      await supabase
        .from('profiles')
        .update({ tokens_balance: newBalance })
        .eq('id', currentUser.id);
    }
  };

  const formatRemainingLiveTimer = (watchedSec: number) => {
    const remaining = Math.max(0, 300 - watchedSec);
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const formattedVipPrice = `R$ ${Number(siteSettings.vip_price_brl || 0)
    .toFixed(2)
    .replace('.', ',')}`;

  const effectiveCustomQty = Math.max(
    tokenSettings.min_tokens_purchase,
    Number(customTokensQty) || tokenSettings.min_tokens_purchase
  );
  const customBonusTokens = Math.floor(
    (effectiveCustomQty * (Number(tokenSettings.bonus_percent) || 0)) / 100
  );
  const customTotalBrl = effectiveCustomQty * (Number(tokenSettings.unit_price_brl) || 0);

  if (currentUser && isBlocked) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center p-4">
        <div className="bg-neutral-900 border border-red-500/40 rounded-3xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 rounded-full bg-red-500/15 text-red-400 border border-red-500/30 flex items-center justify-center text-2xl mx-auto">
            🚫
          </div>
          <h1 className="text-lg font-black text-white">Acesso Temporariamente Bloqueado</h1>
          <p className="text-xs text-neutral-400">
            Sua conta ({currentUser.email}) teve o acesso ao feed restrito pela administração.
          </p>
          <div className="flex justify-center gap-3 pt-1">
            <Link
              href="/account"
              className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 rounded-xl text-xs font-bold"
            >
              Minha Conta
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white pb-20">
      {/* Cabeçalho sem barra Admin: Login Membro + Cadastro de Modelo direto para o painel */}
      <div className="sticky top-0 z-40 bg-neutral-950/90 backdrop-blur-md border-b border-neutral-800 px-4 py-3">
        <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-base font-black tracking-wider bg-gradient-to-r from-pink-500 to-purple-500 bg-clip-text text-transparent">
              {siteSettings.brand_name}
            </span>
            {liveSettings.is_live && (
              <button
                type="button"
                onClick={() => setIsWatchingLive(true)}
                className="px-2.5 py-0.5 bg-red-600/20 border border-red-500 text-red-400 text-[10px] font-black rounded-full animate-pulse"
              >
                ● LIVE
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenTokensPurchase}
              className="bg-neutral-900 border border-yellow-500/30 px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1 hover:bg-neutral-800 transition"
            >
              <span>🪙</span>
              <span className="text-yellow-400">
                {currentUser ? tokensBalance : 'Comprar Tokens'}
              </span>
            </button>

            <button
              onClick={() =>
                handleCreateAsaasPayment(
                  `Assinatura VIP (${siteSettings.vip_duration_days} dias)`,
                  Number(siteSettings.vip_price_brl || 49.9),
                  'vip'
                )
              }
              disabled={generatingPix}
              className="bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-bold px-3.5 py-1.5 rounded-full shadow-lg hover:opacity-90 transition disabled:opacity-50"
            >
              {generatingPix
                ? 'Gerando...'
                : role === 'vip'
                  ? '👑 VIP Ativo'
                  : `Seja VIP • ${formattedVipPrice}`}
            </button>

            {currentUser ? (
              <Link
                href="/account"
                className="bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-semibold px-3 py-1.5 rounded-full border border-neutral-700 transition"
              >
                👤 Minha Conta
              </Link>
            ) : (
              <Link
                href="/signin"
                className="bg-white text-black hover:bg-neutral-200 text-xs font-bold px-3.5 py-1.5 rounded-full transition"
              >
                Entrar / Membros
              </Link>
            )}

            <Link
              href="/admin?role=modelo"
              className="bg-neutral-900 hover:bg-neutral-800 text-pink-300 border border-pink-500/40 text-xs font-bold px-3 py-1.5 rounded-full transition"
            >
              Cadastrar Modelo
            </Link>
          </div>
        </div>
      </div>

      {/* Live no Feed com prévia gratuita de 5 minutos para visitantes */}
      {liveSettings.is_live && (
        <div className="max-w-xl mx-auto px-4 pt-4">
          <div className="bg-gradient-to-r from-red-600/20 via-pink-600/20 to-purple-600/20 border border-red-500/40 rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 bg-red-600 text-white text-[10px] font-black rounded-full animate-pulse">
                  AO VIVO
                </span>
                <div>
                  <p className="text-xs font-black text-white">{liveSettings.title}</p>
                  {liveSettings.vip_only && (
                    <p className="text-[10px] text-pink-300 font-bold">Exclusiva para VIPs</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!currentUser && isWatchingLive && (
                  <span className="text-[10px] font-bold text-yellow-300 bg-yellow-500/10 border border-yellow-500/30 px-2.5 py-1 rounded-full">
                    Grátis: {formatRemainingLiveTimer(liveSecondsWatched)}
                  </span>
                )}

                {liveSettings.vip_only && role !== 'vip' ? (
                  <button
                    type="button"
                    onClick={() =>
                      handleCreateAsaasPayment(
                        `Assinatura VIP (${siteSettings.vip_duration_days} dias)`,
                        Number(siteSettings.vip_price_brl || 49.9),
                        'vip'
                      )
                    }
                    className="px-3 py-1.5 bg-pink-600 rounded-xl text-xs font-black"
                  >
                    Liberar VIP
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsWatchingLive((prev) => !prev)}
                    className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 rounded-xl text-xs font-black"
                  >
                    {isWatchingLive ? 'Fechar Player' : 'Assistir Live'}
                  </button>
                )}
              </div>
            </div>

            {isWatchingLive && !(liveSettings.vip_only && role !== 'vip') && (
              <div className="relative rounded-2xl overflow-hidden bg-black border border-neutral-800 aspect-video flex items-center justify-center">
                {showLiveRegisterWall && !currentUser ? (
                  <div className="p-6 text-center max-w-sm space-y-3">
                    <p className="text-sm font-black text-white">
                      Seus 5 minutos gratuitos na live terminaram!
                    </p>
                    <p className="text-xs text-neutral-300">
                      Cadastre-se gratuitamente agora para continuar assistindo à transmissão ao vivo.
                    </p>
                    <Link
                      href="/signin"
                      className="inline-block px-5 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black text-white"
                    >
                      Cadastrar Grátis Agora
                    </Link>
                  </div>
                ) : liveSettings.stream_url ? (
                  <iframe
                    src={liveSettings.stream_url}
                    title={liveSettings.title}
                    className="w-full h-full border-0"
                    allow="camera; microphone; autoplay; fullscreen; encrypted-media"
                    allowFullScreen
                  />
                ) : (
                  <div className="p-6 text-center space-y-1">
                    <p className="text-xs font-black text-pink-400">Transmissão Ao Vivo Ativa</p>
                    <p className="text-[11px] text-neutral-400">
                      Aguardando sinal de vídeo da sala da modelo...
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {siteSettings.show_stories && (
        <section className="max-w-xl mx-auto px-4 py-5 overflow-x-auto flex gap-4 border-b border-neutral-900">
          {(siteSettings.stories_json || DEFAULT_STORIES).map((item, idx) => (
            <div
              key={item.id || idx}
              className="flex flex-col items-center flex-shrink-0 cursor-pointer group"
            >
              <div className="w-16 h-16 rounded-full p-[2px] bg-gradient-to-tr from-yellow-500 via-pink-500 to-purple-600">
                <div className="w-full h-full rounded-full bg-neutral-950 p-0.5 overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.label}
                    className="w-full h-full object-cover rounded-full group-hover:scale-110 transition duration-300"
                  />
                </div>
              </div>
              <span className="text-[11px] mt-1.5 text-neutral-400 font-semibold">{item.label}</span>
            </div>
          ))}
        </section>
      )}

      {/* Feed Geral de todos os modelos aberto para quem tem o link */}
      <main className="max-w-md mx-auto px-4 mt-6 flex flex-col gap-6">
        {loading ? (
          <div className="text-center py-16 text-neutral-500 text-sm">
            Carregando acervo exclusivo...
          </div>
        ) : posts.length === 0 ? (
          <div className="bg-neutral-900/80 border border-neutral-800 rounded-3xl p-8 text-center">
            <p className="text-sm font-bold text-white mb-1">Nenhuma publicação ativa no feed</p>
            <p className="text-xs text-neutral-400">
              Assim que os modelos publicarem fotos ou álbuns, elas aparecerão aqui.
            </p>
          </div>
        ) : (
          posts.map((post) => {
            const mediaList = getPostMediaList(post);
            const coverUrl = mediaList[0] || post.media_url;
            const postTokenCost = Math.max(1, Number(post.token_price || 10));
            const isUnlocked = unlockedPosts.includes(post.id);
            const isBlockedVip = post.is_vip && role !== 'vip';
            const isBlockedSecret = post.is_secret && !isUnlocked && role !== 'vip';
            const shouldBlur = Boolean(
              isBlockedVip || isBlockedSecret || (post.force_blur && !isUnlocked && role !== 'vip')
            );

            const isLiked = likedPostIds.includes(post.id);
            const postLikesCount = likeCounts[post.id] || 0;
            const postComments = commentsByPost[post.id] || [];
            const isCommentsExpanded = Boolean(expandedComments[post.id]);
            const visibleComments = isCommentsExpanded ? postComments : postComments.slice(-3);

            return (
              <article
                key={post.id}
                className="bg-neutral-900/90 border border-neutral-800 rounded-3xl overflow-hidden shadow-2xl"
              >
                <div className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-r from-pink-500 to-purple-500 p-0.5">
                      <img
                        src={siteSettings.avatar_url || DEFAULT_SITE_SETTINGS.avatar_url}
                        alt="Avatar"
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-white">
                        {post.creator_name || siteSettings.creator_handle}
                      </h3>
                      <p className="text-[10px] text-neutral-400">
                        {post.title || siteSettings.bio_text || 'Exclusivo'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(post.is_album || mediaList.length > 1) && (
                      <span className="bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                        ÁLBUM ({mediaList.length})
                      </span>
                    )}
                    {post.is_vip && (
                      <span className="bg-pink-500/10 text-pink-400 border border-pink-500/30 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                        VIP
                      </span>
                    )}
                    {post.is_secret && (
                      <span className="bg-yellow-500/10 text-yellow-400 border border-yellow-500/30 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                        SECRETA
                      </span>
                    )}
                  </div>
                </div>

                {/* Foto / Álbum clicável para Tela Cheia + Arraste para o lado */}
                <div className="relative aspect-[4/5] bg-neutral-950 overflow-hidden">
                  <button
                    type="button"
                    disabled={shouldBlur}
                    onClick={() => openLightbox(mediaList.length ? mediaList : [coverUrl], 0)}
                    className="block w-full h-full relative group focus:outline-none"
                  >
                    <img
                      src={coverUrl}
                      alt={post.title}
                      className={`w-full h-full object-cover transition duration-500 ${
                        shouldBlur
                          ? 'blur-2xl scale-110 brightness-50'
                          : 'group-hover:scale-[1.02] cursor-zoom-in'
                      }`}
                    />
                    {!shouldBlur && (
                      <span className="absolute bottom-3 right-3 bg-black/70 border border-white/10 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                        {mediaList.length > 1
                          ? `⛶ Ver álbum (${mediaList.length}) • Arraste`
                          : '⛶ Tela inteira'}
                      </span>
                    )}
                  </button>

                  {isBlockedVip && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-black/75 backdrop-blur-md">
                      <div className="w-14 h-14 rounded-full bg-pink-500/20 text-pink-500 flex items-center justify-center text-2xl mb-3 border border-pink-500/40">
                        🔒
                      </div>
                      <h4 className="text-base font-black mb-1">Conteúdo VIP Exclusivo</h4>
                      <p className="text-xs text-neutral-300 mb-5">
                        {siteSettings.vip_description} ({formattedVipPrice} /{' '}
                        {siteSettings.vip_duration_days} dias)
                      </p>
                      <button
                        onClick={() =>
                          handleCreateAsaasPayment(
                            `Assinatura VIP (${siteSettings.vip_duration_days} dias)`,
                            Number(siteSettings.vip_price_brl || 49.9),
                            'vip'
                          )
                        }
                        className="w-full py-3 bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold text-xs rounded-xl shadow-lg hover:opacity-90 transition"
                      >
                        Desbloquear Agora ({formattedVipPrice})
                      </button>
                    </div>
                  )}

                  {isBlockedSecret && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-black/75 backdrop-blur-md">
                      <div className="w-14 h-14 rounded-full bg-yellow-500/20 text-yellow-400 flex items-center justify-center text-2xl mb-3 border border-yellow-500/40">
                        🪙
                      </div>
                      <h4 className="text-base font-black mb-1">Foto Secreta</h4>
                      <p className="text-xs text-neutral-300 mb-5">
                        Use {postTokenCost} Tokens do seu saldo para desbloquear esta publicação.
                      </p>
                      <button
                        onClick={() => unlockSecretPost(post)}
                        className="w-full py-3 bg-gradient-to-r from-yellow-500 to-amber-600 text-neutral-950 font-black text-xs rounded-xl shadow-lg hover:opacity-90 transition"
                      >
                        Abrir por {postTokenCost} Tokens
                      </button>
                    </div>
                  )}
                </div>

                {/* Ações + Comentários Inline Logo Abaixo da Foto (sem popup) */}
                <div className="p-3.5 border-t border-neutral-800 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(post.id)}
                        className={`flex items-center gap-1 transition font-semibold ${
                          isLiked ? 'text-pink-500' : 'text-neutral-300 hover:text-pink-500'
                        }`}
                      >
                        <span>{isLiked ? '❤️' : '🤍'}</span>
                        <span>Curtir</span>
                        {postLikesCount > 0 && <span>({postLikesCount})</span>}
                      </button>

                      <span className="flex items-center gap-1 text-neutral-400 font-semibold">
                        <span>💬</span>
                        <span>{postComments.length}</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsGiftModalOpen(true)}
                      className="flex items-center gap-1 text-yellow-400 bg-yellow-500/10 px-3 py-1.5 rounded-xl border border-yellow-500/20 hover:bg-yellow-500/20 transition font-bold"
                    >
                      <span>🎁</span>
                      <span>Enviar Mimo</span>
                    </button>
                  </div>

                  {post.description && (
                    <p className="text-xs text-neutral-300 leading-relaxed">{post.description}</p>
                  )}

                  {/* Lista de Comentários Direta Abaixo da Foto */}
                  <div className="pt-2 border-t border-neutral-800/80 space-y-2">
                    {postComments.length > 3 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedComments((prev) => ({
                            ...prev,
                            [post.id]: !isCommentsExpanded
                          }))
                        }
                        className="text-[11px] font-bold text-neutral-400 hover:text-white"
                      >
                        {isCommentsExpanded
                          ? 'Ocultar comentários anteriores'
                          : `Ver todos os ${postComments.length} comentários`}
                      </button>
                    )}

                    {visibleComments.length === 0 ? (
                      <p className="text-[11px] text-neutral-500">
                        Seja o primeiro a comentar abaixo desta foto.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {visibleComments.map((c) => (
                          <div
                            key={c.id}
                            className="bg-neutral-950/90 border border-neutral-800/80 rounded-xl px-3 py-1.5"
                          >
                            <span className="text-[11px] font-black text-pink-400 mr-1.5">
                              {c.author_name}:
                            </span>
                            <span className="text-xs text-neutral-200">{c.content}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleAddCommentInline(post.id, e)}
                      className="flex items-center gap-2 pt-1"
                    >
                      <input
                        type="text"
                        placeholder="Comente abaixo desta foto..."
                        value={commentInputs[post.id] || ''}
                        onChange={(e) =>
                          setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        className="flex-1 bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-pink-500"
                      />
                      <button
                        type="submit"
                        disabled={
                          submittingCommentPostId === post.id ||
                          !(commentInputs[post.id] || '').trim()
                        }
                        className="px-3.5 py-2 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black disabled:opacity-50"
                      >
                        {submittingCommentPostId === post.id ? '...' : 'Enviar'}
                      </button>
                    </form>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </main>

      {/* Lightbox Tela Cheia com Arraste Lateral (Touch e Mouse) para Álbuns */}
      {lightboxMedia && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center select-none"
          onTouchStart={(e) => handleDragStart(e.touches[0].clientX)}
          onTouchEnd={(e) => handleDragEnd(e.changedTouches[0].clientX)}
          onMouseDown={(e) => handleDragStart(e.clientX)}
          onMouseUp={(e) => handleDragEnd(e.clientX)}
        >
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10">
            <span className="text-xs font-bold bg-neutral-900/90 border border-neutral-700 px-3 py-1.5 rounded-full text-white">
              {lightboxIndex + 1} / {lightboxMedia.length}
              {lightboxMedia.length > 1 ? ' • Arraste para o lado' : ''}
            </span>
            <button
              type="button"
              onClick={() => setLightboxMedia(null)}
              className="px-4 py-1.5 rounded-full bg-neutral-900 border border-neutral-700 text-xs font-black text-white hover:bg-neutral-800"
            >
              ✕ Fechar
            </button>
          </div>

          {lightboxMedia.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex(
                    (prev) => (prev - 1 + lightboxMedia.length) % lightboxMedia.length
                  )
                }
                className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-neutral-900/90 border border-neutral-700 items-center justify-center text-white font-black hover:bg-neutral-800"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => setLightboxIndex((prev) => (prev + 1) % lightboxMedia.length)}
                className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-neutral-900/90 border border-neutral-700 items-center justify-center text-white font-black hover:bg-neutral-800"
              >
                ›
              </button>
            </>
          )}

          <img
            src={lightboxMedia[lightboxIndex]}
            alt={`Foto ${lightboxIndex + 1}`}
            draggable={false}
            className="max-h-[88vh] max-w-[94vw] object-contain"
          />
        </div>
      )}

      {/* Modal de Cadastro Obrigatório para comprar Tokens */}
      {authRequiredMessage && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl text-center space-y-4">
            <h3 className="text-base font-black text-white">Cadastro Gratuito Necessário</h3>
            <p className="text-xs text-neutral-300 leading-relaxed">{authRequiredMessage}</p>
            <div className="flex flex-col gap-2">
              <Link
                href="/signin"
                className="w-full py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black text-white"
              >
                Cadastrar Grátis / Entrar
              </Link>
              <button
                type="button"
                onClick={() => setAuthRequiredMessage(null)}
                className="w-full py-2 bg-neutral-800 rounded-xl text-xs font-bold text-neutral-300"
              >
                Voltar para o Feed
              </button>
            </div>
          </div>
        </div>
      )}

      {isGiftModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-black text-yellow-400">🎁 Enviar Presente / Mimo</h3>
              <button
                onClick={() => setIsGiftModalOpen(false)}
                className="text-neutral-400 hover:text-white text-sm font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-neutral-400">
              Seu saldo: <strong className="text-yellow-400">{tokensBalance} tokens</strong>
            </p>

            <div className="space-y-2">
              {gifts.map((gift) => (
                <button
                  key={gift.id}
                  type="button"
                  disabled={sendingGiftId === gift.id}
                  onClick={() => handleSendGift(gift)}
                  className="w-full py-3 px-4 bg-neutral-950 hover:bg-neutral-800 border border-yellow-500/25 rounded-xl text-xs font-bold flex items-center justify-between transition disabled:opacity-50"
                >
                  <span>
                    {gift.icon} {gift.name}
                  </span>
                  <span className="text-yellow-400">
                    {sendingGiftId === gift.id ? 'Enviando...' : `${gift.token_cost} tokens →`}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsGiftModalOpen(false);
                handleOpenTokensPurchase();
              }}
              className="w-full py-2 bg-neutral-800 hover:bg-neutral-700 rounded-xl text-xs font-bold text-neutral-200"
            >
              + Recarregar Tokens via Pix
            </button>
          </div>
        </div>
      )}

      {isTokensModalOpen && currentUser && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-base font-black text-yellow-400">
                🪙 {tokenSettings.popup_title}
              </h3>
              <button
                onClick={() => setIsTokensModalOpen(false)}
                className="text-neutral-400 hover:text-white text-sm font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-neutral-400 mb-4">{tokenSettings.popup_subtitle}</p>

            <div className="flex flex-col gap-2.5 mb-4">
              {tokenPackages.map((pack) => {
                const bonus = Math.floor(
                  (Number(pack.tokens_amount) * (Number(tokenSettings.bonus_percent) || 0)) / 100
                );
                const totalTokens = Number(pack.tokens_amount) + bonus;
                return (
                  <button
                    key={pack.id}
                    onClick={() => {
                      setIsTokensModalOpen(false);
                      handleCreateAsaasPayment(
                        `Pacote ${pack.label} (${totalTokens} Tokens)`,
                        Number(pack.price_brl),
                        'tokens',
                        totalTokens
                      );
                    }}
                    className={`w-full py-3 px-4 bg-neutral-950 hover:bg-neutral-800 border rounded-xl text-xs font-bold text-left flex justify-between items-center transition ${
                      pack.is_popular ? 'border-pink-500/50' : 'border-yellow-500/30'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span>
                          {pack.tokens_amount} Tokens — R${' '}
                          {Number(pack.price_brl).toFixed(2).replace('.', ',')}
                        </span>
                        {pack.badge && (
                          <span className="text-[10px] bg-pink-600/25 text-pink-300 px-1.5 py-0.5 rounded-full">
                            {pack.badge}
                          </span>
                        )}
                      </div>
                      {bonus > 0 && (
                        <p className="text-[10px] text-cyan-400 mt-0.5">
                          +{bonus} tokens bônus ({totalTokens} no total)
                        </p>
                      )}
                    </div>
                    <span className="text-yellow-400">Comprar →</span>
                  </button>
                );
              })}
            </div>

            {tokenSettings.allow_custom_amount && (
              <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-neutral-400">
                  <span>Quantidade avulsa</span>
                  <span>Mín.: {tokenSettings.min_tokens_purchase} tokens</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={tokenSettings.min_tokens_purchase}
                    value={customTokensQty}
                    onChange={(e) => setCustomTokensQty(Number(e.target.value))}
                    className="w-24 bg-neutral-900 border border-neutral-700 rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const totalTokens = effectiveCustomQty + customBonusTokens;
                      setIsTokensModalOpen(false);
                      handleCreateAsaasPayment(
                        `${totalTokens} Tokens Avulsos`,
                        Number(customTotalBrl.toFixed(2)),
                        'tokens',
                        totalTokens
                      );
                    }}
                    className="flex-1 py-2 px-3 bg-gradient-to-r from-yellow-500 to-amber-600 text-neutral-950 font-black text-xs rounded-xl hover:opacity-90 transition"
                  >
                    Gerar Pix R$ {customTotalBrl.toFixed(2).replace('.', ',')}
                  </button>
                </div>
                {customBonusTokens > 0 && (
                  <p className="text-[10px] text-cyan-400 font-semibold">
                    Você recebe {effectiveCustomQty + customBonusTokens} tokens (inclui +
                    {customBonusTokens} bônus)
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {pixModalData && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl">
            <h3 className="text-base font-black mb-1">{pixModalData.title}</h3>
            <p className="text-lg font-black text-green-400 mb-4">{pixModalData.price}</p>

            {pixModalData.encodedImage && (
              <div className="bg-white p-3 rounded-2xl inline-block mb-4">
                <img
                  src={`data:image/png;base64,${pixModalData.encodedImage}`}
                  alt="QR Code Pix"
                  className="w-44 h-44"
                />
              </div>
            )}

            {pixModalData.payload && (
              <div className="mb-4">
                <p className="text-[11px] text-neutral-400 mb-1">Pix Copia e Cola:</p>
                <input
                  type="text"
                  readOnly
                  value={pixModalData.payload}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-2 text-[11px] text-neutral-300 mb-2"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(pixModalData.payload!);
                    alert('Código Pix copiado!');
                  }}
                  className="w-full py-2.5 bg-green-600 hover:bg-green-500 text-white font-bold text-xs rounded-xl transition"
                >
                  Copiar Código Pix
                </button>
              </div>
            )}

            {pixModalData.invoiceUrl && (
              <a
                href={pixModalData.invoiceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full py-3 bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold text-xs rounded-xl mb-3"
              >
                Abrir Link de Pagamento Asaas ↗
              </a>
            )}

            <button
              onClick={() => setPixModalData(null)}
              className="text-xs text-neutral-400 hover:text-white mt-1"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
