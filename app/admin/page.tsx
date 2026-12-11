'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { createClient } from '@/utils/supabase/client';

export const dynamic = 'force-dynamic';

type AdminTab =
  | 'overview'
  | 'posts'
  | 'feed_manager'
  | 'layout'
  | 'tokens'
  | 'members'
  | 'live'
  | 'gifts'
  | 'notifications'
  | 'integrations';

interface DraftAlbumPhoto {
  id: string;
  media_url: string;
  sort_order: number;
  included_in_full_album: boolean;
}

interface AlbumItemRecord {
  id: string;
  post_id: string;
  media_url: string;
  sort_order: number;
  included_in_full_album: boolean;
}

interface PostRecord {
  id: string;
  title: string;
  description?: string;
  media_url: string;
  is_album: boolean;
  is_story?: boolean;
  album_price: number;
  token_price: number;
  is_vip: boolean;
  is_secret: boolean;
  is_published: boolean;
  force_blur?: boolean;
  created_at?: string;
}

interface MemberProfileRecord {
  id: string;
  email?: string | null;
  full_name?: string | null;
  role: 'free' | 'vip' | string;
  tokens_balance: number;
  is_blocked: boolean;
  updated_at?: string | null;
}

interface LiveSessionRecord {
  session_id: string;
  visitor_label: string;
  role: string;
  page_path: string;
  city?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  started_at: string;
  last_seen_at: string;
}

interface GiftRecord {
  id: string;
  name: string;
  icon: string;
  token_cost: number;
  active: boolean;
}

interface GiftOrderRecord {
  id: string;
  gift_name: string;
  gift_icon: string;
  tokens_spent: number;
  sender_name: string;
  sender_email?: string | null;
  created_at?: string;
}

interface LiveSettingsRecord {
  id: number;
  is_live: boolean;
  title: string;
  stream_url: string;
  vip_only: boolean;
}

interface NotificationSettingsRecord {
  id: number;
  notify_email: string;
  sender_name: string;
  notify_vip_purchase: boolean;
  notify_token_purchase: boolean;
  notify_gifts: boolean;
}

interface NotificationLogRecord {
  id: string;
  event_type: string;
  recipient_email: string;
  subject: string;
  delivery_status: string;
  created_at?: string;
}

interface StoryItemRecord {
  id: string;
  label: string;
  image: string;
}

interface SiteSettingsRecord {
  id: number;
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
  stories_json: StoryItemRecord[];
}

interface TokenSettingsRecord {
  id: number;
  unit_price_brl: number;
  min_tokens_purchase: number;
  welcome_tokens: number;
  bonus_percent: number;
  popup_title: string;
  popup_subtitle: string;
  allow_custom_amount: boolean;
}

interface TokenPackageRecord {
  id: string;
  label: string;
  tokens_amount: number;
  price_brl: number;
  badge?: string;
  is_popular: boolean;
  active: boolean;
  sort_order: number;
}

interface AsaasSpaceConfig {
  spaceId: string;
  environment: 'sandbox' | 'production';
  walletId: string;
  pixKey: string;
  apiKeyHint: string;
  connected: boolean;
}

const DEFAULT_NOTIFY_EMAIL = 'diegopixcaixa01@gmail.com';
const ASAAS_STORAGE_KEY = 'didifotos_asaas_space_config_v1';

const MENU_ITEMS: { id: AdminTab; label: string; icon: string; desc: string }[] = [
  { id: 'overview', label: 'Estatísticas & Online', icon: '📊', desc: 'Membros online, globo ao vivo e métricas' },
  { id: 'posts', label: 'Criar Post / Álbum / Story', icon: '➕', desc: 'Upload, stories com cobrança e blur, sequência e valores' },
  { id: 'feed_manager', label: 'Álbuns & Fotos no Feed', icon: '🗂️', desc: 'Escolher álbum, editar, blur, preço e excluir' },
  { id: 'layout', label: 'Layout & Mídia', icon: '🎨', desc: 'Avatar, stories, fotos demo e elementos do feed' },
  { id: 'tokens', label: 'VIP, Tokens & Popup', icon: '🪙', desc: 'Valor da área VIP, regras de tokens, pacotes e popup' },
  { id: 'members', label: 'Membros & Bloqueio', icon: '👥', desc: 'Controle de acesso, VIP, tokens e bloqueios' },
  { id: 'live', label: 'Transmissão (Live)', icon: '📡', desc: 'Abrir live pelo app, câmera/mic e mostrar no feed' },
  { id: 'gifts', label: 'Presentes & Pix', icon: '🎁', desc: 'Catálogo de presentes e recarga Pix Asaas' },
  { id: 'notifications', label: 'E-mail & Pagamentos', icon: '✉️', desc: 'Avisos por e-mail em compras, mimos e tokens' },
  { id: 'integrations', label: 'Conta Asaas & ID', icon: '🏦', desc: 'Conectar Asaas para receber tokens sem conta extra no Supabase' }
];

const DEFAULT_STORIES: StoryItemRecord[] = [
  { id: 's1', label: 'Destaques', image: 'https://picsum.photos/120/120?random=50' },
  { id: 's2', label: 'Ensaios', image: 'https://picsum.photos/120/120?random=51' },
  { id: 's3', label: 'Bastidores', image: 'https://picsum.photos/120/120?random=52' },
  { id: 's4', label: 'Ao Vivo', image: 'https://picsum.photos/120/120?random=53' },
  { id: 's5', label: 'Pedidos', image: 'https://picsum.photos/120/120?random=54' }
];

const DEFAULT_SITE_SETTINGS: SiteSettingsRecord = {
  id: 1,
  brand_name: 'DIDIFOTOS VIP',
  creator_handle: 'Didifotos Official',
  bio_text: 'Conteúdos exclusivos, álbuns completos, fotos secretas e transmissões.',
  avatar_url:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
  vip_price_brl: 49.9,
  vip_duration_days: 30,
  vip_badge_text: 'Acesso VIP Liberado',
  vip_description:
    'Desbloqueie conteúdos VIP, acompanhe novidades exclusivas e tenha vantagens na plataforma.',
  show_demo_posts: false,
  show_stories: true,
  stories_json: DEFAULT_STORIES
};

const DEFAULT_TOKEN_SETTINGS: TokenSettingsRecord = {
  id: 1,
  unit_price_brl: 1.5,
  min_tokens_purchase: 10,
  welcome_tokens: 10,
  bonus_percent: 0,
  popup_title: 'Recarregar Tokens',
  popup_subtitle:
    'Escolha um pacote ou informe a quantidade desejada para desbloquear conteúdos exclusivos e enviar presentes.',
  allow_custom_amount: true
};

const MAX_FILE_SIZE_MB = 25;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getSafeSupabase(): any {
  try {
    return createClient();
  } catch {
    return null;
  }
}

export default function AdminPage() {
  const supabase = getSafeSupabase();

  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isModelInviteMode, setIsModelInviteMode] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('posts');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [isAlbum, setIsAlbum] = useState(true);
  const [isStory, setIsStory] = useState(false);
  const [albumPrice, setAlbumPrice] = useState<string>('29.90');
  const [tokenPrice, setTokenPrice] = useState<string>('10');
  const [isVip, setIsVip] = useState(false);
  const [isSecret, setIsSecret] = useState(false);
  const [forceBlur, setForceBlur] = useState(false);
  const [isPublished, setIsPublished] = useState(true);

  const [albumPhotos, setAlbumPhotos] = useState<DraftAlbumPhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [posts, setPosts] = useState<PostRecord[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'albums' | 'stories' | 'vip' | 'secret' | 'blur'>('all');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [editingPost, setEditingPost] = useState<PostRecord | null>(null);
  const [editingItems, setEditingItems] = useState<AlbumItemRecord[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [siteSettings, setSiteSettings] = useState<SiteSettingsRecord>(DEFAULT_SITE_SETTINGS);
  const [savingSiteSettings, setSavingSiteSettings] = useState(false);

  const [tokenSettings, setTokenSettings] = useState<TokenSettingsRecord>(DEFAULT_TOKEN_SETTINGS);
  const [tokenPackages, setTokenPackages] = useState<TokenPackageRecord[]>([]);
  const [loadingTokens, setLoadingTokens] = useState(false);
  const [savingTokenSettings, setSavingTokenSettings] = useState(false);

  const [pkgLabel, setPkgLabel] = useState('');
  const [pkgTokens, setPkgTokens] = useState('50');
  const [pkgPrice, setPkgPrice] = useState('69.90');
  const [pkgBadge, setPkgBadge] = useState('');
  const [pkgPopular, setPkgPopular] = useState(false);
  const [pkgActive, setPkgActive] = useState(true);
  const [savingPackage, setSavingPackage] = useState(false);
  const [editingPackage, setEditingPackage] = useState<TokenPackageRecord | null>(null);
  const [previewTokensQty, setPreviewTokensQty] = useState<number>(10);

  const [members, setMembers] = useState<MemberProfileRecord[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSessionRecord[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<'all' | 'vip' | 'free' | 'blocked'>('all');
  const [tokenAdjustMap, setTokenAdjustMap] = useState<Record<string, number>>({});
  const [likesTotalCount, setLikesTotalCount] = useState<number>(0);
  const [commentsTotalCount, setCommentsTotalCount] = useState<number>(0);

  const [liveSettings, setLiveSettings] = useState<LiveSettingsRecord>({
    id: 1,
    is_live: false,
    title: 'Live Exclusiva com Membros',
    stream_url: '',
    vip_only: false
  });
  const [savingLive, setSavingLive] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const [gifts, setGifts] = useState<GiftRecord[]>([]);
  const [giftOrders, setGiftOrders] = useState<GiftOrderRecord[]>([]);
  const [giftName, setGiftName] = useState('');
  const [giftIcon, setGiftIcon] = useState('🎁');
  const [giftCost, setGiftCost] = useState('15');
  const [savingGift, setSavingGift] = useState(false);
  const [pixTestTitle, setPixTestTitle] = useState('Recarga Teste Pix');
  const [pixTestValue, setPixTestValue] = useState('19.90');
  const [generatingPixTest, setGeneratingPixTest] = useState(false);
  const [pixTestResult, setPixTestResult] = useState<{
    payload?: string;
    invoiceUrl?: string;
    encodedImage?: string;
  } | null>(null);

  const [notifSettings, setNotifSettings] = useState<NotificationSettingsRecord>({
    id: 1,
    notify_email: DEFAULT_NOTIFY_EMAIL,
    sender_name: 'Didifotos VIP',
    notify_vip_purchase: true,
    notify_token_purchase: true,
    notify_gifts: true
  });
  const [notifLogs, setNotifLogs] = useState<NotificationLogRecord[]>([]);
  const [savingNotif, setSavingNotif] = useState(false);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  const [asaasConfig, setAsaasConfig] = useState<AsaasSpaceConfig>({
    spaceId: 'espaco-principal-01',
    environment: 'production',
    walletId: '',
    pixKey: '',
    apiKeyHint: '',
    connected: false
  });
  const [asaasApiKeyInput, setAsaasApiKeyInput] = useState('');
  const [savingAsaas, setSavingAsaas] = useState(false);
  const [testingAsaas, setTestingAsaas] = useState(false);

  const ADMIN_PIN = process.env.NEXT_PUBLIC_ADMIN_PIN || '1234';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('role') === 'modelo') {
      setIsModelInviteMode(true);
    }
    const spaceParam = params.get('space');
    try {
      const savedRaw = window.localStorage.getItem(ASAAS_STORAGE_KEY);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        setAsaasConfig((prev) => ({
          ...prev,
          ...parsed,
          spaceId: spaceParam || parsed.spaceId || prev.spaceId
        }));
      } else if (spaceParam) {
        setAsaasConfig((prev) => ({ ...prev, spaceId: spaceParam }));
      }
    } catch {
      // Ignora erro de leitura do localStorage
    }
  }, []);

  const stopCameraStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const handleToggleCameraStream = async () => {
    setCameraError('');
    if (cameraActive) {
      stopCameraStream();
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Seu navegador não suporta acesso direto à câmera/microfone.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: true
      });
      mediaStreamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
          localVideoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : undefined;
      setCameraError(msg || 'Permissão de câmera/microfone negada ou dispositivo indisponível.');
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (passInput.trim() === ADMIN_PIN) {
      setIsUnlocked(true);
      setAuthError('');
    } else {
      setAuthError('PIN incorreto.');
    }
  };

  const fetchPosts = async () => {
    if (!supabase) {
      setErrorMsg(
        'Verifique as variáveis NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY na Vercel.'
      );
      return;
    }
    setLoadingPosts(true);
    setErrorMsg('');
    try {
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        setErrorMsg(`Erro ao buscar posts: ${error.message}`);
      } else if (Array.isArray(data)) {
        setPosts(data);
      }
    } finally {
      setLoadingPosts(false);
    }
  };

  const fetchMembersAndStats = async () => {
    if (!supabase) return;
    setLoadingMembers(true);
    setErrorMsg('');
    try {
      const { data: profilesData, error: profError } = await supabase
        .from('profiles')
        .select('*')
        .order('updated_at', { ascending: false });

      if (profError) {
        setErrorMsg(`Erro ao carregar membros: ${profError.message}`);
      } else if (Array.isArray(profilesData)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const normalized: MemberProfileRecord[] = profilesData.map((row: any) => ({
          id: String(row.id),
          email: row.email || null,
          full_name: row.full_name || null,
          role: row.role === 'vip' ? 'vip' : 'free',
          tokens_balance: Number(row.tokens_balance ?? 0),
          is_blocked: Boolean(row.is_blocked),
          updated_at: row.updated_at || null
        }));
        setMembers(normalized);
        const nextMap: Record<string, number> = {};
        for (const m of normalized) {
          nextMap[m.id] = m.tokens_balance;
        }
        setTokenAdjustMap(nextMap);
      }

      try {
        const { data: likesRows } = await supabase.from('post_likes').select('id');
        if (Array.isArray(likesRows)) setLikesTotalCount(likesRows.length);
      } catch {
        // Ignora caso tabela ainda não exista
      }

      try {
        const { data: commentsRows } = await supabase.from('post_comments').select('id');
        if (Array.isArray(commentsRows)) setCommentsTotalCount(commentsRows.length);
      } catch {
        // Ignora caso tabela ainda não exista
      }

      try {
        const cutoffIso = new Date(Date.now() - 60000).toISOString();
        const { data: sessionRows } = await supabase
          .from('live_sessions')
          .select('*')
          .gte('last_seen_at', cutoffIso)
          .order('last_seen_at', { ascending: false });

        if (Array.isArray(sessionRows)) {
          setLiveSessions(sessionRows);
        }
      } catch {
        // Ignora caso tabela live_sessions ainda não exista
      }
    } finally {
      setLoadingMembers(false);
    }
  };

  const fetchLiveData = async () => {
    if (!supabase) return;
    try {
      const { data } = await supabase.from('live_settings').select('*').eq('id', 1).maybeSingle();
      if (data) {
        setLiveSettings({
          id: 1,
          is_live: Boolean(data.is_live),
          title: data.title || 'Live Exclusiva com Membros',
          stream_url: data.stream_url || '',
          vip_only: Boolean(data.vip_only)
        });
      }
    } catch {
      // Ignora
    }
  };

  const fetchGiftsAndOrders = async () => {
    if (!supabase) return;
    try {
      const { data: giftRows } = await supabase
        .from('gifts')
        .select('*')
        .order('token_cost', { ascending: true });
      if (Array.isArray(giftRows)) setGifts(giftRows);

      const { data: orderRows } = await supabase
        .from('gift_orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);
      if (Array.isArray(orderRows)) setGiftOrders(orderRows);
    } catch {
      // Ignora
    }
  };

  const fetchNotificationsData = async () => {
    if (!supabase) return;
    try {
      const { data } = await supabase
        .from('notification_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (data) {
        setNotifSettings({
          id: 1,
          notify_email: data.notify_email || DEFAULT_NOTIFY_EMAIL,
          sender_name: data.sender_name || 'Didifotos VIP',
          notify_vip_purchase: Boolean(data.notify_vip_purchase ?? true),
          notify_token_purchase: Boolean(data.notify_token_purchase ?? true),
          notify_gifts: Boolean(data.notify_gifts ?? true)
        });
      }

      const { data: logs } = await supabase
        .from('payment_notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(15);
      if (Array.isArray(logs)) setNotifLogs(logs);
    } catch {
      // Ignora
    }
  };

  const fetchTokenAndSiteConfig = async () => {
    if (!supabase) {
      setErrorMsg('Cliente Supabase não inicializado.');
      return;
    }
    setLoadingTokens(true);
    setErrorMsg('');
    try {
      const { data: siteData, error: siteError } = await supabase
        .from('site_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (siteError) {
        setErrorMsg(`Erro ao carregar configurações do site/layout: ${siteError.message}`);
      } else if (siteData) {
        const parsedStories =
          Array.isArray(siteData.stories_json) && siteData.stories_json.length > 0
            ? siteData.stories_json
            : DEFAULT_STORIES;

        setSiteSettings({
          id: 1,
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
          show_demo_posts: Boolean(siteData.show_demo_posts ?? false),
          show_stories: Boolean(siteData.show_stories ?? true),
          stories_json: parsedStories
        });
      }

      const { data: settingsData, error: settingsError } = await supabase
        .from('token_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (settingsError) {
        setErrorMsg(`Erro ao carregar regras de tokens: ${settingsError.message}`);
      } else if (settingsData) {
        const normalized: TokenSettingsRecord = {
          id: 1,
          unit_price_brl: Number(settingsData.unit_price_brl ?? 1.5),
          min_tokens_purchase: Math.max(1, Number(settingsData.min_tokens_purchase ?? 10)),
          welcome_tokens: Math.max(0, Number(settingsData.welcome_tokens ?? 10)),
          bonus_percent: Math.max(0, Number(settingsData.bonus_percent ?? 0)),
          popup_title: settingsData.popup_title || DEFAULT_TOKEN_SETTINGS.popup_title,
          popup_subtitle: settingsData.popup_subtitle || DEFAULT_TOKEN_SETTINGS.popup_subtitle,
          allow_custom_amount: Boolean(settingsData.allow_custom_amount ?? true)
        };
        setTokenSettings(normalized);
        setPreviewTokensQty((prev) =>
          Math.max(normalized.min_tokens_purchase, prev || normalized.min_tokens_purchase)
        );
      }

      const { data: pkgData, error: pkgError } = await supabase
        .from('token_packages')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('tokens_amount', { ascending: true });

      if (pkgError) {
        setErrorMsg(`Erro ao carregar pacotes de tokens: ${pkgError.message}`);
      } else if (Array.isArray(pkgData)) {
        setTokenPackages(pkgData);
      }
    } finally {
      setLoadingTokens(false);
    }
  };

  useEffect(() => {
    if (!isUnlocked) return;
    if (
      activeTab === 'feed_manager' ||
      activeTab === 'posts' ||
      activeTab === 'layout' ||
      activeTab === 'overview'
    ) {
      fetchPosts();
    }
    if (activeTab === 'tokens' || activeTab === 'layout') {
      fetchTokenAndSiteConfig();
    }
    if (activeTab === 'members' || activeTab === 'overview') {
      fetchMembersAndStats();
    }
    if (activeTab === 'live') {
      fetchLiveData();
    }
    if (activeTab === 'gifts') {
      fetchGiftsAndOrders();
    }
    if (activeTab === 'notifications') {
      fetchNotificationsData();
    }
  }, [isUnlocked, activeTab]);

  const handleSaveAsaasConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAsaas(true);
    setFeedback('');
    setErrorMsg('');

    try {
      const trimmedKey = asaasApiKeyInput.trim();
      const maskedHint = trimmedKey
        ? `${trimmedKey.slice(0, 6)}••••${trimmedKey.slice(-4)}`
        : asaasConfig.apiKeyHint;

      const updated: AsaasSpaceConfig = {
        ...asaasConfig,
        spaceId: asaasConfig.spaceId.trim() || 'espaco-principal-01',
        walletId: asaasConfig.walletId.trim(),
        pixKey: asaasConfig.pixKey.trim(),
        apiKeyHint: maskedHint,
        connected: Boolean(
          trimmedKey || asaasConfig.apiKeyHint || asaasConfig.walletId || asaasConfig.pixKey
        )
      };

      if (typeof window !== 'undefined') {
        window.localStorage.setItem(ASAAS_STORAGE_KEY, JSON.stringify(updated));
      }
      setAsaasConfig(updated);
      setAsaasApiKeyInput('');
      setFeedback(
        updated.connected
          ? `Conta Asaas vinculada ao espaço "${updated.spaceId}"! Nenhuma conta nova no Supabase foi necessária.`
          : `Identificador do espaço "${updated.spaceId}" salvo.`
      );
    } finally {
      setSavingAsaas(false);
    }
  };

  const handleTestAsaasPix = async () => {
    setTestingAsaas(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const res = await fetch('/api/create-pix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Teste Tokens (${asaasConfig.spaceId})`,
          value: 10,
          type: 'tokens',
          tokensAmount: 10,
          userEmail: notifSettings.notify_email || DEFAULT_NOTIFY_EMAIL
        })
      });
      const data = await res.json();
      if (data.encodedImage || data.payload || data.invoiceUrl) {
        setFeedback('Conexão com /api/create-pix (Asaas) respondeu com sucesso!');
      } else {
        setErrorMsg(
          data.error ||
            'Endpoint /api/create-pix respondeu sem cobrança. Verifique a chave Asaas configurada no servidor/ambiente.'
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'falha de rede';
      setErrorMsg(`Erro ao testar conexão Asaas: ${msg}`);
    } finally {
      setTestingAsaas(false);
    }
  };

  const handleSaveLiveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSavingLive(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const payload = {
        id: 1,
        is_live: Boolean(liveSettings.is_live),
        title: liveSettings.title.trim() || 'Live Exclusiva com Membros',
        stream_url: liveSettings.stream_url.trim(),
        vip_only: Boolean(liveSettings.vip_only),
        updated_at: new Date().toISOString()
      };
      const { error } = await supabase.from('live_settings').upsert(payload, { onConflict: 'id' });
      if (error) {
        setErrorMsg(`Erro ao salvar transmissão: ${error.message}`);
        return;
      }
      setLiveSettings(payload);
      setFeedback(
        payload.is_live
          ? 'Live ATIVADA e exibida no feed para os visitantes!'
          : 'Configurações de transmissão (Live) salvas!'
      );
    } finally {
      setSavingLive(false);
    }
  };

  const handleAddGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSavingGift(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const cost = Math.max(1, Math.floor(Number(giftCost) || 10));
      const { error } = await supabase.from('gifts').insert([
        {
          name: giftName.trim() || 'Mimo Especial',
          icon: giftIcon.trim() || '🎁',
          token_cost: cost,
          active: true
        }
      ]);
      if (error) {
        setErrorMsg(`Erro ao criar presente: ${error.message}`);
        return;
      }
      setGiftName('');
      setGiftIcon('🎁');
      setGiftCost('15');
      setFeedback('Presente adicionado ao catálogo!');
      await fetchGiftsAndOrders();
    } finally {
      setSavingGift(false);
    }
  };

  const handleToggleGiftActive = async (gift: GiftRecord) => {
    if (!supabase) return;
    const nextActive = !gift.active;
    const { error } = await supabase.from('gifts').update({ active: nextActive }).eq('id', gift.id);
    if (!error) {
      setGifts((prev) => prev.map((g) => (g.id === gift.id ? { ...g, active: nextActive } : g)));
    }
  };

  const handleDeleteGift = async (giftId: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('gifts').delete().eq('id', giftId);
    if (!error) {
      setGifts((prev) => prev.filter((g) => g.id !== giftId));
      setFeedback('Presente removido.');
    }
  };

  const handleGeneratePixTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingPixTest(true);
    setErrorMsg('');
    setPixTestResult(null);
    try {
      const numericValue = Math.max(1, Number(String(pixTestValue).replace(',', '.')) || 19.9);
      const res = await fetch('/api/create-pix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: pixTestTitle.trim() || 'Recarga Pix Asaas',
          value: numericValue,
          type: 'tokens',
          tokensAmount: 20,
          userEmail: notifSettings.notify_email || DEFAULT_NOTIFY_EMAIL
        })
      });
      const data = await res.json();
      if (data.encodedImage || data.payload || data.invoiceUrl) {
        setPixTestResult({
          payload: data.payload,
          invoiceUrl: data.invoiceUrl,
          encodedImage: data.encodedImage
        });
        setFeedback('Cobrança Pix gerada via /api/create-pix!');
      } else {
        setErrorMsg(data.error || 'Falha ao gerar Pix no Asaas. Confira as variáveis de ambiente.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'falha de rede';
      setErrorMsg(`Erro ao chamar /api/create-pix: ${msg}`);
    } finally {
      setGeneratingPixTest(false);
    }
  };

  const handleSaveNotifSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSavingNotif(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const payload = {
        id: 1,
        notify_email: notifSettings.notify_email.trim() || DEFAULT_NOTIFY_EMAIL,
        sender_name: notifSettings.sender_name.trim() || 'Didifotos VIP',
        notify_vip_purchase: Boolean(notifSettings.notify_vip_purchase),
        notify_token_purchase: Boolean(notifSettings.notify_token_purchase),
        notify_gifts: Boolean(notifSettings.notify_gifts),
        updated_at: new Date().toISOString()
      };
      const { error } = await supabase
        .from('notification_settings')
        .upsert(payload, { onConflict: 'id' });
      if (error) {
        setErrorMsg(`Erro ao salvar preferências de e-mail: ${error.message}`);
        return;
      }
      setNotifSettings(payload);
      setFeedback('Preferências de e-mail e pagamentos salvas!');
    } finally {
      setSavingNotif(false);
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    setFeedback('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/notifications/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: 'admin_test',
          subject: 'Teste de Notificação — Didifotos VIP',
          details: `E-mail configurado para receber avisos: ${notifSettings.notify_email || DEFAULT_NOTIFY_EMAIL}`
        })
      });
      const data = await res.json();
      if (data.ok) {
        setFeedback(
          `Notificação registrada para ${data.recipientEmail} (status: ${data.deliveryStatus}).`
        );
        await fetchNotificationsData();
      } else {
        setErrorMsg(data.error || 'Erro ao enviar teste de e-mail.');
      }
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleToggleMemberRole = async (member: MemberProfileRecord) => {
    if (!supabase) return;
    setErrorMsg('');
    setFeedback('');
    const nextRole = member.role === 'vip' ? 'free' : 'vip';
    const { error } = await supabase
      .from('profiles')
      .update({ role: nextRole, updated_at: new Date().toISOString() })
      .eq('id', member.id);

    if (error) {
      setErrorMsg(`Erro ao alterar plano do membro: ${error.message}`);
      return;
    }

    setMembers((prev) => prev.map((m) => (m.id === member.id ? { ...m, role: nextRole } : m)));
    setFeedback(`Membro atualizado para ${nextRole.toUpperCase()}.`);
  };

  const handleToggleMemberBlocked = async (member: MemberProfileRecord) => {
    if (!supabase) return;
    setErrorMsg('');
    setFeedback('');
    const nextBlocked = !member.is_blocked;
    const { error } = await supabase
      .from('profiles')
      .update({ is_blocked: nextBlocked, updated_at: new Date().toISOString() })
      .eq('id', member.id);

    if (error) {
      setErrorMsg(`Erro ao alterar bloqueio do membro: ${error.message}`);
      return;
    }

    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, is_blocked: nextBlocked } : m))
    );
    setFeedback(nextBlocked ? 'Membro bloqueado com sucesso.' : 'Bloqueio do membro removido.');
  };

  const handleSaveMemberTokens = async (member: MemberProfileRecord, customValue?: number) => {
    if (!supabase) return;
    setErrorMsg('');
    setFeedback('');
    const rawVal =
      customValue !== undefined ? customValue : tokenAdjustMap[member.id] ?? member.tokens_balance;
    const nextTokens = Math.max(0, Math.floor(Number(rawVal) || 0));

    const { error } = await supabase
      .from('profiles')
      .update({ tokens_balance: nextTokens, updated_at: new Date().toISOString() })
      .eq('id', member.id);

    if (error) {
      setErrorMsg(`Erro ao atualizar saldo de tokens: ${error.message}`);
      return;
    }

    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, tokens_balance: nextTokens } : m))
    );
    setTokenAdjustMap((prev) => ({ ...prev, [member.id]: nextTokens }));
    setFeedback(`Saldo atualizado para ${nextTokens} tokens.`);
  };

  const handleSaveSiteAndVipSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    setSavingSiteSettings(true);
    setFeedback('');
    setErrorMsg('');

    try {
      const cleanStories =
        Array.isArray(siteSettings.stories_json) && siteSettings.stories_json.length > 0
          ? siteSettings.stories_json.map((st, idx) => ({
              id: st.id || `story_${idx + 1}`,
              label: st.label.trim() || `Destaque ${idx + 1}`,
              image: st.image.trim() || DEFAULT_STORIES[idx % DEFAULT_STORIES.length].image
            }))
          : DEFAULT_STORIES;

      const payload = {
        id: 1,
        brand_name: siteSettings.brand_name.trim() || DEFAULT_SITE_SETTINGS.brand_name,
        creator_handle: siteSettings.creator_handle.trim() || DEFAULT_SITE_SETTINGS.creator_handle,
        bio_text: siteSettings.bio_text.trim() || DEFAULT_SITE_SETTINGS.bio_text,
        avatar_url: siteSettings.avatar_url.trim() || DEFAULT_SITE_SETTINGS.avatar_url,
        vip_price_brl: Math.max(0, Number(siteSettings.vip_price_brl) || 0),
        vip_duration_days: Math.max(1, Math.floor(Number(siteSettings.vip_duration_days) || 30)),
        vip_badge_text: siteSettings.vip_badge_text.trim() || DEFAULT_SITE_SETTINGS.vip_badge_text,
        vip_description: siteSettings.vip_description.trim() || DEFAULT_SITE_SETTINGS.vip_description,
        show_demo_posts: Boolean(siteSettings.show_demo_posts),
        show_stories: Boolean(siteSettings.show_stories),
        stories_json: cleanStories,
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('site_settings')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        setErrorMsg(`Erro ao salvar configurações de Layout / Área VIP: ${error.message}`);
        return;
      }

      setSiteSettings(payload);
      setFeedback('Configurações de layout, avatar, stories e Área VIP salvas com sucesso!');
    } finally {
      setSavingSiteSettings(false);
    }
  };

  const uploadFilesToStorage = async (files: FileList | File[]): Promise<string[]> => {
    if (!supabase) {
      setErrorMsg('Cliente Supabase não inicializado. Confira as variáveis de ambiente na Vercel.');
      return [];
    }

    const uploadedUrls: string[] = [];

    for (const file of Array.from(files)) {
      if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        setErrorMsg(`"${file.name}" excede o limite de ${MAX_FILE_SIZE_MB}MB.`);
        continue;
      }

      const rawExt =
        file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const filePath = `uploads/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${rawExt}`;

      const { error: uploadError } = await supabase.storage
        .from('media')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type || undefined
        });

      if (uploadError) {
        setErrorMsg(`Erro no upload (${file.name}): ${uploadError.message}`);
        continue;
      }

      const { data: publicData } = supabase.storage.from('media').getPublicUrl(filePath);
      if (publicData?.publicUrl && publicData.publicUrl.startsWith('http')) {
        uploadedUrls.push(publicData.publicUrl);
      } else {
        setErrorMsg(`URL pública inválida gerada para ${file.name}.`);
      }
    }

    return uploadedUrls;
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    setUploading(true);
    setErrorMsg('');
    setFeedback('');
    try {
      const urls = await uploadFilesToStorage([e.target.files[0]]);
      if (urls[0]) {
        setSiteSettings((prev) => ({ ...prev, avatar_url: urls[0] }));
        setFeedback('Foto de avatar enviada! Clique em Salvar Layout & Visual para gravar.');
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleStoryImageUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const urls = await uploadFilesToStorage([e.target.files[0]]);
      if (urls[0]) {
        setSiteSettings((prev) => {
          const next = [...prev.stories_json];
          if (next[index]) {
            next[index] = { ...next[index], image: urls[0] };
          }
          return { ...prev, stories_json: next };
        });
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddStory = () => {
    setSiteSettings((prev) => ({
      ...prev,
      stories_json: [
        ...prev.stories_json,
        {
          id: `story_${Date.now()}`,
          label: `Novo Destaque ${prev.stories_json.length + 1}`,
          image: DEFAULT_STORIES[prev.stories_json.length % DEFAULT_STORIES.length].image
        }
      ]
    }));
  };

  const handleRemoveStory = (index: number) => {
    setSiteSettings((prev) => ({
      ...prev,
      stories_json: prev.stories_json.filter((_, idx) => idx !== index)
    }));
  };

  const handleSaveTokenSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    setSavingTokenSettings(true);
    setFeedback('');
    setErrorMsg('');

    try {
      const cleanUnitPrice = Math.max(0.01, Number(tokenSettings.unit_price_brl) || 1.5);
      const cleanMinTokens = Math.max(1, Math.floor(Number(tokenSettings.min_tokens_purchase) || 1));
      const cleanWelcomeTokens = Math.max(
        0,
        Math.floor(Number(tokenSettings.welcome_tokens) || 0)
      );
      const cleanBonus = Math.min(
        200,
        Math.max(0, Math.floor(Number(tokenSettings.bonus_percent) || 0))
      );

      const payload = {
        id: 1,
        unit_price_brl: cleanUnitPrice,
        min_tokens_purchase: cleanMinTokens,
        welcome_tokens: cleanWelcomeTokens,
        bonus_percent: cleanBonus,
        popup_title: tokenSettings.popup_title.trim() || 'Recarregar Tokens',
        popup_subtitle:
          tokenSettings.popup_subtitle.trim() || DEFAULT_TOKEN_SETTINGS.popup_subtitle,
        allow_custom_amount: Boolean(tokenSettings.allow_custom_amount),
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('token_settings')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        setErrorMsg(`Erro ao salvar regras de tokens: ${error.message}`);
        return;
      }

      setTokenSettings(payload);
      setPreviewTokensQty((prev) => Math.max(cleanMinTokens, prev));
      setFeedback('Configurações de tokens e popup salvas com sucesso!');
    } finally {
      setSavingTokenSettings(false);
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    setSavingPackage(true);
    setFeedback('');
    setErrorMsg('');

    try {
      const amount = Math.max(1, Math.floor(Number(pkgTokens) || 0));
      const price = Math.max(0, Number(String(pkgPrice).replace(',', '.')) || 0);
      const nextOrder =
        tokenPackages.length > 0
          ? Math.max(...tokenPackages.map((p) => Number(p.sort_order) || 0)) + 1
          : 1;

      const { error } = await supabase.from('token_packages').insert([
        {
          label: pkgLabel.trim() || `${amount} Tokens`,
          tokens_amount: amount,
          price_brl: price,
          badge: pkgBadge.trim(),
          is_popular: pkgPopular,
          active: pkgActive,
          sort_order: nextOrder
        }
      ]);

      if (error) {
        setErrorMsg(`Erro ao criar pacote: ${error.message}`);
        return;
      }

      setPkgLabel('');
      setPkgTokens('50');
      setPkgPrice('69.90');
      setPkgBadge('');
      setPkgPopular(false);
      setPkgActive(true);
      setFeedback('Novo pacote de tokens adicionado ao popup!');
      await fetchTokenAndSiteConfig();
    } finally {
      setSavingPackage(false);
    }
  };

  const handleSaveEditedPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPackage || !supabase) return;

    setSavingPackage(true);
    setFeedback('');
    setErrorMsg('');

    try {
      const amount = Math.max(1, Math.floor(Number(editingPackage.tokens_amount) || 1));
      const price = Math.max(0, Number(editingPackage.price_brl) || 0);

      const { error } = await supabase
        .from('token_packages')
        .update({
          label: editingPackage.label.trim() || `${amount} Tokens`,
          tokens_amount: amount,
          price_brl: price,
          badge: editingPackage.badge || '',
          is_popular: Boolean(editingPackage.is_popular),
          active: Boolean(editingPackage.active)
        })
        .eq('id', editingPackage.id);

      if (error) {
        setErrorMsg(`Erro ao atualizar pacote: ${error.message}`);
        return;
      }

      setEditingPackage(null);
      setFeedback('Pacote atualizado com sucesso!');
      await fetchTokenAndSiteConfig();
    } finally {
      setSavingPackage(false);
    }
  };

  const handleTogglePackageActive = async (pkg: TokenPackageRecord) => {
    if (!supabase) return;
    setErrorMsg('');
    const nextActive = !pkg.active;
    const { error } = await supabase
      .from('token_packages')
      .update({ active: nextActive })
      .eq('id', pkg.id);

    if (error) {
      setErrorMsg(`Erro ao alterar status do pacote: ${error.message}`);
      return;
    }

    setTokenPackages((prev) =>
      prev.map((item) => (item.id === pkg.id ? { ...item, active: nextActive } : item))
    );
  };

  const handleDeletePackage = async (pkgId: string) => {
    if (!supabase) return;
    setErrorMsg('');
    const { error } = await supabase.from('token_packages').delete().eq('id', pkgId);
    if (error) {
      setErrorMsg(`Erro ao excluir pacote: ${error.message}`);
      return;
    }
    setTokenPackages((prev) => prev.filter((item) => item.id !== pkgId));
    if (editingPackage?.id === pkgId) {
      setEditingPackage(null);
    }
    setFeedback('Pacote removido.');
  };

  const handleCreateUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setFeedback('');
    setErrorMsg('');

    try {
      const urls = await uploadFilesToStorage(files);
      if (urls.length > 0) {
        setCoverUrl((prev) => prev || urls[0]);
        setAlbumPhotos((prev) => {
          const startOrder = prev.length;
          const newItems: DraftAlbumPhoto[] = urls.map((url, idx) => ({
            id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            media_url: url,
            sort_order: startOrder + idx,
            included_in_full_album: true
          }));
          return [...prev, ...newItems];
        });
        setFeedback(`${urls.length} arquivo(s) enviado(s) do dispositivo!`);
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const moveDraftPhoto = (index: number, direction: 'up' | 'down') => {
    setAlbumPhotos((prev) => {
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy.map((item, idx) => ({ ...item, sort_order: idx }));
    });
  };

  const toggleDraftInclude = (id: string) => {
    setAlbumPhotos((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, included_in_full_album: !item.included_in_full_album } : item
      )
    );
  };

  const removeDraftPhoto = (id: string) => {
    setAlbumPhotos((prev) => {
      const next = prev
        .filter((item) => item.id !== id)
        .map((item, idx) => ({ ...item, sort_order: idx }));
      if (next.length === 0) {
        setCoverUrl('');
      } else if (!next.some((item) => item.media_url === coverUrl)) {
        setCoverUrl(next[0].media_url);
      }
      return next;
    });
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setErrorMsg('Cliente Supabase não disponível.');
      return;
    }
    setFeedback('');
    setErrorMsg('');

    const mainMedia = coverUrl.trim() || albumPhotos[0]?.media_url || '';
    if (!mainMedia) {
      setErrorMsg('Selecione ao menos uma foto ou vídeo do PC/celular antes de publicar.');
      return;
    }

    setSaving(true);
    try {
      const parsedPrice = Math.max(0, parseFloat(albumPrice.replace(',', '.')) || 0);
      const parsedTokens = Math.max(0, parseInt(tokenPrice, 10) || 0);
      const isVideo = /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(mainMedia);
      const defaultTitle = isStory ? 'Story Exclusivo' : 'Álbum Exclusivo';

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const basePayload: Record<string, any> = {
        title: title.trim() || defaultTitle,
        description: description.trim(),
        media_url: mainMedia,
        media_type: isVideo ? 'video' : 'image',
        album_name: isStory ? `Story: ${title.trim() || 'Destaque'}` : title.trim() || 'Geral',
        is_album: isStory ? false : isAlbum,
        album_price: parsedPrice,
        token_price: parsedTokens,
        is_vip: isVip,
        is_secret: isSecret,
        force_blur: forceBlur,
        is_published: isPublished
      };

      if (isStory) {
        basePayload.is_story = true;
      }

      let { data: createdPost, error: postError } = await supabase
        .from('posts')
        .insert([basePayload])
        .select()
        .single();

      if (postError && isStory && /is_story/i.test(postError.message)) {
        const fallbackPayload = { ...basePayload };
        delete fallbackPayload.is_story;
        const retryRes = await supabase
          .from('posts')
          .insert([fallbackPayload])
          .select()
          .single();
        createdPost = retryRes.data;
        postError = retryRes.error;
      }

      if (postError || !createdPost) {
        setErrorMsg(`Erro ao salvar publicação: ${postError?.message || 'falha ao inserir'}`);
        return;
      }

      if (albumPhotos.length > 0) {
        const itemsPayload = albumPhotos.map((photo, index) => ({
          post_id: createdPost.id,
          media_url: photo.media_url,
          sort_order: index,
          included_in_full_album: photo.included_in_full_album
        }));

        const { error: itemsError } = await supabase.from('album_items').insert(itemsPayload);
        if (itemsError) {
          setErrorMsg(
            `Post/Story criado, mas houve erro ao salvar mídias: ${itemsError.message}`
          );
        }
      }

      setTitle('');
      setDescription('');
      setCoverUrl('');
      setForceBlur(false);
      setIsStory(false);
      setAlbumPhotos([]);
      setSelectedAlbumId(createdPost.id);
      setFeedback(
        isStory
          ? 'Story publicado com sucesso!'
          : 'Publicação salva e enviada com sucesso!'
      );
      await fetchPosts();
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggleField = async (
    post: PostRecord,
    field: 'force_blur' | 'is_vip' | 'is_secret' | 'is_album' | 'is_published'
  ) => {
    if (!supabase) return;
    setErrorMsg('');
    const currentVal = Boolean(post[field]);
    const nextVal = !currentVal;

    const { error } = await supabase
      .from('posts')
      .update({ [field]: nextVal })
      .eq('id', post.id);

    if (error) {
      setErrorMsg(`Não foi possível atualizar (${field}): ${error.message}`);
      return;
    }

    setPosts((prev) =>
      prev.map((item) => (item.id === post.id ? { ...item, [field]: nextVal } : item))
    );
    if (editingPost?.id === post.id) {
      setEditingPost((prev) => (prev ? { ...prev, [field]: nextVal } : null));
    }
  };

  const openPostEditor = async (post: PostRecord) => {
    if (!supabase) return;
    setSelectedAlbumId(post.id);
    setEditingPost({
      ...post,
      album_price: Number(post.album_price ?? 0),
      token_price: Number(post.token_price ?? 0),
      force_blur: Boolean(post.force_blur)
    });
    setEditingItems([]);
    setLoadingItems(true);
    setFeedback('');
    setErrorMsg('');

    try {
      const { data, error } = await supabase
        .from('album_items')
        .select('*')
        .eq('post_id', post.id)
        .order('sort_order', { ascending: true });

      if (!error && Array.isArray(data)) {
        if (data.length > 0) {
          setEditingItems(data);
        } else if (post.media_url) {
          setEditingItems([
            {
              id: `single_${post.id}`,
              post_id: post.id,
              media_url: post.media_url,
              sort_order: 0,
              included_in_full_album: true
            }
          ]);
        }
      }
    } finally {
      setLoadingItems(false);
    }
  };

  const handleSelectAlbumToEdit = (postId: string) => {
    setSelectedAlbumId(postId);
    if (!postId) {
      setEditingPost(null);
      return;
    }
    const found = posts.find((p) => p.id === postId);
    if (found) {
      openPostEditor(found);
    }
  };

  const handleEditUploadMore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editingPost || !e.target.files || e.target.files.length === 0) return;

    setUploading(true);
    setErrorMsg('');
    try {
      const urls = await uploadFilesToStorage(e.target.files);
      if (urls.length > 0) {
        const startOrder = editingItems.length;
        const newItems: AlbumItemRecord[] = urls.map((url, idx) => ({
          id: `temp_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          post_id: editingPost.id,
          media_url: url,
          sort_order: startOrder + idx,
          included_in_full_album: true
        }));
        setEditingItems((prev) => [...prev, ...newItems]);
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const moveEditingItem = (index: number, direction: 'up' | 'down') => {
    setEditingItems((prev) => {
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy.map((item, idx) => ({ ...item, sort_order: idx }));
    });
  };

  const toggleEditingItemFullAlbum = (itemId: string) => {
    setEditingItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, included_in_full_album: !item.included_in_full_album } : item
      )
    );
  };

  const removeEditingItem = (itemId: string) => {
    setEditingItems((prev) =>
      prev
        .filter((item) => item.id !== itemId)
        .map((item, idx) => ({ ...item, sort_order: idx }))
    );
  };

  const handleSaveEditedPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost || !supabase) return;

    setSavingEdit(true);
    setFeedback('');
    setErrorMsg('');

    try {
      const nextCover = editingItems[0]?.media_url || editingPost.media_url;
      const parsedPrice = Math.max(0, Number(editingPost.album_price) || 0);
      const parsedTokens = Math.max(0, Number(editingPost.token_price) || 0);
      const cleanTitle = editingPost.title.trim() || 'Publicação';

      const { error: updateErr } = await supabase
        .from('posts')
        .update({
          title: cleanTitle,
          album_name: cleanTitle,
          description: editingPost.description || '',
          media_url: nextCover,
          is_album: editingPost.is_album,
          album_price: parsedPrice,
          token_price: parsedTokens,
          is_vip: editingPost.is_vip,
          is_secret: editingPost.is_secret,
          force_blur: Boolean(editingPost.force_blur),
          is_published: editingPost.is_published
        })
        .eq('id', editingPost.id);

      if (updateErr) {
        setErrorMsg(`Erro ao salvar alterações: ${updateErr.message}`);
        return;
      }

      if (editingItems.length > 0) {
        await supabase.from('album_items').delete().eq('post_id', editingPost.id);
        const rows = editingItems.map((item, idx) => ({
          post_id: editingPost.id,
          media_url: item.media_url,
          sort_order: idx,
          included_in_full_album: item.included_in_full_album
        }));
        const { error: itemsErr } = await supabase.from('album_items').insert(rows);
        if (itemsErr) {
          setErrorMsg(`Post atualizado, mas erro ao reordenar fotos: ${itemsErr.message}`);
          return;
        }
      }

      setFeedback('Alterações do álbum/post salvas com sucesso!');
      setEditingPost(null);
      await fetchPosts();
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!supabase) return;
    setErrorMsg('');
    const { error } = await supabase.from('posts').delete().eq('id', postId);
    if (!error) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      if (editingPost?.id === postId) {
        setEditingPost(null);
      }
      if (selectedAlbumId === postId) {
        setSelectedAlbumId('');
      }
      setFeedback('Publicação apagada do feed.');
    } else {
      setErrorMsg(`Erro ao apagar: ${error.message}`);
    }
  };

  const formatDuration = (startedAt: string) => {
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
    const mins = Math.floor(diffSec / 60);
    const secs = diffSec % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

  const projectToMap = (
    lat: number | null | undefined,
    lon: number | null | undefined,
    idx: number
  ) => {
    if (typeof lat === 'number' && typeof lon === 'number') {
      const x = ((lon + 180) / 360) * 100;
      const y = ((90 - lat) / 180) * 100;
      return { x: Math.min(92, Math.max(8, x)), y: Math.min(86, Math.max(14, y)) };
    }
    const angle = (idx * 137.5) % 360;
    const rad = (angle * Math.PI) / 180;
    return {
      x: 50 + Math.cos(rad) * 26,
      y: 48 + Math.sin(rad) * 20
    };
  };

  const filteredPosts = posts.filter((p) => {
    if (filterMode === 'albums') return Boolean(p.is_album);
    if (filterMode === 'stories') return Boolean(p.is_story);
    if (filterMode === 'vip') return Boolean(p.is_vip);
    if (filterMode === 'secret') return Boolean(p.is_secret);
    if (filterMode === 'blur') return Boolean(p.force_blur || p.is_vip || p.is_secret);
    return true;
  });

  const filteredMembers = members.filter((m) => {
    if (memberFilter === 'vip' && m.role !== 'vip') return false;
    if (memberFilter === 'free' && m.role === 'vip') return false;
    if (memberFilter === 'blocked' && !m.is_blocked) return false;
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (m.email || '').toLowerCase().includes(q) ||
      (m.full_name || '').toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q)
    );
  });

  const vipMembersCount = members.filter((m) => m.role === 'vip').length;
  const blockedMembersCount = members.filter((m) => m.is_blocked).length;
  const totalTokensCirculation = members.reduce(
    (acc, m) => acc + (Number(m.tokens_balance) || 0),
    0
  );
  const publishedPostsCount = posts.filter((p) => p.is_published !== false).length;
  const activeOnlineCount = liveSessions.length > 0 ? liveSessions.length : 1;

  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center p-4">
        <form
          onSubmit={handleUnlock}
          className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 max-w-sm w-full shadow-2xl"
        >
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-lg font-black text-pink-400">
              {isModelInviteMode ? '✨ Acesso de Modelo' : '⚙️ Admin VIP'}
            </h1>
            <Link href="/" className="text-xs text-neutral-400 hover:text-white">
              ← Feed
            </Link>
          </div>
          {isModelInviteMode && (
            <div className="mb-3 bg-pink-500/10 border border-pink-500/30 rounded-2xl p-3 text-[11px] text-pink-200">
              Área de modelos e criadoras: informe o PIN de acesso para entrar direto no painel e
              gerenciar posts, stories, álbuns e transmissões ao vivo.
            </div>
          )}
          <p className="text-xs text-neutral-400 mb-4">
            Digite seu PIN para abrir o painel de controle.
          </p>
          <input
            type="password"
            placeholder="PIN de acesso"
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white mb-3 focus:outline-none focus:border-pink-500"
          />
          {authError && <p className="text-xs text-red-400 mb-3 font-semibold">{authError}</p>}
          <button
            type="submit"
            className="w-full py-3 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black hover:opacity-90 transition"
          >
            Entrar no Painel
          </button>
        </form>
      </div>
    );
  }

  const currentItem = MENU_ITEMS.find((m) => m.id === activeTab) || MENU_ITEMS[0];
  const effectivePreviewTokens = Math.max(
    tokenSettings.min_tokens_purchase,
    Number(previewTokensQty) || tokenSettings.min_tokens_purchase
  );
  const previewBonusTokens = Math.floor(
    (effectivePreviewTokens * (Number(tokenSettings.bonus_percent) || 0)) / 100
  );
  const previewTotalBrl = effectivePreviewTokens * (Number(tokenSettings.unit_price_brl) || 0);

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-neutral-950 border-b md:border-b-0 md:border-r border-neutral-800 p-4 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center justify-between md:block mb-5">
            <div>
              <span className="text-base font-black bg-gradient-to-r from-pink-500 to-purple-500 bg-clip-text text-transparent">
                {siteSettings.brand_name || 'DIDIFOTOS ADMIN'}
              </span>
              <p className="text-[11px] text-neutral-500">Painel Principal • {asaasConfig.spaceId}</p>
            </div>
            <Link
              href="/"
              className="text-xs bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 px-3 py-1.5 rounded-xl font-bold text-neutral-200 inline-block md:mt-3"
            >
              ← Ver Feed
            </Link>
          </div>

          <nav className="flex md:flex-col gap-1.5 overflow-x-auto pb-2 md:pb-0">
            {MENU_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setFeedback('');
                    setErrorMsg('');
                  }}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition text-left ${
                    active
                      ? 'bg-gradient-to-r from-pink-600/25 to-purple-600/25 text-white border border-pink-500/40'
                      : 'text-neutral-400 hover:text-white hover:bg-neutral-900'
                  }`}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:block text-[11px] text-neutral-500 border-t border-neutral-900 pt-3">
          Next.js • Supabase • Asaas
        </div>
      </aside>

      <main className="flex-1 p-4 md:p-8 max-w-5xl">
        <div className="mb-6">
          <h1 className="text-xl font-black">
            {currentItem.icon} {currentItem.label}
          </h1>
          <p className="text-xs text-neutral-400 mt-1">{currentItem.desc}</p>
        </div>

        {feedback && (
          <div className="mb-4 text-xs font-semibold text-green-400 bg-green-500/10 border border-green-500/30 rounded-2xl p-3.5">
            {feedback}
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 text-xs font-semibold text-red-400 bg-red-500/10 border border-red-500/30 rounded-2xl p-3.5">
            {errorMsg}
          </div>
        )}

        {activeTab === 'integrations' && (
          <div className="space-y-6">
            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-black text-green-400">
                  🏦 Como Funciona Sem Complicar o Supabase
                </h2>
                <span
                  className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
                    asaasConfig.connected
                      ? 'bg-green-500/20 text-green-300 border border-green-500/30'
                      : 'bg-yellow-500/15 text-yellow-300 border border-yellow-500/30'
                  }`}
                >
                  {asaasConfig.connected ? 'ASAAS VINCULADO' : 'PENDENTE CONEXÃO ASAAS'}
                </span>
              </div>
              <p className="text-xs text-neutral-300 leading-relaxed">
                Cada nova modelo ou cliente ganha um <strong>novo ID de espaço</strong> dentro da
                estrutura já existente — <strong>não precisa abrir conta nova no Supabase</strong>.
                Para concluir o cadastro e receber o valor dos tokens, basta conectar ou informar os
                dados da conta <strong>Asaas</strong>.
              </p>
            </div>

            <form
              onSubmit={handleSaveAsaasConfig}
              className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4"
            >
              <h3 className="text-sm font-black text-white">
                Configurar Conta Asaas para Receber Tokens
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-purple-300 mb-1">
                    ID do Espaço / Modelo (gerado sem conta extra no Supabase)
                  </label>
                  <input
                    type="text"
                    value={asaasConfig.spaceId}
                    onChange={(e) =>
                      setAsaasConfig((prev) => ({ ...prev, spaceId: e.target.value }))
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-cyan-300 mb-1">
                    Ambiente Asaas
                  </label>
                  <select
                    value={asaasConfig.environment}
                    onChange={(e) =>
                      setAsaasConfig((prev) => ({
                        ...prev,
                        environment: e.target.value as 'sandbox' | 'production'
                      }))
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  >
                    <option value="production">Produção (recebimentos reais)</option>
                    <option value="sandbox">Sandbox (testes)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-green-400 mb-1">
                    Chave Pix / Identificador de Recebimento Asaas
                  </label>
                  <input
                    type="text"
                    placeholder="E-mail, CPF/CNPJ, celular ou chave aleatória"
                    value={asaasConfig.pixKey}
                    onChange={(e) =>
                      setAsaasConfig((prev) => ({ ...prev, pixKey: e.target.value }))
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-yellow-400 mb-1">
                    Wallet ID / ID da Conta Asaas (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: wal_xxxxxxxxxxxx"
                    value={asaasConfig.walletId}
                    onChange={(e) =>
                      setAsaasConfig((prev) => ({ ...prev, walletId: e.target.value }))
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Chave de API / Token Asaas{' '}
                  {asaasConfig.apiKeyHint ? `(salva: ${asaasConfig.apiKeyHint})` : ''}
                </label>
                <input
                  type="password"
                  placeholder="Cole a API Key do Asaas para marcar este espaço como conectado"
                  value={asaasApiKeyInput}
                  onChange={(e) => setAsaasApiKeyInput(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
                <p className="text-[11px] text-neutral-500 mt-1">
                  Dica: por segurança de produção, mantenha a chave principal do servidor também nas
                  variáveis de ambiente da Vercel (`/api/create-pix`).
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleTestAsaasPix}
                  disabled={testingAsaas}
                  className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-700 rounded-xl text-xs font-bold"
                >
                  {testingAsaas ? 'Testando...' : '⚡ Testar Conexão Pix Asaas'}
                </button>

                <button
                  type="submit"
                  disabled={savingAsaas}
                  className="px-5 py-2.5 bg-gradient-to-r from-green-600 to-emerald-600 rounded-xl text-xs font-black"
                >
                  {savingAsaas ? 'Salvando...' : 'Salvar e Concluir Asaas'}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'live' && (
          <form
            onSubmit={handleSaveLiveSettings}
            className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-red-400">
                  📡 Abrir Live pelo App & Exibir no Feed
                </h2>
                <p className="text-xs text-neutral-400">
                  Ligue sua câmera/microfone direto no aplicativo ou informe um link de sala/embed e
                  ative a exibição no feed.
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleCameraStream}
                className={`px-4 py-2 rounded-xl text-xs font-black border transition ${
                  cameraActive
                    ? 'bg-red-600/20 border-red-500 text-red-300'
                    : 'bg-pink-600/20 border-pink-500 text-pink-300 hover:bg-pink-600/30'
                }`}
              >
                {cameraActive ? '⏹ Desligar Câmera do App' : '🎥 Abrir Câmera no App'}
              </button>
            </div>

            {cameraError && (
              <div className="text-xs font-semibold text-red-400 bg-red-500/10 border border-red-500/30 rounded-2xl p-3">
                {cameraError}
              </div>
            )}

            {cameraActive && (
              <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-green-400">● Câmera ativa no dispositivo</span>
                  <span className="text-neutral-400">
                    Marque &quot;Transmissão AO VIVO ativada no Feed&quot; e salve abaixo
                  </span>
                </div>
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full max-h-72 rounded-xl bg-black object-cover"
                />
              </div>
            )}

            <div className="flex flex-wrap gap-6 text-xs font-bold">
              <label className="flex items-center gap-2 text-green-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={liveSettings.is_live}
                  onChange={(e) =>
                    setLiveSettings((prev) => ({ ...prev, is_live: e.target.checked }))
                  }
                  className="accent-green-500"
                />
                Transmissão AO VIVO ativada no Feed
              </label>

              <label className="flex items-center gap-2 text-pink-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={liveSettings.vip_only}
                  onChange={(e) =>
                    setLiveSettings((prev) => ({ ...prev, vip_only: e.target.checked }))
                  }
                  className="accent-pink-500"
                />
                Live exclusiva para membros VIP
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Título da Live
                </label>
                <input
                  type="text"
                  value={liveSettings.title}
                  onChange={(e) =>
                    setLiveSettings((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Link da Transmissão / Sala / Embed (opcional)
                </label>
                <input
                  type="text"
                  placeholder="https://..."
                  value={liveSettings.stream_url}
                  onChange={(e) =>
                    setLiveSettings((prev) => ({ ...prev, stream_url: e.target.value }))
                  }
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingLive}
                className="px-5 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black hover:opacity-90 transition disabled:opacity-50"
              >
                {savingLive ? 'Salvando...' : 'Salvar e Mostrar no Feed'}
              </button>
            </div>
          </form>
        )}

        {activeTab === 'gifts' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddGift}
              className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4"
            >
              <h2 className="text-base font-black text-yellow-400">🎁 Novo Presente / Mimo</h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Nome do Presente
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Urso VIP"
                    value={giftName}
                    onChange={(e) => setGiftName(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Ícone / Emoji
                  </label>
                  <input
                    type="text"
                    value={giftIcon}
                    onChange={(e) => setGiftIcon(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-yellow-400 mb-1">
                    Custo em Tokens
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={giftCost}
                    onChange={(e) => setGiftCost(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingGift}
                  className="px-5 py-2.5 bg-gradient-to-r from-yellow-500 to-amber-600 text-black rounded-xl text-xs font-black"
                >
                  {savingGift ? 'Salvando...' : '+ Adicionar Presente'}
                </button>
              </div>
            </form>

            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-3">
              <h3 className="text-sm font-black text-white">Catálogo Ativo de Presentes</h3>
              {gifts.map((gift) => (
                <div
                  key={gift.id}
                  className="flex flex-wrap items-center justify-between gap-3 bg-neutral-950 border border-neutral-800 rounded-2xl p-3.5"
                >
                  <div className="flex items-center gap-2.5 text-xs font-bold">
                    <span className="text-lg">{gift.icon}</span>
                    <span className="text-white">{gift.name}</span>
                    <span className="text-yellow-400">{gift.token_cost} tokens</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full ${
                        gift.active
                          ? 'bg-green-500/15 text-green-300'
                          : 'bg-neutral-800 text-neutral-400'
                      }`}
                    >
                      {gift.active ? 'ATIVO' : 'PAUSADO'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleGiftActive(gift)}
                      className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 rounded-xl text-xs font-bold"
                    >
                      {gift.active ? 'Pausar' : 'Ativar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGift(gift.id)}
                      className="px-3 py-1.5 bg-red-500/15 hover:bg-red-500/25 text-red-400 rounded-xl text-xs font-bold"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleGeneratePixTest}
              className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4"
            >
              <h3 className="text-sm font-black text-green-400">
                ⚡ Gerador Rápido Pix Asaas (Teste / Cobrança)
              </h3>
              <p className="text-xs text-neutral-400">
                E-mail de referência configurado:{' '}
                <strong className="text-white">
                  {notifSettings.notify_email || DEFAULT_NOTIFY_EMAIL}
                </strong>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Descrição da Cobrança
                  </label>
                  <input
                    type="text"
                    value={pixTestTitle}
                    onChange={(e) => setPixTestTitle(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-green-400 mb-1">
                    Valor (R$)
                  </label>
                  <input
                    type="text"
                    value={pixTestValue}
                    onChange={(e) => setPixTestValue(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={generatingPixTest}
                className="px-4 py-2.5 bg-green-600 hover:bg-green-500 rounded-xl text-xs font-black"
              >
                {generatingPixTest ? 'Gerando Pix...' : 'Gerar Cobrança Pix Asaas'}
              </button>

              {pixTestResult && (
                <div className="bg-neutral-950 border border-green-500/30 rounded-2xl p-4 space-y-2 text-xs">
                  {pixTestResult.invoiceUrl && (
                    <a
                      href={pixTestResult.invoiceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-green-400 underline font-bold block"
                    >
                      Abrir fatura no Asaas ↗
                    </a>
                  )}
                  {pixTestResult.payload && (
                    <input
                      type="text"
                      readOnly
                      value={pixTestResult.payload}
                      className="w-full bg-neutral-900 border border-neutral-800 rounded-xl p-2 text-[11px] text-neutral-300"
                    />
                  )}
                </div>
              )}
            </form>

            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-3">
              <h3 className="text-sm font-black text-white">
                Histórico Recente de Mimos ({giftOrders.length})
              </h3>
              {giftOrders.length === 0 ? (
                <p className="text-xs text-neutral-400">Nenhum presente enviado ainda.</p>
              ) : (
                giftOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-neutral-950 border border-neutral-800 rounded-2xl p-3 text-xs"
                  >
                    <span>
                      {ord.gift_icon} <strong>{ord.gift_name}</strong> enviado por{' '}
                      <span className="text-pink-400">{ord.sender_name}</span>
                    </span>
                    <span className="text-yellow-400 font-bold">{ord.tokens_spent} tokens</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveNotifSettings}
              className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4"
            >
              <h2 className="text-base font-black text-pink-400">
                ✉️ E-mail Principal & Avisos de Pagamentos
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    E-mail Principal para Notificações & Asaas
                  </label>
                  <input
                    type="email"
                    value={notifSettings.notify_email}
                    onChange={(e) =>
                      setNotifSettings((prev) => ({ ...prev, notify_email: e.target.value }))
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Nome do Remetente
                  </label>
                  <input
                    type="text"
                    value={notifSettings.sender_name}
                    onChange={(e) =>
                      setNotifSettings((prev) => ({ ...prev, sender_name: e.target.value }))
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 text-xs font-bold">
                <label className="flex items-center gap-2 text-pink-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifSettings.notify_vip_purchase}
                    onChange={(e) =>
                      setNotifSettings((prev) => ({
                        ...prev,
                        notify_vip_purchase: e.target.checked
                      }))
                    }
                    className="accent-pink-500"
                  />
                  Avisar compras VIP
                </label>

                <label className="flex items-center gap-2 text-yellow-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifSettings.notify_token_purchase}
                    onChange={(e) =>
                      setNotifSettings((prev) => ({
                        ...prev,
                        notify_token_purchase: e.target.checked
                      }))
                    }
                    className="accent-yellow-500"
                  />
                  Avisar recargas de tokens Pix
                </label>

                <label className="flex items-center gap-2 text-purple-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifSettings.notify_gifts}
                    onChange={(e) =>
                      setNotifSettings((prev) => ({ ...prev, notify_gifts: e.target.checked }))
                    }
                    className="accent-purple-500"
                  />
                  Avisar presentes / mimos
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSendTestEmail}
                  disabled={sendingTestEmail}
                  className="px-4 py-2.5 bg-neutral-800 hover:bg-neutral-700 rounded-xl text-xs font-bold"
                >
                  {sendingTestEmail ? 'Enviando teste...' : '📨 Testar Notificação por E-mail'}
                </button>

                <button
                  type="submit"
                  disabled={savingNotif}
                  className="px-5 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black"
                >
                  {savingNotif ? 'Salvando...' : 'Salvar Preferências'}
                </button>
              </div>
            </form>

            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-3">
              <h3 className="text-sm font-black text-white">Registro de Notificações</h3>
              {notifLogs.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  Nenhuma notificação registrada ainda. Clique em Testar Notificação por E-mail para
                  testar.
                </p>
              ) : (
                notifLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-neutral-950 border border-neutral-800 rounded-2xl p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">{log.subject}</p>
                      <p className="text-[11px] text-neutral-400">
                        Para: {log.recipient_email} • Evento: {log.event_type}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold bg-neutral-800 text-cyan-300 px-2.5 py-1 rounded-full">
                      {log.delivery_status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between bg-neutral-900 border border-neutral-800 rounded-2xl p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-green-400">
                <span className="w-2.5 h-2.5 rounded-full bg-green-400 inline-block animate-pulse" />
                <span>
                  Painel Operacional Ativo • {activeOnlineCount} sessão(ões) online agora
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  fetchPosts();
                  fetchMembersAndStats();
                }}
                className="text-xs text-neutral-300 hover:text-white bg-neutral-950 border border-neutral-800 px-3 py-1.5 rounded-xl font-bold"
              >
                ↻ Atualizar Métricas
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5">
                <p className="text-[11px] font-bold text-neutral-400">Publicações Ativas</p>
                <p className="text-2xl font-black text-white mt-1">
                  {publishedPostsCount}{' '}
                  <span className="text-xs font-semibold text-neutral-500">/ {posts.length}</span>
                </p>
                <p className="text-[11px] text-purple-400 mt-1">
                  {posts.filter((p) => p.is_vip).length} VIP •{' '}
                  {posts.filter((p) => p.is_secret).length} Secretas
                </p>
              </div>

              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5">
                <p className="text-[11px] font-bold text-neutral-400">Membros & VIPs</p>
                <p className="text-2xl font-black text-pink-400 mt-1">
                  {vipMembersCount}{' '}
                  <span className="text-xs font-semibold text-neutral-400">
                    VIP de {members.length}
                  </span>
                </p>
                <p className="text-[11px] text-red-400 mt-1">
                  {blockedMembersCount} bloqueado(s)
                </p>
              </div>

              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5">
                <p className="text-[11px] font-bold text-neutral-400">Tokens em Circulação</p>
                <p className="text-2xl font-black text-yellow-400 mt-1">
                  {totalTokensCirculation}
                </p>
                <p className="text-[11px] text-neutral-400 mt-1">
                  Base: R$ {Number(tokenSettings.unit_price_brl || 0).toFixed(2).replace('.', ',')}/token
                </p>
              </div>

              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5">
                <p className="text-[11px] font-bold text-neutral-400">Engajamento no Feed</p>
                <p className="text-2xl font-black text-cyan-400 mt-1">
                  {likesTotalCount + commentsTotalCount}
                </p>
                <p className="text-[11px] text-neutral-400 mt-1">
                  {likesTotalCount} curtidas • {commentsTotalCount} comentários
                </p>
              </div>
            </div>

            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-white">
                    🌐 Globo Ao Vivo & Tempo na Página
                  </h2>
                  <p className="text-xs text-neutral-400">
                    Origem aproximada, página atual e tempo de permanência de quem está navegando
                  </p>
                </div>
                <span className="text-xs font-bold text-green-400 bg-green-500/10 border border-green-500/30 px-3 py-1 rounded-full">
                  {liveSessions.length} sessão(ões) rastreada(s)
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="relative h-56 rounded-2xl bg-neutral-950 border border-neutral-800 overflow-hidden flex items-center justify-center">
                  <svg viewBox="0 0 200 100" className="w-full h-full opacity-50">
                    <ellipse
                      cx="100"
                      cy="50"
                      rx="92"
                      ry="44"
                      fill="none"
                      stroke="#52525b"
                      strokeWidth="0.9"
                    />
                    <line x1="8" y1="50" x2="192" y2="50" stroke="#27272a" strokeWidth="0.6" />
                    <line x1="100" y1="6" x2="100" y2="94" stroke="#27272a" strokeWidth="0.6" />
                    <ellipse
                      cx="100"
                      cy="50"
                      rx="56"
                      ry="44"
                      fill="none"
                      stroke="#27272a"
                      strokeWidth="0.5"
                    />
                    <ellipse
                      cx="100"
                      cy="50"
                      rx="26"
                      ry="44"
                      fill="none"
                      stroke="#27272a"
                      strokeWidth="0.5"
                    />
                  </svg>

                  {liveSessions.map((sess, idx) => {
                    const pt = projectToMap(sess.latitude, sess.longitude, idx);
                    return (
                      <div
                        key={sess.session_id}
                        style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                        title={`${sess.visitor_label} • ${sess.city || 'Local'} • ${formatDuration(
                          sess.started_at
                        )}`}
                        className="absolute -translate-x-1/2 -translate-y-1/2"
                      >
                        <span className="block w-3 h-3 rounded-full bg-pink-500 ring-4 ring-pink-500/30 animate-pulse" />
                      </div>
                    );
                  })}
                </div>

                <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-3 space-y-2 max-h-56 overflow-y-auto">
                  {liveSessions.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-8 text-center">
                      Nenhuma sessão ativa registrada ainda. Abra o feed em outra aba e aguarde alguns
                      segundos.
                    </p>
                  ) : (
                    liveSessions.map((sess) => (
                      <div
                        key={sess.session_id}
                        className="flex items-center justify-between gap-2 bg-neutral-900/90 border border-neutral-800 rounded-xl px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">
                            📍 {sess.city || 'Localização'}
                            {sess.country ? ` (${sess.country})` : ''}
                          </p>
                          <p className="text-[11px] text-neutral-400 truncate">
                            {sess.visitor_label} • Página: {sess.page_path}
                          </p>
                        </div>
                        <span className="text-[11px] font-black text-cyan-400 shrink-0">
                          ⏱ {formatDuration(sess.started_at)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black text-white">Ações Rápidas de Gestão</h2>
                <p className="text-xs text-neutral-400">
                  Acesse direto a gestão de membros, layout, live ou criação de álbuns/stories.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('live')}
                  className="px-3.5 py-2 bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 rounded-xl text-xs font-bold"
                >
                  📡 Abrir Live
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('members')}
                  className="px-3.5 py-2 bg-neutral-800 hover:bg-neutral-700 rounded-xl text-xs font-bold"
                >
                  👥 Gerenciar Membros
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('layout')}
                  className="px-3.5 py-2 bg-neutral-800 hover:bg-neutral-700 rounded-xl text-xs font-bold"
                >
                  🎨 Editar Layout
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('posts')}
                  className="px-3.5 py-2 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black"
                >
                  ➕ Novo Post / Story
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div className="space-y-6">
            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <input
                  type="text"
                  placeholder="Buscar membro por e-mail, nome ou ID..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  className="flex-1 bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={fetchMembersAndStats}
                  className="text-xs text-neutral-300 hover:text-white bg-neutral-950 border border-neutral-800 px-3.5 py-2.5 rounded-xl font-bold shrink-0"
                >
                  ↻ Atualizar Membros
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `Todos (${members.length})` },
                  { id: 'vip', label: `VIP (${vipMembersCount})` },
                  { id: 'free', label: `Free (${members.length - vipMembersCount})` },
                  { id: 'blocked', label: `Bloqueados (${blockedMembersCount})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMemberFilter(f.id as 'all' | 'vip' | 'free' | 'blocked')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                      memberFilter === f.id
                        ? 'bg-pink-600 text-white'
                        : 'bg-neutral-950 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingMembers ? (
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 text-xs text-neutral-400">
                Carregando membros...
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 text-xs text-neutral-400">
                Nenhum membro encontrado para esse filtro.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredMembers.map((member) => {
                  const draftTokens = tokenAdjustMap[member.id] ?? member.tokens_balance;
                  return (
                    <div
                      key={member.id}
                      className="bg-neutral-900 border border-neutral-800 rounded-3xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-black text-white truncate">
                            {member.email || member.full_name || member.id}
                          </span>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                              member.role === 'vip'
                                ? 'bg-pink-500/20 text-pink-300 border border-pink-500/30'
                                : 'bg-neutral-800 text-neutral-300'
                            }`}
                          >
                            {member.role === 'vip' ? '👑 VIP' : 'FREE'}
                          </span>
                          {member.is_blocked && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                              🚫 BLOQUEADO
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-0.5 truncate">
                          ID: {member.id} • Saldo atual: {member.tokens_balance} tokens
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleMemberRole(member)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-600/20 hover:bg-purple-600/30 text-purple-200 border border-purple-500/30"
                        >
                          {member.role === 'vip' ? 'Tornar Free' : 'Ativar VIP'}
                        </button>

                        <div className="flex items-center gap-1 bg-neutral-950 border border-neutral-800 rounded-xl p-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveMemberTokens(
                                member,
                                Math.max(0, member.tokens_balance - 10)
                              )
                            }
                            className="px-2 py-1 text-xs font-bold text-neutral-300 hover:text-white bg-neutral-900 rounded-lg"
                          >
                            -10
                          </button>
                          <input
                            type="number"
                            min="0"
                            value={draftTokens}
                            onChange={(e) =>
                              setTokenAdjustMap((prev) => ({
                                ...prev,
                                [member.id]: Number(e.target.value)
                              }))
                            }
                            className="w-16 bg-neutral-900 border border-neutral-800 rounded-lg px-2 py-1 text-xs font-bold text-yellow-400 text-center"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveMemberTokens(member, member.tokens_balance + 10)
                            }
                            className="px-2 py-1 text-xs font-bold text-yellow-300 hover:text-yellow-200 bg-neutral-900 rounded-lg"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveMemberTokens(member)}
                            className="px-2.5 py-1 text-xs font-black bg-yellow-500 text-black rounded-lg"
                          >
                            Salvar
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleMemberBlocked(member)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            member.is_blocked
                              ? 'bg-green-600/20 hover:bg-green-600/30 text-green-300 border-green-500/30'
                              : 'bg-red-500/15 hover:bg-red-500/25 text-red-300 border-red-500/30'
                          }`}
                        >
                          {member.is_blocked ? 'Desbloquear' : 'Bloquear'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'posts' && (
          <form
            onSubmit={handleSavePost}
            className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4"
          >
            <h2 className="text-base font-black">Novo Post, Álbum ou Story</h2>

            <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2.5 text-xs font-black text-pink-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isStory}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsStory(checked);
                    if (checked) {
                      setIsAlbum(false);
                    }
                  }}
                  className="accent-pink-500"
                />
                <span>⚡ Publicar como Story (exibido nos destaques/avatar do feed)</span>
              </label>
              <span className="text-[11px] text-neutral-400">
                Stories também aceitam valor em R$/tokens e blur abaixo
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  {isStory ? 'Título / Rótulo do Story' : 'Título do Post / Álbum'}
                </label>
                <input
                  type="text"
                  placeholder={isStory ? 'Ex: Bastidores do Dia' : 'Ex: Ensaio Completo Praia'}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Descrição / Legenda
                </label>
                <input
                  type="text"
                  placeholder="Detalhes, cobrança ou prévia..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-green-400 mb-1">
                  {isStory ? 'Valor para Cobrar no Story (R$)' : 'Valor do Álbum Completo (R$)'}
                </label>
                <input
                  type="text"
                  value={albumPrice}
                  onChange={(e) => setAlbumPrice(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-yellow-400 mb-1">
                  {isStory
                    ? 'Custo em Tokens para Desbloquear Story'
                    : 'Custo em Tokens (desbloqueio / foto secreta)'}
                </label>
                <input
                  type="number"
                  value={tokenPrice}
                  onChange={(e) => setTokenPrice(e.target.value)}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="bg-neutral-950 border border-dashed border-neutral-700 rounded-2xl p-4">
              <label className="block text-xs font-bold text-pink-400 mb-2">
                📱💻 Enviar Fotos / Vídeos do PC ou Celular (até {MAX_FILE_SIZE_MB}MB por arquivo)
              </label>
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handleCreateUpload}
                disabled={uploading}
                className="block w-full text-xs text-neutral-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-pink-600 file:text-white hover:file:bg-pink-500 cursor-pointer"
              />
              {uploading && (
                <p className="text-xs text-yellow-400 mt-2">Enviando mídia para o Storage...</p>
              )}
            </div>

            {albumPhotos.length > 0 && (
              <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-black text-white">
                  ↕️ Sequência ({albumPhotos.length} mídias) — defina ordem, capa e álbum completo
                </p>
                {albumPhotos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-neutral-900 border border-neutral-800 rounded-xl p-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[11px] font-black text-neutral-400 w-5">
                        #{idx + 1}
                      </span>
                      <img
                        src={photo.media_url}
                        alt={`Mídia ${idx + 1}`}
                        className="w-12 h-12 rounded-lg object-cover shrink-0"
                      />
                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                        <label className="flex items-center gap-1.5 text-neutral-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={photo.included_in_full_album}
                            onChange={() => toggleDraftInclude(photo.id)}
                            className="accent-pink-500"
                          />
                          Álbum completo
                        </label>
                        <button
                          type="button"
                          onClick={() => setCoverUrl(photo.media_url)}
                          className={`px-2 py-0.5 rounded-md border text-[10px] ${
                            coverUrl === photo.media_url
                              ? 'bg-pink-600/25 border-pink-500 text-pink-300'
                              : 'bg-neutral-800 border-neutral-700 text-neutral-400'
                          }`}
                        >
                          {coverUrl === photo.media_url ? '★ Capa' : 'Definir Capa'}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveDraftPhoto(idx, 'up')}
                        disabled={idx === 0}
                        className="px-2 py-1 text-xs bg-neutral-800 hover:bg-neutral-700 disabled:opacity-30 rounded-lg"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveDraftPhoto(idx, 'down')}
                        disabled={idx === albumPhotos.length - 1}
                        className="px-2 py-1 text-xs bg-neutral-800 hover:bg-neutral-700 disabled:opacity-30 rounded-lg"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDraftPhoto(photo.id)}
                        className="px-2 py-1 text-xs bg-red-500/15 text-red-400 hover:bg-red-500/25 rounded-lg"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-4 pt-1 text-xs font-bold">
              {!isStory && (
                <label className="flex items-center gap-2 text-purple-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAlbum}
                    onChange={(e) => setIsAlbum(e.target.checked)}
                    className="accent-purple-500"
                  />
                  Álbum Completo
                </label>
              )}
              <label className="flex items-center gap-2 text-pink-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isVip}
                  onChange={(e) => setIsVip(e.target.checked)}
                  className="accent-pink-500"
                />
                Conteúdo VIP
              </label>
              <label className="flex items-center gap-2 text-yellow-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSecret}
                  onChange={(e) => setIsSecret(e.target.checked)}
                  className="accent-yellow-500"
                />
                Foto Secreta
              </label>
              <label className="flex items-center gap-2 text-cyan-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={forceBlur}
                  onChange={(e) => setForceBlur(e.target.checked)}
                  className="accent-cyan-500"
                />
                Aplicar Blur / Desfoque
              </label>
              <label className="flex items-center gap-2 text-green-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="accent-green-500"
                />
                Publicado no Feed
              </label>
            </div>

            <button
              type="submit"
              disabled={saving || uploading}
              className="w-full py-3 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black hover:opacity-90 transition disabled:opacity-50"
            >
              {saving ? 'Salvando...' : isStory ? 'Publicar Story' : 'Publicar no Feed'}
            </button>
          </form>
        )}

        {activeTab === 'feed_manager' && (
          <div className="space-y-6">
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-black text-pink-400 mb-1.5">
                    🎯 Escolher Álbum, Story ou Post para Editar
                  </label>
                  <select
                    value={selectedAlbumId}
                    onChange={(e) => handleSelectAlbumToEdit(e.target.value)}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-pink-500"
                  >
                    <option value="">Selecione um item na lista...</option>
                    {posts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.is_story ? '⚡ Story' : p.is_album ? '📁 Álbum' : '🖼️ Post'} —{' '}
                        {p.title} (R$ {Number(p.album_price || 0).toFixed(2).replace('.', ',')} •{' '}
                        {p.token_price || 0} tokens)
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={fetchPosts}
                  className="text-xs text-neutral-300 hover:text-white bg-neutral-950 border border-neutral-800 px-3.5 py-2.5 rounded-xl font-bold self-start sm:self-end"
                >
                  ↻ Atualizar Lista
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'albums', label: 'Álbuns' },
                  { id: 'stories', label: 'Stories' },
                  { id: 'vip', label: 'VIP' },
                  { id: 'secret', label: 'Secretas' },
                  { id: 'blur', label: 'Com Blur' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() =>
                      setFilterMode(
                        f.id as 'all' | 'albums' | 'stories' | 'vip' | 'secret' | 'blur'
                      )
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                      filterMode === f.id
                        ? 'bg-pink-600 text-white'
                        : 'bg-neutral-950 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {editingPost && (
              <form
                onSubmit={handleSaveEditedPost}
                className="bg-neutral-900 border-2 border-pink-500/40 rounded-3xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-black text-pink-400">
                    ✏️ Editando: {editingPost.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPost(null);
                      setSelectedAlbumId('');
                    }}
                    className="text-xs text-neutral-400 hover:text-white font-bold"
                  >
                    Fechar editor ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-neutral-300 mb-1">Título</label>
                    <input
                      type="text"
                      value={editingPost.title}
                      onChange={(e) =>
                        setEditingPost((prev) => (prev ? { ...prev, title: e.target.value } : null))
                      }
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-neutral-300 mb-1">
                      Descrição
                    </label>
                    <input
                      type="text"
                      value={editingPost.description || ''}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, description: e.target.value } : null
                        )
                      }
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-green-400 mb-1">
                      Valor Cobrado (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingPost.album_price}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, album_price: Number(e.target.value) } : null
                        )
                      }
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-yellow-400 mb-1">
                      Custo em Tokens
                    </label>
                    <input
                      type="number"
                      value={editingPost.token_price}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, token_price: Number(e.target.value) } : null
                        )
                      }
                      className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-xs font-bold">
                  <label className="flex items-center gap-1.5 text-cyan-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingPost.force_blur)}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, force_blur: e.target.checked } : null
                        )
                      }
                      className="accent-cyan-500"
                    />
                    Deixar com Blur
                  </label>
                  <label className="flex items-center gap-1.5 text-purple-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingPost.is_album}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, is_album: e.target.checked } : null
                        )
                      }
                      className="accent-purple-500"
                    />
                    Álbum Completo
                  </label>
                  <label className="flex items-center gap-1.5 text-pink-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingPost.is_vip}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, is_vip: e.target.checked } : null
                        )
                      }
                      className="accent-pink-500"
                    />
                    VIP
                  </label>
                  <label className="flex items-center gap-1.5 text-yellow-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingPost.is_secret}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, is_secret: e.target.checked } : null
                        )
                      }
                      className="accent-yellow-500"
                    />
                    Foto Secreta
                  </label>
                  <label className="flex items-center gap-1.5 text-green-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingPost.is_published}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, is_published: e.target.checked } : null
                        )
                      }
                      className="accent-green-500"
                    />
                    Publicado
                  </label>
                </div>

                <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-white">
                      Mídias Vinculadas ({editingItems.length})
                    </span>
                    <label className="text-xs bg-pink-600 hover:bg-pink-500 text-white font-bold px-3 py-1.5 rounded-xl cursor-pointer">
                      + Adicionar do PC/Celular
                      <input
                        type="file"
                        accept="image/*,video/*"
                        multiple
                        onChange={handleEditUploadMore}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {loadingItems ? (
                    <p className="text-xs text-neutral-400">Carregando fotos...</p>
                  ) : (
                    editingItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-neutral-900 border border-neutral-800 rounded-xl p-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-[11px] font-black text-neutral-400 w-5">
                            #{idx + 1}
                          </span>
                          <img
                            src={item.media_url}
                            alt={`Item ${idx + 1}`}
                            className="w-11 h-11 rounded-lg object-cover"
                          />
                          <label className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.included_in_full_album}
                              onChange={() => toggleEditingItemFullAlbum(item.id)}
                              className="accent-pink-500"
                            />
                            No Álbum Completo
                          </label>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveEditingItem(idx, 'up')}
                            disabled={idx === 0}
                            className="px-2 py-1 text-xs bg-neutral-800 disabled:opacity-30 rounded-lg"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => moveEditingItem(idx, 'down')}
                            disabled={idx === editingItems.length - 1}
                            className="px-2 py-1 text-xs bg-neutral-800 disabled:opacity-30 rounded-lg"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => removeEditingItem(item.id)}
                            className="px-2 py-1 text-xs bg-red-500/15 text-red-400 rounded-lg"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPost(null);
                      setSelectedAlbumId('');
                    }}
                    className="px-4 py-2.5 bg-neutral-800 rounded-xl text-xs font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit || uploading}
                    className="px-5 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black disabled:opacity-50"
                  >
                    {savingEdit ? 'Salvando...' : 'Salvar Alterações'}
                  </button>
                </div>
              </form>
            )}

            {loadingPosts ? (
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 text-xs text-neutral-400">
                Carregando publicações do feed...
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 text-xs text-neutral-400">
                Nenhuma publicação encontrada nesse filtro.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredPosts.map((post) => {
                  const hasBlur = Boolean(post.force_blur || post.is_vip || post.is_secret);
                  return (
                    <div
                      key={post.id}
                      className="bg-neutral-900 border border-neutral-800 rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={post.media_url}
                          alt={post.title}
                          className={`w-16 h-16 rounded-2xl object-cover shrink-0 transition ${
                            hasBlur ? 'blur-sm brightness-75' : ''
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-black text-white truncate">{post.title}</p>
                          <p className="text-xs text-neutral-400 mt-0.5">
                            R$ {Number(post.album_price || 0).toFixed(2).replace('.', ',')} •{' '}
                            {post.token_price || 0} tokens
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {post.is_story && (
                              <span className="text-[10px] font-bold bg-pink-500/20 text-pink-200 px-2 py-0.5 rounded-full">
                                STORY
                              </span>
                            )}
                            {post.is_album && (
                              <span className="text-[10px] font-bold bg-purple-500/15 text-purple-300 px-2 py-0.5 rounded-full">
                                ÁLBUM
                              </span>
                            )}
                            {post.is_vip && (
                              <span className="text-[10px] font-bold bg-pink-500/15 text-pink-300 px-2 py-0.5 rounded-full">
                                VIP
                              </span>
                            )}
                            {post.is_secret && (
                              <span className="text-[10px] font-bold bg-yellow-500/15 text-yellow-300 px-2 py-0.5 rounded-full">
                                SECRETA
                              </span>
                            )}
                            {post.force_blur && (
                              <span className="text-[10px] font-bold bg-cyan-500/15 text-cyan-300 px-2 py-0.5 rounded-full">
                                BLUR ATIVO
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                post.is_published
                                  ? 'bg-green-500/15 text-green-300'
                                  : 'bg-neutral-800 text-neutral-400'
                              }`}
                            >
                              {post.is_published ? 'PUBLICADO' : 'OCULTO'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleQuickToggleField(post, 'force_blur')}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                            post.force_blur
                              ? 'bg-cyan-600/25 border-cyan-500 text-cyan-200'
                              : 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
                          }`}
                        >
                          {post.force_blur ? 'Blur: Ligado' : 'Deixar Blur'}
                        </button>

                        <button
                          type="button"
                          onClick={() => openPostEditor(post)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-neutral-800 hover:bg-neutral-700 text-white transition"
                        >
                          Editar
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeletePost(post.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-500/15 hover:bg-red-500/25 text-red-400 transition"
                        >
                          Apagar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'layout' && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveSiteAndVipSettings}
              className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-black text-pink-400">
                  🎨 Identidade, Avatar, Stories & Demos
                </h2>
                <button
                  type="button"
                  onClick={fetchTokenAndSiteConfig}
                  className="text-xs text-neutral-300 hover:text-white bg-neutral-950 border border-neutral-800 px-3 py-1.5 rounded-xl font-bold"
                >
                  ↻ Recarregar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Nome do Site (Topo)
                  </label>
                  <input
                    type="text"
                    value={siteSettings.brand_name}
                    onChange={(e) =>
                      setSiteSettings((prev) => ({ ...prev, brand_name: e.target.value }))
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1">
                    Nome do Criador no Feed
                  </label>
                  <input
                    type="text"
                    value={siteSettings.creator_handle}
                    onChange={(e) =>
                      setSiteSettings((prev) => ({ ...prev, creator_handle: e.target.value }))
                    }
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">
                  Bio / Subtítulo Padrão do Feed
                </label>
                <input
                  type="text"
                  value={siteSettings.bio_text}
                  onChange={(e) =>
                    setSiteSettings((prev) => ({ ...prev, bio_text: e.target.value }))
                  }
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3">
                <label className="block text-xs font-black text-white">
                  🖼️ Foto de Avatar do Criador no Feed
                </label>
                <div className="flex flex-wrap items-center gap-4">
                  <img
                    src={siteSettings.avatar_url || DEFAULT_SITE_SETTINGS.avatar_url}
                    alt="Prévia Avatar"
                    className="w-16 h-16 rounded-full object-cover border-2 border-pink-500/50 shrink-0"
                  />
                  <div className="flex-1 min-w-[220px] space-y-2">
                    <input
                      type="text"
                      placeholder="URL da foto de avatar ou envie do dispositivo..."
                      value={siteSettings.avatar_url}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({ ...prev, avatar_url: e.target.value }))
                      }
                      className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <label className="inline-flex items-center gap-2 text-xs bg-pink-600 hover:bg-pink-500 text-white font-bold px-3 py-1.5 rounded-xl cursor-pointer">
                      <span>📤 Enviar Avatar do PC/Celular</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        disabled={uploading}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-black text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={siteSettings.show_stories}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({ ...prev, show_stories: e.target.checked }))
                      }
                      className="accent-pink-500"
                    />
                    Exibir barra de Stories / Destaques no topo do Feed
                  </label>

                  <button
                    type="button"
                    onClick={handleAddStory}
                    className="text-xs bg-neutral-800 hover:bg-neutral-700 text-white font-bold px-3 py-1.5 rounded-xl"
                  >
                    + Adicionar Destaque
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(siteSettings.stories_json || DEFAULT_STORIES).map((story, idx) => (
                    <div
                      key={story.id || idx}
                      className="bg-neutral-900 border border-neutral-800 rounded-2xl p-3 flex items-center gap-3"
                    >
                      <img
                        src={story.image}
                        alt={story.label}
                        className="w-12 h-12 rounded-full object-cover shrink-0 border border-pink-500/40"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <input
                          type="text"
                          value={story.label}
                          onChange={(e) =>
                            setSiteSettings((prev) => {
                              const next = [...prev.stories_json];
                              next[idx] = { ...next[idx], label: e.target.value };
                              return { ...prev, stories_json: next };
                            })
                          }
                          className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] text-pink-400 hover:text-pink-300 font-bold cursor-pointer">
                            Trocar foto
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleStoryImageUpload(idx, e)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveStory(idx)}
                            className="text-[11px] text-red-400 hover:text-red-300 font-bold"
                          >
                            Remover
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <label className="flex items-center gap-2 text-xs font-black text-yellow-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={siteSettings.show_demo_posts}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({ ...prev, show_demo_posts: e.target.checked }))
                      }
                      className="accent-yellow-500"
                    />
                    Exibir fotos de demonstração (demo) quando o banco estiver vazio
                  </label>
                  <p className="text-[11px] text-neutral-400 mt-1">
                    Deixe desmarcado para que apenas suas publicações reais apareçam no feed.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('feed_manager')}
                  className="text-xs bg-neutral-800 hover:bg-neutral-700 text-white font-bold px-3.5 py-2 rounded-xl"
                >
                  Gerenciar / Apagar Posts Reais →
                </button>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSiteSettings || uploading}
                  className="px-5 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black hover:opacity-90 transition disabled:opacity-50"
                >
                  {savingSiteSettings ? 'Salvando...' : 'Salvar Layout & Visual'}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'tokens' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between bg-neutral-900 border border-neutral-800 rounded-2xl p-3.5">
              <span className="text-xs font-bold text-neutral-300">
                Controle de valor da Área VIP, identidade do feed, tokens e popup de compra
              </span>
              <button
                type="button"
                onClick={fetchTokenAndSiteConfig}
                className="text-xs text-neutral-300 hover:text-white bg-neutral-950 border border-neutral-800 px-3 py-1.5 rounded-xl font-bold"
              >
                ↻ Recarregar
              </button>
            </div>

            {loadingTokens ? (
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 text-xs text-neutral-400">
                Carregando configurações VIP, tokens e pacotes...
              </div>
            ) : (
              <>
                <form
                  onSubmit={handleSaveSiteAndVipSettings}
                  className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4"
                >
                  <h2 className="text-base font-black text-pink-400">
                    👑 Área VIP & Identidade do Site
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-pink-400 mb-1">
                        Valor da Área VIP (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={siteSettings.vip_price_brl}
                        onChange={(e) =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            vip_price_brl: Number(e.target.value)
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-purple-400 mb-1">
                        Duração do VIP (dias)
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={siteSettings.vip_duration_days}
                        onChange={(e) =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            vip_duration_days: Number(e.target.value)
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-green-400 mb-1">
                        Texto / Selo da Área VIP
                      </label>
                      <input
                        type="text"
                        value={siteSettings.vip_badge_text}
                        onChange={(e) =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            vip_badge_text: e.target.value
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-neutral-300 mb-1">
                        Nome do Site / Topo
                      </label>
                      <input
                        type="text"
                        value={siteSettings.brand_name}
                        onChange={(e) =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            brand_name: e.target.value
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-neutral-300 mb-1">
                        Nome no Feed / Criador
                      </label>
                      <input
                        type="text"
                        value={siteSettings.creator_handle}
                        onChange={(e) =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            creator_handle: e.target.value
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-neutral-300 mb-1">
                        Bio / Descrição do Perfil no Feed
                      </label>
                      <input
                        type="text"
                        value={siteSettings.bio_text}
                        onChange={(e) =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            bio_text: e.target.value
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-neutral-300 mb-1">
                        Chamada / Benefícios da Área VIP
                      </label>
                      <input
                        type="text"
                        value={siteSettings.vip_description}
                        onChange={(e) =>
                          setSiteSettings((prev) => ({
                            ...prev,
                            vip_description: e.target.value
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSiteSettings}
                      className="px-5 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black hover:opacity-90 transition disabled:opacity-50"
                    >
                      {savingSiteSettings ? 'Salvando...' : 'Salvar Área VIP & Site'}
                    </button>
                  </div>
                </form>

                <form
                  onSubmit={handleSaveTokenSettings}
                  className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4"
                >
                  <h2 className="text-base font-black text-yellow-400">
                    ⚙️ Regras de Tokens & Popup de Compra
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-green-400 mb-1">
                        Valor Base por Token (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={tokenSettings.unit_price_brl}
                        onChange={(e) =>
                          setTokenSettings((prev) => ({
                            ...prev,
                            unit_price_brl: Number(e.target.value)
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-yellow-400 mb-1">
                        Compra Mínima (Tokens)
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={tokenSettings.min_tokens_purchase}
                        onChange={(e) =>
                          setTokenSettings((prev) => ({
                            ...prev,
                            min_tokens_purchase: Number(e.target.value)
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-pink-400 mb-1">
                        Tokens Iniciais (Cadastro)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={tokenSettings.welcome_tokens}
                        onChange={(e) =>
                          setTokenSettings((prev) => ({
                            ...prev,
                            welcome_tokens: Number(e.target.value)
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-cyan-400 mb-1">
                        Bônus em Recarga (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="200"
                        value={tokenSettings.bonus_percent}
                        onChange={(e) =>
                          setTokenSettings((prev) => ({
                            ...prev,
                            bonus_percent: Number(e.target.value)
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-neutral-300 mb-1">
                        Título do Popup de Compra
                      </label>
                      <input
                        type="text"
                        value={tokenSettings.popup_title}
                        onChange={(e) =>
                          setTokenSettings((prev) => ({
                            ...prev,
                            popup_title: e.target.value
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-neutral-300 mb-1">
                        Subtítulo / Mensagem do Popup
                      </label>
                      <input
                        type="text"
                        value={tokenSettings.popup_subtitle}
                        onChange={(e) =>
                          setTokenSettings((prev) => ({
                            ...prev,
                            popup_subtitle: e.target.value
                          }))
                        }
                        className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-bold text-neutral-200 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={tokenSettings.allow_custom_amount}
                      onChange={(e) =>
                        setTokenSettings((prev) => ({
                          ...prev,
                          allow_custom_amount: e.target.checked
                        }))
                      }
                      className="accent-yellow-500"
                    />
                    Permitir que o usuário digite uma quantidade avulsa (respeitando a compra mínima)
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingTokenSettings}
                      className="px-5 py-2.5 bg-gradient-to-r from-yellow-500 to-amber-600 text-black rounded-xl text-xs font-black hover:opacity-90 transition disabled:opacity-50"
                    >
                      {savingTokenSettings ? 'Salvando...' : 'Salvar Regras de Tokens'}
                    </button>
                  </div>
                </form>

                <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-5">
                  <h2 className="text-base font-black text-pink-400">
                    📦 Pacotes de Tokens no Popup
                  </h2>

                  <form
                    onSubmit={editingPackage ? handleSaveEditedPackage : handleCreatePackage}
                    className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white">
                        {editingPackage
                          ? `Editando pacote: ${editingPackage.label}`
                          : '+ Novo Pacote de Tokens'}
                      </span>
                      {editingPackage && (
                        <button
                          type="button"
                          onClick={() => setEditingPackage(null)}
                          className="text-xs text-neutral-400 hover:text-white font-bold"
                        >
                          Cancelar edição ✕
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-400 mb-1">
                          Nome do Pacote
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: Turbo"
                          value={editingPackage ? editingPackage.label : pkgLabel}
                          onChange={(e) =>
                            editingPackage
                              ? setEditingPackage({ ...editingPackage, label: e.target.value })
                              : setPkgLabel(e.target.value)
                          }
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-yellow-400 mb-1">
                          Quantidade de Tokens
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={editingPackage ? editingPackage.tokens_amount : pkgTokens}
                          onChange={(e) =>
                            editingPackage
                              ? setEditingPackage({
                                  ...editingPackage,
                                  tokens_amount: Number(e.target.value)
                                })
                              : setPkgTokens(e.target.value)
                          }
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-green-400 mb-1">
                          Preço do Pacote (R$)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={editingPackage ? editingPackage.price_brl : pkgPrice}
                          onChange={(e) =>
                            editingPackage
                              ? setEditingPackage({
                                  ...editingPackage,
                                  price_brl: Number(e.target.value)
                                })
                              : setPkgPrice(e.target.value)
                          }
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-purple-400 mb-1">
                          Selo / Etiqueta (opcional)
                        </label>
                        <input
                          type="text"
                          placeholder="Ex: Mais vendido"
                          value={editingPackage ? editingPackage.badge || '' : pkgBadge}
                          onChange={(e) =>
                            editingPackage
                              ? setEditingPackage({ ...editingPackage, badge: e.target.value })
                              : setPkgBadge(e.target.value)
                          }
                          className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-4 text-xs font-bold">
                        <label className="flex items-center gap-1.5 text-pink-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editingPackage ? editingPackage.is_popular : pkgPopular}
                            onChange={(e) =>
                              editingPackage
                                ? setEditingPackage({
                                    ...editingPackage,
                                    is_popular: e.target.checked
                                  })
                                : setPkgPopular(e.target.checked)
                            }
                            className="accent-pink-500"
                          />
                          Destaque / Popular
                        </label>

                        <label className="flex items-center gap-1.5 text-green-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editingPackage ? editingPackage.active : pkgActive}
                            onChange={(e) =>
                              editingPackage
                                ? setEditingPackage({ ...editingPackage, active: e.target.checked })
                                : setPkgActive(e.target.checked)
                            }
                            className="accent-green-500"
                          />
                          Ativo no Popup
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={savingPackage}
                        className="px-4 py-2 bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl text-xs font-black hover:opacity-90 transition disabled:opacity-50"
                      >
                        {savingPackage
                          ? 'Salvando...'
                          : editingPackage
                            ? 'Salvar Pacote'
                            : '+ Adicionar Pacote'}
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2.5">
                    {tokenPackages.length === 0 ? (
                      <p className="text-xs text-neutral-400">
                        Nenhum pacote cadastrado ainda. Adicione o primeiro acima.
                      </p>
                    ) : (
                      tokenPackages.map((pkg) => {
                        const bonus = Math.floor(
                          (Number(pkg.tokens_amount) * (Number(tokenSettings.bonus_percent) || 0)) /
                            100
                        );
                        return (
                          <div
                            key={pkg.id}
                            className="flex flex-wrap items-center justify-between gap-3 bg-neutral-950 border border-neutral-800 rounded-2xl p-3.5"
                          >
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-black text-white">{pkg.label}</span>
                                <span className="text-xs font-bold text-yellow-400">
                                  {pkg.tokens_amount} tokens
                                  {bonus > 0 ? ` (+${bonus} bônus)` : ''}
                                </span>
                                <span className="text-xs font-bold text-green-400">
                                  R$ {Number(pkg.price_brl || 0).toFixed(2).replace('.', ',')}
                                </span>
                                {pkg.badge && (
                                  <span className="text-[10px] font-bold bg-pink-500/15 text-pink-300 px-2 py-0.5 rounded-full">
                                    {pkg.badge}
                                  </span>
                                )}
                                {pkg.is_popular && (
                                  <span className="text-[10px] font-bold bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full">
                                    DESTAQUE
                                  </span>
                                )}
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    pkg.active
                                      ? 'bg-green-500/15 text-green-300'
                                      : 'bg-neutral-800 text-neutral-400'
                                  }`}
                                >
                                  {pkg.active ? 'ATIVO' : 'PAUSADO'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleTogglePackageActive(pkg)}
                                className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white"
                              >
                                {pkg.active ? 'Pausar' : 'Ativar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPackage(pkg)}
                                className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-neutral-800 hover:bg-neutral-700 text-white"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePackage(pkg.id)}
                                className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-red-500/15 hover:bg-red-500/25 text-red-400"
                              >
                                Excluir
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-black text-white">
                        👁️ Prévia do Popup de Compra & Área VIP
                      </h2>
                      <p className="text-xs text-neutral-400">
                        Área VIP configurada em R${' '}
                        {Number(siteSettings.vip_price_brl || 0).toFixed(2).replace('.', ',')} por{' '}
                        {siteSettings.vip_duration_days} dias
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-yellow-400 bg-yellow-500/10 border border-yellow-500/25 px-3 py-1 rounded-full">
                      Mínimo: {tokenSettings.min_tokens_purchase} tokens
                    </span>
                  </div>

                  <div className="bg-neutral-950 border border-neutral-800 rounded-3xl p-5 max-w-xl space-y-4">
                    <div>
                      <h3 className="text-base font-black text-white">
                        {tokenSettings.popup_title}
                      </h3>
                      <p className="text-xs text-neutral-400 mt-1">
                        {tokenSettings.popup_subtitle}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {tokenPackages
                        .filter((p) => p.active)
                        .map((pkg) => {
                          const pkgBonus = Math.floor(
                            (Number(pkg.tokens_amount) * (Number(tokenSettings.bonus_percent) || 0)) /
                              100
                          );
                          return (
                            <button
                              key={pkg.id}
                              type="button"
                              onClick={() => setPreviewTokensQty(pkg.tokens_amount)}
                              className={`text-left rounded-2xl p-3 border transition ${
                                pkg.is_popular
                                  ? 'bg-pink-600/15 border-pink-500/60'
                                  : 'bg-neutral-900 border-neutral-800 hover:border-neutral-700'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-black text-white">
                                  {pkg.label}
                                </span>
                                {pkg.badge && (
                                  <span className="text-[9px] font-bold bg-pink-600 text-white px-1.5 py-0.5 rounded-full">
                                    {pkg.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-sm font-black text-yellow-400 mt-1">
                                {pkg.tokens_amount} tokens
                              </p>
                              {pkgBonus > 0 && (
                                <p className="text-[10px] font-bold text-cyan-400">
                                  +{pkgBonus} tokens bônus
                                </p>
                              )}
                              <p className="text-xs font-bold text-green-400 mt-1">
                                R$ {Number(pkg.price_brl || 0).toFixed(2).replace('.', ',')}
                              </p>
                            </button>
                          );
                        })}
                    </div>

                    {tokenSettings.allow_custom_amount && (
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-900 border border-neutral-800 rounded-2xl p-3">
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-bold text-neutral-300">
                            Quantidade:
                          </label>
                          <input
                            type="number"
                            min={tokenSettings.min_tokens_purchase}
                            value={effectivePreviewTokens}
                            onChange={(e) => setPreviewTokensQty(Number(e.target.value))}
                            className="w-24 bg-neutral-950 border border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white"
                          />
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-black text-green-400">
                            Total: R$ {previewTotalBrl.toFixed(2).replace('.', ',')}
                          </p>
                          <p className="text-[11px] font-bold text-yellow-400">
                            Recebe: {effectivePreviewTokens + previewBonusTokens} tokens
                            {previewBonusTokens > 0 ? ` (${previewBonusTokens} bônus)` : ''}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
