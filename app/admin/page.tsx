'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/utils/supabase/client';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Ban,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  Gift,
  GripVertical,
  Heart,
  Image as ImageIcon,
  Layout,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Mic,
  MicOff,
  Package,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  UserCheck,
  Users,
  Video,
  VideoOff,
  Wallet,
  X
} from 'lucide-react';

type AdminTab =
  | 'overview'
  | 'create'
  | 'media'
  | 'layout'
  | 'monetization'
  | 'members'
  | 'live'
  | 'gifts'
  | 'notifications'
  | 'payments';

type MediaFilter = 'all' | 'albums' | 'stories' | 'vip' | 'secret' | 'blur';

interface AlbumItemRow {
  id: string;
  post_id: string;
  media_url: string;
  sort_order: number;
  included_in_full_album: boolean;
  is_blurred?: boolean;
  blur_from_here?: boolean;
  created_at?: string;
}

interface PostRow {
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

interface ProfileRow {
  id: string;
  email?: string | null;
  full_name?: string | null;
  role?: string | null;
  tokens_balance?: number | null;
  vip_until?: string | null;
  is_blocked?: boolean | null;
  last_seen_at?: string | null;
  created_at?: string | null;
}

interface TokenPackageRow {
  id: string;
  label: string;
  tokens_amount: number;
  price_brl: number;
  badge?: string | null;
  is_popular?: boolean | null;
  active?: boolean | null;
  sort_order?: number | null;
}

interface GiftRow {
  id: string;
  name: string;
  icon: string;
  token_cost: number;
  active?: boolean | null;
}

interface GiftOrderRow {
  id: string;
  gift_id?: string | null;
  gift_name: string;
  gift_icon: string;
  tokens_spent: number;
  sender_name: string;
  sender_email?: string | null;
  created_at?: string | null;
}

interface LiveSessionRow {
  session_id: string;
  user_id?: string | null;
  visitor_label?: string | null;
  role?: string | null;
  page_path?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  last_seen_at?: string | null;
}

interface PaymentNotificationRow {
  id: string;
  event_type: string;
  recipient_email: string;
  subject: string;
  details?: string | null;
  delivery_status?: string | null;
  created_at?: string | null;
}

interface ProcessedPaymentRow {
  id: number;
  event_id: string;
  payment_id?: string | null;
  event_type: string;
  purchase_type?: string | null;
  tokens_credited?: number | null;
  target_email?: string | null;
  created_at?: string | null;
}

interface StoryDraftItem {
  id: string;
  title: string;
  media_url: string;
  media_type: 'image' | 'video';
  is_highlight?: boolean;
  highlight_label?: string;
}

const DEFAULT_MODEL_PIN =
  process.env.NEXT_PUBLIC_MODEL_PIN || 'didifotos2026';

function isVideoUrl(url: string) {
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(String(url || '').trim());
}

function formatDateTimePt(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR');
}

function formatMoneyBrl(val: number | string | null | undefined) {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return 'R$ 0,00';
  return num.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

export default function AdminDashboardPage() {
  const supabase = useMemo(() => createClient(), []);

  // Autenticação por PIN de Modelo / Criadora
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);

  // Navegação e filtros
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Dados principais do banco
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [albumItemsMap, setAlbumItemsMap] = useState<
    Record<string, AlbumItemRow[]>
  >({});
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [tokenPackages, setTokenPackages] = useState<TokenPackageRow[]>([]);
  const [gifts, setGifts] = useState<GiftRow[]>([]);
  const [giftOrders, setGiftOrders] = useState<GiftOrderRow[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveSessionRow[]>([]);
  const [notifications, setNotifications] = useState<PaymentNotificationRow[]>(
    []
  );
  const [processedPayments, setProcessedPayments] = useState<
    ProcessedPaymentRow[]
  >([]);

  // Configurações do site, tokens, live e notificações
  const [siteSettings, setSiteSettings] = useState({
    brand_name: 'DIDIFOTOS VIP',
    creator_handle: '@didifotos',
    bio_text: 'Conteúdo exclusivo, álbuns completos e transmissões ao vivo.',
    avatar_url: '',
    vip_price_brl: 29.9,
    vip_duration_days: 30,
    vip_badge_text: 'VIP',
    vip_description: 'Acesso completo aos conteúdos exclusivos e vantagens VIP.',
    show_demo_posts: false,
    show_stories: true,
    stories_json: [] as StoryDraftItem[]
  });

  const [tokenSettings, setTokenSettings] = useState({
    unit_price_brl: 1.5,
    min_tokens_purchase: 10,
    welcome_tokens: 10,
    bonus_percent: 0,
    popup_title: 'Recarregar Tokens',
    popup_subtitle: 'Use tokens para presentes, mimos e conteúdos exclusivos.',
    allow_custom_amount: true
  });

  const [liveSettings, setLiveSettings] = useState({
    is_live: false,
    title: 'Live Exclusiva com Membros',
    stream_url: '',
    vip_only: false
  });

  const [notificationSettings, setNotificationSettings] = useState({
    notify_email: 'diegopixcaixa01@gmail.com',
    sender_name: 'Didifotos VIP',
    notify_vip_purchase: true,
    notify_token_purchase: true,
    notify_gifts: true
  });

  // Criar novo post / álbum / story
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newMediaUrl, setNewMediaUrl] = useState('');
  const [newMediaType, setNewMediaType] = useState<'image' | 'video'>('image');
  const [newAlbumName, setNewAlbumName] = useState('Geral');
  const [newIsAlbum, setNewIsAlbum] = useState(false);
  const [newAlbumPrice, setNewAlbumPrice] = useState('39.90');
  const [newTokenPrice, setNewTokenPrice] = useState('0');
  const [newIsVip, setNewIsVip] = useState(false);
  const [newIsSecret, setNewIsSecret] = useState(false);
  const [newIsStory, setNewIsStory] = useState(false);
  const [newForceBlur, setNewForceBlur] = useState(false);
  const [newIsPublished, setNewIsPublished] = useState(true);
  const [newExtraUrlsText, setNewExtraUrlsText] = useState('');
  const [creatingPost, setCreatingPost] = useState(false);

  // Edição de post / álbum selecionado
  const [selectedPostId, setSelectedPostId] = useState<string>('');
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editAlbumPrice, setEditAlbumPrice] = useState('0');
  const [editTokenPrice, setEditTokenPrice] = useState('0');
  const [editIsAlbum, setEditIsAlbum] = useState(false);
  const [editIsVip, setEditIsVip] = useState(false);
  const [editIsSecret, setEditIsSecret] = useState(false);
  const [editIsStory, setEditIsStory] = useState(false);
  const [editForceBlur, setEditForceBlur] = useState(false);
  const [editIsPublished, setEditIsPublished] = useState(true);
  const [editAlbumItems, setEditAlbumItems] = useState<AlbumItemRow[]>([]);
  const [addMediaUrlInput, setAddMediaUrlInput] = useState('');
  const [savingPost, setSavingPost] = useState(false);

  // Estado de Drag-and-Drop (mouse) nas mídias do álbum
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);

  // Novo pacote de tokens e novo presente
  const [pkgLabel, setPkgLabel] = useState('');
  const [pkgTokens, setPkgTokens] = useState('25');
  const [pkgPrice, setPkgPrice] = useState('35.00');
  const [pkgBadge, setPkgBadge] = useState('');
  const [pkgPopular, setPkgPopular] = useState(false);

  const [giftName, setGiftName] = useState('');
  const [giftIcon, setGiftIcon] = useState('🎁');
  const [giftCost, setGiftCost] = useState('10');

  // Story rápido
  const [storyTitle, setStoryTitle] = useState('');
  const [storyUrl, setStoryUrl] = useState('');
  const [storyHighlight, setStoryHighlight] = useState(true);
  const [storyHighlightLabel, setStoryHighlightLabel] = useState('Destaque');

  // Câmera local no painel da live
  const [cameraActive, setCameraActive] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Notificação manual de teste
  const [testSubject, setTestSubject] = useState(
    'Teste de Notificação — Didifotos VIP'
  );
  const [testDetails, setTestDetails] = useState(
    'Verificação manual disparada pelo painel administrativo.'
  );
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  const showToast = useCallback(
    (type: 'success' | 'error', text: string) => {
      setToastMsg({ type, text });
      setTimeout(() => {
        setToastMsg((prev) => (prev?.text === text ? null : prev));
      }, 4500);
    },
    []
  );

  // Restaura sessão PIN do sessionStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = window.sessionStorage.getItem('didifotos_model_pin_ok');
    if (saved === '1') {
      setIsUnlocked(true);
    }
  }, []);

  const stopLocalCamera = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopLocalCamera();
    };
  }, [stopLocalCamera]);

  const loadAllAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [
        postsRes,
        itemsRes,
        profilesRes,
        siteRes,
        tokenCfgRes,
        pkgRes,
        liveRes,
        notifCfgRes,
        giftsRes,
        ordersRes,
        sessionsRes,
        notifsRes,
        paymentsRes
      ] = await Promise.all([
        supabase
          .from('posts')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('album_items')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
        supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('token_settings').select('*').eq('id', 1).maybeSingle(),
        supabase
          .from('token_packages')
          .select('*')
          .order('sort_order', { ascending: true }),
        supabase.from('live_settings').select('*').eq('id', 1).maybeSingle(),
        supabase
          .from('notification_settings')
          .select('*')
          .eq('id', 1)
          .maybeSingle(),
        supabase.from('gifts').select('*').order('created_at', { ascending: false }),
        supabase
          .from('gift_orders')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('live_sessions')
          .select('*')
          .order('last_seen_at', { ascending: false })
          .limit(50),
        supabase
          .from('payment_notifications')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('processed_payments')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50)
      ]);

      const loadedPosts: PostRow[] = postsRes.data || [];
      setPosts(loadedPosts);

      const groupedItems: Record<string, AlbumItemRow[]> = {};
      for (const row of itemsRes.data || []) {
        const pid = String(row.post_id);
        if (!groupedItems[pid]) groupedItems[pid] = [];
        groupedItems[pid].push({
          id: row.id,
          post_id: row.post_id,
          media_url: row.media_url,
          sort_order: Number(row.sort_order ?? 0),
          included_in_full_album:
            row.included_in_full_album === undefined
              ? true
              : Boolean(row.included_in_full_album),
          is_blurred: Boolean(row.is_blurred),
          blur_from_here: Boolean(row.blur_from_here),
          created_at: row.created_at
        });
      }
      setAlbumItemsMap(groupedItems);

      setProfiles(profilesRes.data || []);
      setTokenPackages(pkgRes.data || []);
      setGifts(giftsRes.data || []);
      setGiftOrders(ordersRes.data || []);
      setLiveSessions(sessionsRes.data || []);
      setNotifications(notifsRes.data || []);
      setProcessedPayments(paymentsRes.data || []);

      if (siteRes.data) {
        const parsedStories = Array.isArray(siteRes.data.stories_json)
          ? siteRes.data.stories_json
          : [];
        setSiteSettings({
          brand_name: siteRes.data.brand_name || 'DIDIFOTOS VIP',
          creator_handle: siteRes.data.creator_handle || '@didifotos',
          bio_text:
            siteRes.data.bio_text ||
            'Conteúdo exclusivo, álbuns completos e transmissões ao vivo.',
          avatar_url: siteRes.data.avatar_url || '',
          vip_price_brl: Number(siteRes.data.vip_price_brl ?? 29.9),
          vip_duration_days: Number(siteRes.data.vip_duration_days ?? 30),
          vip_badge_text: siteRes.data.vip_badge_text || 'VIP',
          vip_description:
            siteRes.data.vip_description ||
            'Acesso completo aos conteúdos exclusivos e vantagens VIP.',
          show_demo_posts: Boolean(siteRes.data.show_demo_posts),
          show_stories:
            siteRes.data.show_stories === undefined
              ? true
              : Boolean(siteRes.data.show_stories),
          stories_json: parsedStories
        });
      }

      if (tokenCfgRes.data) {
        setTokenSettings({
          unit_price_brl: Number(tokenCfgRes.data.unit_price_brl ?? 1.5),
          min_tokens_purchase: Number(
            tokenCfgRes.data.min_tokens_purchase ?? 10
          ),
          welcome_tokens: Number(tokenCfgRes.data.welcome_tokens ?? 10),
          bonus_percent: Number(tokenCfgRes.data.bonus_percent ?? 0),
          popup_title: tokenCfgRes.data.popup_title || 'Recarregar Tokens',
          popup_subtitle:
            tokenCfgRes.data.popup_subtitle ||
            'Use tokens para presentes, mimos e conteúdos exclusivos.',
          allow_custom_amount:
            tokenCfgRes.data.allow_custom_amount === undefined
              ? true
              : Boolean(tokenCfgRes.data.allow_custom_amount)
        });
      }

      if (liveRes.data) {
        setLiveSettings({
          is_live: Boolean(liveRes.data.is_live),
          title: liveRes.data.title || 'Live Exclusiva com Membros',
          stream_url: liveRes.data.stream_url || '',
          vip_only: Boolean(liveRes.data.vip_only)
        });
      }

      if (notifCfgRes.data) {
        setNotificationSettings({
          notify_email:
            notifCfgRes.data.notify_email || 'diegopixcaixa01@gmail.com',
          sender_name: notifCfgRes.data.sender_name || 'Didifotos VIP',
          notify_vip_purchase:
            notifCfgRes.data.notify_vip_purchase === undefined
              ? true
              : Boolean(notifCfgRes.data.notify_vip_purchase),
          notify_token_purchase:
            notifCfgRes.data.notify_token_purchase === undefined
              ? true
              : Boolean(notifCfgRes.data.notify_token_purchase),
          notify_gifts:
            notifCfgRes.data.notify_gifts === undefined
              ? true
              : Boolean(notifCfgRes.data.notify_gifts)
        });
      }

      // Seleciona o primeiro post/álbum caso nenhum esteja selecionado
      if (loadedPosts.length > 0 && !selectedPostId) {
        const firstPost = loadedPosts[0];
        setSelectedPostId(firstPost.id);
        setEditTitle(firstPost.title || '');
        setEditDescription(firstPost.description || '');
        setEditAlbumPrice(String(firstPost.album_price ?? 0));
        setEditTokenPrice(String(firstPost.token_price ?? 0));
        setEditIsAlbum(Boolean(firstPost.is_album));
        setEditIsVip(Boolean(firstPost.is_vip));
        setEditIsSecret(Boolean(firstPost.is_secret));
        setEditIsStory(Boolean(firstPost.is_story));
        setEditForceBlur(Boolean(firstPost.force_blur));
        setEditIsPublished(
          firstPost.is_published === undefined
            ? true
            : Boolean(firstPost.is_published)
        );
        setEditAlbumItems(groupedItems[firstPost.id] || []);
      }
    } catch (err: any) {
      showToast(
        'error',
        err?.message || 'Erro ao carregar dados do painel administrativo.'
      );
    } finally {
      setLoadingData(false);
    }
  }, [selectedPostId, showToast, supabase]);

  useEffect(() => {
    if (isUnlocked) {
      loadAllAdminData();
    }
  }, [isUnlocked, loadAllAdminData]);

  // Sincroniza o editor quando o usuário escolhe outro post/álbum no dropdown
  const selectPostForEditing = useCallback(
    (postId: string) => {
      setSelectedPostId(postId);
      const found = posts.find((p) => p.id === postId);
      if (!found) {
        setEditAlbumItems([]);
        return;
      }
      setEditTitle(found.title || '');
      setEditDescription(found.description || '');
      setEditAlbumPrice(String(found.album_price ?? 0));
      setEditTokenPrice(String(found.token_price ?? 0));
      setEditIsAlbum(Boolean(found.is_album));
      setEditIsVip(Boolean(found.is_vip));
      setEditIsSecret(Boolean(found.is_secret));
      setEditIsStory(Boolean(found.is_story));
      setEditForceBlur(Boolean(found.force_blur));
      setEditIsPublished(
        found.is_published === undefined ? true : Boolean(found.is_published)
      );
      setEditAlbumItems(albumItemsMap[found.id] || []);
    },
    [albumItemsMap, posts]
  );

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === DEFAULT_MODEL_PIN) {
      setIsUnlocked(true);
      setPinError('');
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('didifotos_model_pin_ok', '1');
      }
    } else {
      setPinError('PIN inválido. Verifique o código de acesso de modelo.');
    }
  };

  // Upload de arquivo para o bucket 'media' (ou fallback para DataURL caso bucket não exista)
  const uploadFileToStorage = async (file: File): Promise<string> => {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const fileName = `uploads/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;

    try {
      const { error: upErr } = await supabase.storage
        .from('media')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (!upErr) {
        const { data: pubData } = supabase.storage
          .from('media')
          .getPublicUrl(fileName);
        if (pubData?.publicUrl) {
          return pubData.publicUrl;
        }
      }
    } catch {
      // Fallback abaixo
    }

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Falha ao ler arquivo local.'));
      reader.readAsDataURL(file);
    });
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newMediaUrl.trim()) {
      showToast('error', 'Informe o título e a URL ou arquivo da mídia.');
      return;
    }

    setCreatingPost(true);
    try {
      const extraUrls = newExtraUrlsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const allUrls = [
        newMediaUrl.trim(),
        ...extraUrls.filter((u) => u !== newMediaUrl.trim())
      ];

      const { data: createdPost, error: postErr } = await supabase
        .from('posts')
        .insert([
          {
            title: newTitle.trim(),
            description: newDescription.trim(),
            media_url: newMediaUrl.trim(),
            media_type: isVideoUrl(newMediaUrl.trim()) ? 'video' : newMediaType,
            album_name: newAlbumName.trim() || 'Geral',
            is_album: newIsAlbum || allUrls.length > 1,
            album_price: Math.max(0, Number(newAlbumPrice || 0)),
            token_price: Math.max(0, Math.floor(Number(newTokenPrice || 0))),
            is_vip: newIsVip,
            is_secret: newIsSecret,
            is_story: newIsStory,
            force_blur: newForceBlur,
            is_published: newIsPublished
          }
        ])
        .select('*')
        .single();

      if (postErr || !createdPost) {
        throw new Error(postErr?.message || 'Erro ao criar postagem.');
      }

      if ((newIsAlbum || allUrls.length > 1) && allUrls.length > 0) {
        const rowsToInsert = allUrls.map((url, idx) => ({
          post_id: createdPost.id,
          media_url: url,
          sort_order: idx + 1,
          included_in_full_album: true,
          is_blurred: false,
          blur_from_here: false
        }));

        const { error: itemsErr } = await supabase
          .from('album_items')
          .insert(rowsToInsert);

        if (itemsErr) {
          throw new Error(
            `Post criado, mas houve erro ao vincular mídias do álbum: ${itemsErr.message}`
          );
        }
      }

      showToast(
        'success',
        `Postagem "${createdPost.title}" criada com sucesso!`
      );
      setNewTitle('');
      setNewDescription('');
      setNewMediaUrl('');
      setNewExtraUrlsText('');
      await loadAllAdminData();
      selectPostForEditing(createdPost.id);
      setActiveTab('media');
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao publicar conteúdo.');
    } finally {
      setCreatingPost(false);
    }
  };

  // Persiste a ordem (sort_order) e flags de blur dos itens do álbum no Supabase
  const persistAlbumItemsChanges = async (
    postId: string,
    nextItems: AlbumItemRow[],
    toastMessage?: string
  ) => {
    const normalized = nextItems.map((item, index) => ({
      ...item,
      sort_order: index + 1
    }));
    setEditAlbumItems(normalized);
    setAlbumItemsMap((prev) => ({
      ...prev,
      [postId]: normalized
    }));

    try {
      for (const item of normalized) {
        const { error } = await supabase
          .from('album_items')
          .update({
            sort_order: item.sort_order,
            included_in_full_album: item.included_in_full_album,
            is_blurred: Boolean(item.is_blurred),
            blur_from_here: Boolean(item.blur_from_here)
          })
          .eq('id', item.id);

        if (error) {
          throw new Error(error.message);
        }
      }
      if (toastMessage) {
        showToast('success', toastMessage);
      }
    } catch (err: any) {
      showToast(
        'error',
        err?.message || 'Erro ao salvar ordem/blur das fotos do álbum.'
      );
    }
  };

  // Arrastar e soltar (drag-and-drop com o mouse)
  const handleDragStartItem = (
    e: React.DragEvent<HTMLDivElement>,
    itemId: string
  ) => {
    setDraggedItemId(itemId);
    setDragOverItemId(itemId);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', itemId);
    } catch {
      // Ignora em ambientes restritos
    }
  };

  const handleDragOverItem = (
    e: React.DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverItemId !== targetId) {
      setDragOverItemId(targetId);
    }
  };

  const handleDropOnItem = async (
    e: React.DragEvent<HTMLDivElement>,
    targetId: string
  ) => {
    e.preventDefault();
    const sourceId =
      draggedItemId ||
      (() => {
        try {
          return e.dataTransfer.getData('text/plain');
        } catch {
          return null;
        }
      })();

    setDraggedItemId(null);
    setDragOverItemId(null);

    if (!sourceId || sourceId === targetId || !selectedPostId) return;

    const current = [...editAlbumItems];
    const fromIdx = current.findIndex((i) => i.id === sourceId);
    const toIdx = current.findIndex((i) => i.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = current.splice(fromIdx, 1);
    current.splice(toIdx, 0, moved);

    await persistAlbumItemsChanges(
      selectedPostId,
      current,
      'Sequência das fotos atualizada por arrastar e soltar!'
    );
  };

  const handleDragEndItem = () => {
    setDraggedItemId(null);
    setDragOverItemId(null);
  };

  const handleMoveAlbumItem = async (index: number, direction: -1 | 1) => {
    if (!selectedPostId) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= editAlbumItems.length) return;

    const next = [...editAlbumItems];
    const temp = next[index];
    next[index] = next[targetIdx];
    next[targetIdx] = temp;

    await persistAlbumItemsChanges(
      selectedPostId,
      next,
      'Ordem da mídia atualizada!'
    );
  };

  const handleToggleItemIncluded = async (index: number) => {
    if (!selectedPostId) return;
    const next = editAlbumItems.map((it, idx) =>
      idx === index
        ? { ...it, included_in_full_album: !it.included_in_full_album }
        : it
    );
    await persistAlbumItemsChanges(selectedPostId, next);
  };

  const handleToggleItemBlur = async (index: number) => {
    if (!selectedPostId) return;
    const next = editAlbumItems.map((it, idx) =>
      idx === index ? { ...it, is_blurred: !it.is_blurred } : it
    );
    await persistAlbumItemsChanges(
      selectedPostId,
      next,
      'Blur individual da foto atualizado!'
    );
  };

  const handleToggleBlurFromHere = async (index: number) => {
    if (!selectedPostId) return;
    const targetWasActive = Boolean(editAlbumItems[index]?.blur_from_here);
    const next = editAlbumItems.map((it, idx) => ({
      ...it,
      blur_from_here: !targetWasActive && idx === index
    }));
    await persistAlbumItemsChanges(
      selectedPostId,
      next,
      !targetWasActive
        ? `Blur definido para começar a partir da foto #${index + 1}!`
        : 'Corte de blur a partir da foto removido.'
    );
  };

  const handleRemoveAlbumItem = async (itemId: string) => {
    if (!selectedPostId) return;
    try {
      const { error } = await supabase
        .from('album_items')
        .delete()
        .eq('id', itemId);
      if (error) throw new Error(error.message);

      const remaining = editAlbumItems.filter((it) => it.id !== itemId);
      await persistAlbumItemsChanges(
        selectedPostId,
        remaining,
        'Mídia removida do álbum.'
      );
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao remover mídia.');
    }
  };

  const handleAddAlbumItemByUrl = async () => {
    if (!selectedPostId || !addMediaUrlInput.trim()) return;
    try {
      const nextOrder = editAlbumItems.length + 1;
      const { data, error } = await supabase
        .from('album_items')
        .insert([
          {
            post_id: selectedPostId,
            media_url: addMediaUrlInput.trim(),
            sort_order: nextOrder,
            included_in_full_album: true,
            is_blurred: false,
            blur_from_here: false
          }
        ])
        .select('*')
        .single();

      if (error || !data) throw new Error(error?.message || 'Falha ao inserir.');
      setAddMediaUrlInput('');
      await persistAlbumItemsChanges(
        selectedPostId,
        [...editAlbumItems, data],
        'Nova foto/mídia adicionada ao álbum!'
      );
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao adicionar mídia ao álbum.');
    }
  };

  const handleUploadAlbumFiles = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!selectedPostId || !e.target.files?.length) return;
    const files = Array.from(e.target.files);
    try {
      const uploadedRows: AlbumItemRow[] = [];
      let currentOrder = editAlbumItems.length;

      for (const file of files) {
        const url = await uploadFileToStorage(file);
        currentOrder += 1;
        const { data, error } = await supabase
          .from('album_items')
          .insert([
            {
              post_id: selectedPostId,
              media_url: url,
              sort_order: currentOrder,
              included_in_full_album: true,
              is_blurred: false,
              blur_from_here: false
            }
          ])
          .select('*')
          .single();
        if (error || !data) throw new Error(error?.message || 'Erro no upload.');
        uploadedRows.push(data);
      }

      const merged = [...editAlbumItems, ...uploadedRows];
      setEditAlbumItems(merged);
      setAlbumItemsMap((prev) => ({
        ...prev,
        [selectedPostId]: merged
      }));
      showToast(
        'success',
        `${uploadedRows.length} arquivo(s) adicionado(s) ao álbum!`
      );
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao enviar arquivos do álbum.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveSelectedPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPostId) return;
    setSavingPost(true);
    try {
      const { error } = await supabase
        .from('posts')
        .update({
          title: editTitle.trim(),
          description: editDescription.trim(),
          album_price: Math.max(0, Number(editAlbumPrice || 0)),
          token_price: Math.max(0, Math.floor(Number(editTokenPrice || 0))),
          is_album: editIsAlbum || editAlbumItems.length > 1,
          is_vip: editIsVip,
          is_secret: editIsSecret,
          is_story: editIsStory,
          force_blur: editForceBlur,
          is_published: editIsPublished
        })
        .eq('id', selectedPostId);

      if (error) throw new Error(error.message);

      await persistAlbumItemsChanges(
        selectedPostId,
        editAlbumItems,
        'Álbum / postagem salvo com sucesso!'
      );
      await loadAllAdminData();
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao salvar alterações.');
    } finally {
      setSavingPost(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      const { error } = await supabase.from('posts').delete().eq('id', postId);
      if (error) throw new Error(error.message);
      showToast('success', 'Postagem removida do feed.');
      await loadAllAdminData();
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao excluir postagem.');
    }
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('site_settings').upsert(
        [
          {
            id: 1,
            ...siteSettings,
            vip_price_brl: Number(siteSettings.vip_price_brl || 29.9),
            vip_duration_days: Math.max(
              1,
              Math.floor(Number(siteSettings.vip_duration_days || 30))
            ),
            updated_at: new Date().toISOString()
          }
        ],
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
      showToast('success', 'Configurações de layout e VIP salvas!');
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao salvar configurações.');
    }
  };

  const handleAddStoryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyUrl.trim()) {
      showToast('error', 'Informe a URL ou envie a mídia do Story.');
      return;
    }
    const nextStory: StoryDraftItem = {
      id: `story-${Date.now()}`,
      title: storyTitle.trim() || siteSettings.creator_handle || 'Story',
      media_url: storyUrl.trim(),
      media_type: isVideoUrl(storyUrl.trim()) ? 'video' : 'image',
      is_highlight: storyHighlight,
      highlight_label: storyHighlightLabel.trim() || 'Destaque'
    };
    const nextStories = [...siteSettings.stories_json, nextStory];
    setSiteSettings((prev) => ({ ...prev, stories_json: nextStories }));
    setStoryTitle('');
    setStoryUrl('');

    try {
      const { error } = await supabase.from('site_settings').upsert(
        [
          {
            id: 1,
            ...siteSettings,
            stories_json: nextStories,
            updated_at: new Date().toISOString()
          }
        ],
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
      showToast('success', 'Story / Destaque adicionado!');
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao salvar Story.');
    }
  };

  const handleRemoveStoryItem = async (storyId: string) => {
    const nextStories = siteSettings.stories_json.filter((s) => s.id !== storyId);
    setSiteSettings((prev) => ({ ...prev, stories_json: nextStories }));
    try {
      await supabase.from('site_settings').upsert(
        [
          {
            id: 1,
            ...siteSettings,
            stories_json: nextStories,
            updated_at: new Date().toISOString()
          }
        ],
        { onConflict: 'id' }
      );
      showToast('success', 'Story removido.');
    } catch {
      // Ignora
    }
  };

  const handleSaveMonetization = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('token_settings').upsert(
        [
          {
            id: 1,
            ...tokenSettings,
            unit_price_brl: Number(tokenSettings.unit_price_brl || 1.5),
            min_tokens_purchase: Math.max(
              1,
              Math.floor(Number(tokenSettings.min_tokens_purchase || 10))
            ),
            welcome_tokens: Math.max(
              0,
              Math.floor(Number(tokenSettings.welcome_tokens || 10))
            ),
            bonus_percent: Math.max(
              0,
              Math.floor(Number(tokenSettings.bonus_percent || 0))
            ),
            updated_at: new Date().toISOString()
          }
        ],
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
      showToast('success', 'Configurações de tokens salvas!');
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao salvar tokens.');
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgLabel.trim()) return;
    try {
      const { error } = await supabase.from('token_packages').insert([
        {
          label: pkgLabel.trim(),
          tokens_amount: Math.max(1, Math.floor(Number(pkgTokens || 10))),
          price_brl: Math.max(1, Number(pkgPrice || 15)),
          badge: pkgBadge.trim(),
          is_popular: pkgPopular,
          active: true,
          sort_order: tokenPackages.length + 1
        }
      ]);
      if (error) throw new Error(error.message);
      setPkgLabel('');
      setPkgBadge('');
      setPkgPopular(false);
      showToast('success', 'Pacote de tokens criado!');
      await loadAllAdminData();
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao criar pacote.');
    }
  };

  const handleDeletePackage = async (id: string) => {
    try {
      const { error } = await supabase
        .from('token_packages')
        .delete()
        .eq('id', id);
      if (error) throw new Error(error.message);
      await loadAllAdminData();
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao remover pacote.');
    }
  };

  const handleUpdateMember = async (
    profileId: string,
    patch: Partial<ProfileRow>
  ) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', profileId);
      if (error) throw new Error(error.message);
      showToast('success', 'Membro atualizado!');
      await loadAllAdminData();
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao atualizar membro.');
    }
  };

  const handleToggleLocalCamera = async () => {
    if (cameraActive) {
      stopLocalCamera();
      return;
    }
    try {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        showToast(
          'error',
          'Seu navegador não suporta captura direta de câmera.'
        );
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: true
      });
      mediaStreamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
          videoPreviewRef.current.play().catch(() => {});
        }
      }, 100);
    } catch (err: any) {
      showToast(
        'error',
        err?.message || 'Permissão de câmera/microfone negada.'
      );
    }
  };

  const handleSaveLiveSettings = async (
    e?: React.FormEvent,
    overrideLiveState?: boolean
  ) => {
    if (e) e.preventDefault();
    const nextIsLive =
      typeof overrideLiveState === 'boolean'
        ? overrideLiveState
        : liveSettings.is_live;

    try {
      const { error } = await supabase.from('live_settings').upsert(
        [
          {
            id: 1,
            is_live: nextIsLive,
            title: liveSettings.title.trim() || 'Live Exclusiva com Membros',
            stream_url: liveSettings.stream_url.trim(),
            vip_only: liveSettings.vip_only,
            updated_at: new Date().toISOString()
          }
        ],
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
      setLiveSettings((prev) => ({ ...prev, is_live: nextIsLive }));
      showToast(
        'success',
        nextIsLive
          ? 'Live ativada no feed! Você pode abrir em tela cheia.'
          : 'Transmissão ao vivo encerrada no feed.'
      );
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao salvar live.');
    }
  };

  const handleCreateGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!giftName.trim()) return;
    try {
      const { error } = await supabase.from('gifts').insert([
        {
          name: giftName.trim(),
          icon: giftIcon.trim() || '🎁',
          token_cost: Math.max(1, Math.floor(Number(giftCost || 10))),
          active: true
        }
      ]);
      if (error) throw new Error(error.message);
      setGiftName('');
      showToast('success', 'Presente criado!');
      await loadAllAdminData();
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao criar presente.');
    }
  };

  const handleSaveNotificationSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('notification_settings').upsert(
        [
          {
            id: 1,
            ...notificationSettings,
            updated_at: new Date().toISOString()
          }
        ],
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
      showToast('success', 'Configurações de notificação salvas!');
    } catch (err: any) {
      showToast('error', err?.message || 'Erro ao salvar notificações.');
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    try {
      const res = await fetch('/api/notifications/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: 'test_notification',
          subject: testSubject,
          details: testDetails
        })
      });
      const data = await res.json();
      if (!res.ok || data?.ok === false) {
        throw new Error(data?.error || 'Falha ao enviar notificação.');
      }
      showToast(
        'success',
        `Notificação processada (${data.deliveryStatus || 'ok'}) para ${
          data.recipientEmail || notificationSettings.notify_email
        }.`
      );
      await loadAllAdminData();
    } catch (err: any) {
      showToast('error', err?.message || 'Erro no envio de teste.');
    } finally {
      setSendingTestEmail(false);
    }
  };

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      const itemsCount = (albumItemsMap[p.id] || []).length;
      if (mediaFilter === 'albums' && !p.is_album && itemsCount <= 1)
        return false;
      if (mediaFilter === 'stories' && !p.is_story) return false;
      if (mediaFilter === 'vip' && !p.is_vip) return false;
      if (mediaFilter === 'secret' && !p.is_secret) return false;
      if (
        mediaFilter === 'blur' &&
        !p.force_blur &&
        !(albumItemsMap[p.id] || []).some(
          (i) => i.is_blurred || i.blur_from_here
        )
      ) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${p.title || ''} ${p.description || ''} ${
          p.album_name || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [albumItemsMap, mediaFilter, posts, searchQuery]);

  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-2 text-lg font-bold text-pink-400">
              <Sparkles className="w-5 h-5" />
              Acesso de Modelo
            </span>
            <a
              href="/"
              className="text-xs text-zinc-400 hover:text-white transition"
            >
              ← Feed
            </a>
          </div>

          <div className="rounded-xl bg-pink-950/30 border border-pink-500/30 p-3.5 text-xs text-zinc-300 mb-5 leading-relaxed">
            Área de modelos e criadoras: informe o PIN de acesso para entrar
            direto no painel e gerenciar posts, stories, álbuns e transmissões
            ao vivo.
          </div>

          <form onSubmit={handlePinSubmit} className="space-y-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                Digite seu PIN para abrir o painel de controle.
              </label>
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="PIN de acesso"
                className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-pink-500"
              />
            </div>

            {pinError && (
              <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-500/30 rounded-lg p-2.5">
                {pinError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-semibold py-2.5 text-sm transition"
            >
              Entrar no Painel
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'overview',
      label: 'Estatísticas & Online',
      icon: <Activity className="w-4 h-4" />
    },
    {
      id: 'create',
      label: 'Criar Post / Álbum / Story',
      icon: <Plus className="w-4 h-4" />
    },
    {
      id: 'media',
      label: 'Álbuns & Fotos no Feed',
      icon: <FolderOpen className="w-4 h-4" />
    },
    {
      id: 'layout',
      label: 'Layout & Mídia',
      icon: <Layout className="w-4 h-4" />
    },
    {
      id: 'monetization',
      label: 'VIP, Tokens & Popup',
      icon: <Coins className="w-4 h-4" />
    },
    {
      id: 'members',
      label: 'Membros & Bloqueio',
      icon: <Users className="w-4 h-4" />
    },
    {
      id: 'live',
      label: 'Transmissão (Live)',
      icon: <Radio className="w-4 h-4" />
    },
    {
      id: 'gifts',
      label: 'Presentes & Pix',
      icon: <Gift className="w-4 h-4" />
    },
    {
      id: 'notifications',
      label: 'E-mail & Pagamentos',
      icon: <Mail className="w-4 h-4" />
    },
    {
      id: 'payments',
      label: 'Conta Asaas & ID',
      icon: <Wallet className="w-4 h-4" />
    }
  ];

  const activeItemsCount = editAlbumItems.filter(
    (it) => it.included_in_full_album !== false
  ).length;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col md:flex-row">
      {/* Toast global */}
      {toastMsg && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-2xl border ${
            toastMsg.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/50 text-emerald-200'
              : 'bg-rose-950/95 border-rose-500/50 text-rose-200'
          }`}
        >
          {toastMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* Sidebar */}
      <aside className="w-full md:w-64 shrink-0 bg-zinc-950 border-b md:border-b-0 md:border-r border-zinc-800/80 p-4 flex flex-col justify-between">
        <div>
          <div className="mb-4">
            <h1 className="text-lg font-extrabold tracking-wide text-purple-400">
              {siteSettings.brand_name || 'DIDIFOTOS VIP'}
            </h1>
            <p className="text-[11px] text-zinc-500">
              Painel Principal • {siteSettings.creator_handle || '@didifotos'}
            </p>
          </div>

          <div className="flex items-center gap-2 mb-5">
            <a
              href="/"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 transition"
            >
              ← Ver Feed
            </a>
            <button
              type="button"
              onClick={() => loadAllAdminData()}
              title="Atualizar dados"
              className="inline-flex items-center justify-center rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 p-2 text-zinc-300 transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`}
              />
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-left transition ${
                    isActive
                      ? 'bg-purple-600/25 text-purple-200 border border-purple-500/40'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900/70 border border-transparent'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-6 mt-6 border-t border-zinc-800/70">
          <button
            type="button"
            onClick={() => {
              stopLocalCamera();
              setIsUnlocked(false);
              if (typeof window !== 'undefined') {
                window.sessionStorage.removeItem('didifotos_model_pin_ok');
              }
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-3 py-2 text-xs text-zinc-400 hover:text-white transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Bloquear Painel
          </button>
        </div>
      </aside>

      {/* Conteúdo Principal */}
      <main className="flex-1 p-5 md:p-8 max-w-6xl">
        {/* ABA 1: ESTATÍSTICAS & ONLINE */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">Estatísticas & Online</h2>
              <p className="text-sm text-zinc-400">
                Resumo de membros, álbuns, sessões ativas e pagamentos.
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
                <span className="text-xs text-zinc-400">
                  Álbuns & Postagens
                </span>
                <p className="text-2xl font-extrabold mt-1">{posts.length}</p>
              </div>
              <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
                <span className="text-xs text-zinc-400">
                  Membros Cadastrados
                </span>
                <p className="text-2xl font-extrabold mt-1">
                  {profiles.length}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
                <span className="text-xs text-zinc-400">
                  Sessões Recentes
                </span>
                <p className="text-2xl font-extrabold mt-1">
                  {liveSessions.length}
                </p>
              </div>
              <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-4">
                <span className="text-xs text-zinc-400">
                  Pagamentos Confirmados
                </span>
                <p className="text-2xl font-extrabold mt-1">
                  {processedPayments.length}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-5">
              <h3 className="text-sm font-bold mb-3">
                Visitantes / Membros em Sessão
              </h3>
              {liveSessions.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Nenhuma sessão registrada no momento.
                </p>
              ) : (
                <div className="divide-y divide-zinc-800/70">
                  {liveSessions.slice(0, 12).map((s) => (
                    <div
                      key={s.session_id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-white">
                          {s.visitor_label || 'Visitante'}
                        </span>
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-zinc-900 text-zinc-300 border border-zinc-800">
                          {s.role || 'free'}
                        </span>
                        <span className="ml-2 text-zinc-400">
                          {s.page_path || '/'}
                        </span>
                      </div>
                      <div className="text-zinc-500">
                        {s.city || 'Brasil'} • {formatDateTimePt(s.last_seen_at)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ABA 2: CRIAR POST / ÁLBUM / STORY */}
        {activeTab === 'create' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">
                Criar Post / Álbum / Story
              </h2>
              <p className="text-sm text-zinc-400">
                Publique fotos únicas, álbuns com múltiplas mídias ou stories no
                feed.
              </p>
            </div>

            <form
              onSubmit={handleCreatePost}
              className="rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Título
                  </label>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Ex.: Banho"
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Categoria / Nome do Álbum
                  </label>
                  <input
                    type="text"
                    value={newAlbumName}
                    onChange={(e) => setNewAlbumName(e.target.value)}
                    placeholder="Geral"
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  Descrição
                </label>
                <textarea
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Descrição da postagem ou do álbum..."
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    URL da Mídia Principal (Foto ou Vídeo)
                  </label>
                  <input
                    type="text"
                    value={newMediaUrl}
                    onChange={(e) => setNewMediaUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Ou enviar arquivo do dispositivo
                  </label>
                  <label className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-3.5 py-2.5 text-xs font-semibold cursor-pointer">
                    <Upload className="w-4 h-4 text-pink-400" />
                    <span>Escolher arquivo</span>
                    <input
                      type="file"
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          const url = await uploadFileToStorage(f);
                          setNewMediaUrl(url);
                          setNewMediaType(
                            f.type.startsWith('video/') ? 'video' : 'image'
                          );
                          showToast('success', 'Mídia carregada!');
                        } catch (err: any) {
                          showToast('error', err?.message || 'Erro no upload.');
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  URLs adicionais para o Álbum (uma URL por linha — opcional)
                </label>
                <textarea
                  rows={3}
                  value={newExtraUrlsText}
                  onChange={(e) => setNewExtraUrlsText(e.target.value)}
                  placeholder={
                    'https://exemplo.com/foto-2.jpg\nhttps://exemplo.com/foto-3.jpg'
                  }
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Valor do Álbum Completo (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newAlbumPrice}
                    onChange={(e) => setNewAlbumPrice(e.target.value)}
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Custo em Tokens (opcional)
                  </label>
                  <input
                    type="number"
                    value={newTokenPrice}
                    onChange={(e) => setNewTokenPrice(e.target.value)}
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-2 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsAlbum}
                    onChange={(e) => setNewIsAlbum(e.target.checked)}
                    className="rounded accent-purple-500"
                  />
                  <span>Álbum Completo</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newForceBlur}
                    onChange={(e) => setNewForceBlur(e.target.checked)}
                    className="rounded accent-purple-500"
                  />
                  <span>Deixar com Blur</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsVip}
                    onChange={(e) => setNewIsVip(e.target.checked)}
                    className="rounded accent-purple-500"
                  />
                  <span>Exclusivo VIP</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsSecret}
                    onChange={(e) => setNewIsSecret(e.target.checked)}
                    className="rounded accent-purple-500"
                  />
                  <span>Foto Secreta</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsStory}
                    onChange={(e) => setNewIsStory(e.target.checked)}
                    className="rounded accent-purple-500"
                  />
                  <span>Story</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsPublished}
                    onChange={(e) => setNewIsPublished(e.target.checked)}
                    className="rounded accent-emerald-500"
                  />
                  <span>Publicado</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={creatingPost}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 px-5 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {creatingPost ? 'Publicando...' : 'Publicar no Feed'}
              </button>
            </form>
          </div>
        )}

        {/* ABA 3: ÁLBUNS & FOTOS NO FEED */}
        {activeTab === 'media' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <FolderOpen className="w-6 h-6 text-amber-400" />
                Álbuns & Fotos no Feed
              </h2>
              <p className="text-sm text-zinc-400">
                Escolha o álbum, arraste as fotos com o mouse para reordenar e
                defina quais fotos ficam com blur.
              </p>
            </div>

            {/* Seletor + Filtros */}
            <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-5 space-y-4">
              <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-pink-400 mb-1.5">
                    🎯 Escolher Álbum, Story ou Post para Editar
                  </label>
                  <select
                    value={selectedPostId}
                    onChange={(e) => selectPostForEditing(e.target.value)}
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                  >
                    {posts.length === 0 && (
                      <option value="">Nenhuma postagem encontrada</option>
                    )}
                    {posts.map((p) => {
                      const count = (albumItemsMap[p.id] || []).length;
                      return (
                        <option key={p.id} value={p.id}>
                          {p.is_album ? '📁 Álbum — ' : '🖼️ Post — '}
                          {p.title} ({formatMoneyBrl(p.album_price)} •{' '}
                          {p.token_price || 0} tokens • {count} mídias)
                        </option>
                      );
                    })}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => loadAllAdminData()}
                  className="md:mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-4 py-2.5 text-xs font-semibold text-white transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Atualizar Lista
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['all', 'Todos'],
                      ['albums', 'Álbuns'],
                      ['stories', 'Stories'],
                      ['vip', 'VIP'],
                      ['secret', 'Secretas'],
                      ['blur', 'Com Blur']
                    ] as [MediaFilter, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMediaFilter(key)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        mediaFilter === key
                          ? 'bg-pink-600 text-white'
                          : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por título..."
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-800 pl-8 pr-3 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            {/* Editor do Álbum / Post selecionado */}
            {selectedPostId && (
              <form
                onSubmit={handleSaveSelectedPost}
                className="rounded-2xl bg-zinc-950 border border-pink-500/35 p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-pink-400 flex items-center gap-2">
                    <Edit3 className="w-4 h-4" />
                    Editando: {editTitle || 'Álbum'}
                  </h3>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-400">
                      Liberados no feed:{' '}
                      <strong className="text-white">
                        {activeItemsCount}
                      </strong>{' '}
                      de {editAlbumItems.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeletePost(selectedPostId)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/30 px-2.5 py-1 text-xs text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Excluir
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      Título
                    </label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      Descrição
                    </label>
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-emerald-400 font-medium mb-1.5">
                      Valor Cobrado (R$) — Álbum Completo (10 dias)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={editAlbumPrice}
                      onChange={(e) => setEditAlbumPrice(e.target.value)}
                      className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      Custo em Tokens
                    </label>
                    <input
                      type="number"
                      value={editTokenPrice}
                      onChange={(e) => setEditTokenPrice(e.target.value)}
                      className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForceBlur}
                      onChange={(e) => setEditForceBlur(e.target.checked)}
                      className="rounded accent-pink-500"
                    />
                    <span>Deixar com Blur (geral)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsAlbum}
                      onChange={(e) => setEditIsAlbum(e.target.checked)}
                      className="rounded accent-purple-500"
                    />
                    <span>Álbum Completo</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsVip}
                      onChange={(e) => setEditIsVip(e.target.checked)}
                      className="rounded accent-purple-500"
                    />
                    <span>VIP</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsSecret}
                      onChange={(e) => setEditIsSecret(e.target.checked)}
                      className="rounded accent-purple-500"
                    />
                    <span>Foto Secreta</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editIsPublished}
                      onChange={(e) => setEditIsPublished(e.target.checked)}
                      className="rounded accent-emerald-500"
                    />
                    <span>Publicado</span>
                  </label>
                </div>

                {/* Mídias Vinculadas com Drag-and-Drop + Blur por Foto */}
                <div className="pt-4 border-t border-zinc-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        Mídias Vinculadas ({editAlbumItems.length})
                      </h4>
                      <p className="text-xs text-zinc-400">
                        Arraste pelo ícone ⋮⋮ com o mouse para mudar a ordem,
                        marque o blur por foto ou defina a partir de qual foto
                        entra o blur.
                      </p>
                    </div>

                    <label className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer transition">
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Adicionar do PC/Celular</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*,video/*"
                        className="hidden"
                        onChange={handleUploadAlbumFiles}
                      />
                    </label>
                  </div>

                  {/* Adicionar mídia por URL */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={addMediaUrlInput}
                      onChange={(e) => setAddMediaUrlInput(e.target.value)}
                      placeholder="Colar URL de nova foto/vídeo para este álbum..."
                      className="flex-1 rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddAlbumItemByUrl}
                      className="rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-4 py-2 text-xs font-semibold text-white transition"
                    >
                      Adicionar URL
                    </button>
                  </div>

                  {editAlbumItems.length === 0 ? (
                    <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-4 text-xs text-zinc-400">
                      Nenhuma mídia em <code>album_items</code> para este item.
                      Adicione fotos acima para compor o álbum no feed.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {editAlbumItems.map((item, idx) => {
                        const isDragging = draggedItemId === item.id;
                        const isDragTarget =
                          dragOverItemId === item.id &&
                          draggedItemId !== item.id;

                        return (
                          <div
                            key={item.id}
                            draggable
                            onDragStart={(e) => handleDragStartItem(e, item.id)}
                            onDragOver={(e) => handleDragOverItem(e, item.id)}
                            onDrop={(e) => handleDropOnItem(e, item.id)}
                            onDragEnd={handleDragEndItem}
                            className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl p-2.5 border transition select-none ${
                              isDragTarget
                                ? 'bg-purple-950/40 border-pink-500 ring-1 ring-pink-500'
                                : isDragging
                                ? 'bg-zinc-900/90 border-purple-500 opacity-75'
                                : 'bg-zinc-900/70 border-zinc-800 hover:border-zinc-700'
                            }`}
                          >
                            {/* Alça de arrastar + posição + miniatura */}
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                title="Arraste com o mouse para reordenar"
                                className="cursor-grab active:cursor-grabbing text-zinc-400 hover:text-white p-1"
                              >
                                <GripVertical className="w-4 h-4" />
                              </div>

                              <span className="text-xs font-bold text-zinc-400 w-7 shrink-0">
                                #{idx + 1}
                              </span>

                              <div className="w-11 h-11 rounded-lg overflow-hidden bg-zinc-800 shrink-0 border border-zinc-700">
                                {isVideoUrl(item.media_url) ? (
                                  <video
                                    src={item.media_url}
                                    className="w-full h-full object-cover"
                                    muted
                                  />
                                ) : (
                                  <img
                                    src={item.media_url}
                                    alt={`Foto #${idx + 1}`}
                                    className={`w-full h-full object-cover ${
                                      item.is_blurred || item.blur_from_here
                                        ? 'blur-sm scale-105'
                                        : ''
                                    }`}
                                  />
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={
                                      item.included_in_full_album !== false
                                    }
                                    onChange={() => handleToggleItemIncluded(idx)}
                                    className="rounded accent-pink-500"
                                  />
                                  <span>No Álbum Completo</span>
                                </label>

                                <button
                                  type="button"
                                  onClick={() => handleToggleItemBlur(idx)}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                                    item.is_blurred
                                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                                      : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:text-white'
                                  }`}
                                >
                                  <EyeOff className="w-3 h-3" />
                                  {item.is_blurred ? 'Com Blur' : 'Sem Blur'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleToggleBlurFromHere(idx)}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                                    item.blur_from_here
                                      ? 'bg-pink-600/30 border-pink-400 text-pink-200'
                                      : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  <Lock className="w-3 h-3" />
                                  {item.blur_from_here
                                    ? 'Blur a partir daqui (Ativo)'
                                    : 'Blur a partir daqui'}
                                </button>
                              </div>
                            </div>

                            {/* Setas rápidas + Remover */}
                            <div className="flex items-center gap-1.5 ml-auto">
                              <button
                                type="button"
                                onClick={() => handleMoveAlbumItem(idx, -1)}
                                disabled={idx === 0}
                                title="Mover para cima"
                                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 text-zinc-200"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveAlbumItem(idx, 1)}
                                disabled={idx === editAlbumItems.length - 1}
                                title="Mover para baixo"
                                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-35 text-zinc-200"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveAlbumItem(item.id)}
                                title="Remover do álbum"
                                className="p-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/30 text-rose-300"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingPost}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    {savingPost ? 'Salvando...' : 'Salvar Álbum & Configurações'}
                  </button>
                </div>
              </form>
            )}

            {/* Lista rápida de postagens filtradas */}
            <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-5 space-y-3">
              <h3 className="text-sm font-bold text-zinc-300">
                Itens encontrados ({filteredPosts.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredPosts.map((p) => {
                  const cnt = (albumItemsMap[p.id] || []).length;
                  return (
                    <div
                      key={p.id}
                      onClick={() => selectPostForEditing(p.id)}
                      className={`cursor-pointer rounded-xl p-3 border flex items-center justify-between gap-3 transition ${
                        selectedPostId === p.id
                          ? 'bg-purple-950/25 border-purple-500/50'
                          : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {p.title}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          {p.is_album ? `Álbum (${cnt} fotos)` : 'Post único'}{' '}
                          • {formatMoneyBrl(p.album_price)}
                        </p>
                      </div>
                      <span className="text-[11px] px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 shrink-0">
                        Editar
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ABA 4: LAYOUT & MÍDIA (INCLUINDO STORIES / DESTAQUES) */}
        {activeTab === 'layout' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">Layout & Mídia</h2>
              <p className="text-sm text-zinc-400">
                Personalize marca, bio, plano VIP e os stories/destaques exibidos
                no topo do feed.
              </p>
            </div>

            <form
              onSubmit={handleSaveSiteSettings}
              className="rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Nome da Marca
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
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Arroba / Criadora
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
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  Bio / Descrição
                </label>
                <textarea
                  rows={2}
                  value={siteSettings.bio_text}
                  onChange={(e) =>
                    setSiteSettings((prev) => ({
                      ...prev,
                      bio_text: e.target.value
                    }))
                  }
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Preço VIP (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={siteSettings.vip_price_brl}
                    onChange={(e) =>
                      setSiteSettings((prev) => ({
                        ...prev,
                        vip_price_brl: Number(e.target.value)
                      }))
                    }
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Duração VIP (dias)
                  </label>
                  <input
                    type="number"
                    value={siteSettings.vip_duration_days}
                    onChange={(e) =>
                      setSiteSettings((prev) => ({
                        ...prev,
                        vip_duration_days: Number(e.target.value)
                      }))
                    }
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={siteSettings.show_stories}
                      onChange={(e) =>
                        setSiteSettings((prev) => ({
                          ...prev,
                          show_stories: e.target.checked
                        }))
                      }
                      className="rounded accent-pink-500"
                    />
                    <span>Exibir Stories & Destaques no Feed</span>
                  </label>
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-purple-600 hover:bg-purple-500 px-5 py-2.5 text-xs font-semibold text-white"
              >
                <Save className="w-4 h-4" />
                Salvar Configurações de Layout
              </button>
            </form>

            {/* Gerenciar Stories / Destaques */}
            <form
              onSubmit={handleAddStoryItem}
              className="rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-4"
            >
              <h3 className="text-base font-bold">
                Adicionar Story ou Destaque em Tela Cheia
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Título / Nome do Destaque
                  </label>
                  <input
                    type="text"
                    value={storyTitle}
                    onChange={(e) => setStoryTitle(e.target.value)}
                    placeholder="Ex.: Bastidores"
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    URL da Foto ou Vídeo do Story
                  </label>
                  <input
                    type="text"
                    value={storyUrl}
                    onChange={(e) => setStoryUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={storyHighlight}
                    onChange={(e) => setStoryHighlight(e.target.checked)}
                    className="rounded accent-pink-500"
                  />
                  <span>Fixar como Destaque</span>
                </label>
                <input
                  type="text"
                  value={storyHighlightLabel}
                  onChange={(e) => setStoryHighlightLabel(e.target.value)}
                  placeholder="Rótulo do destaque"
                  className="rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 hover:bg-pink-500 px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar Story
                </button>
              </div>

              {siteSettings.stories_json.length > 0 && (
                <div className="pt-3 border-t border-zinc-800 space-y-2">
                  {siteSettings.stories_json.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between rounded-xl bg-zinc-900 p-2.5 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={st.media_url}
                          alt={st.title}
                          className="w-10 h-10 rounded-full object-cover border border-pink-500"
                        />
                        <div className="truncate">
                          <span className="font-semibold text-white">
                            {st.title}
                          </span>
                          {st.is_highlight && (
                            <span className="ml-2 px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 text-[10px]">
                              Destaque: {st.highlight_label || 'Sim'}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveStoryItem(st.id)}
                        className="p-1.5 rounded-lg bg-rose-950/60 text-rose-300 hover:bg-rose-900"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        )}

        {/* ABA 5: VIP, TOKENS & POPUP */}
        {activeTab === 'monetization' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">VIP, Tokens & Popup</h2>
              <p className="text-sm text-zinc-400">
                Configure tokens de boas-vindas, valor unitário e pacotes de
                recarga.
              </p>
            </div>

            <form
              onSubmit={handleSaveMonetization}
              className="rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Valor Unitário (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={tokenSettings.unit_price_brl}
                    onChange={(e) =>
                      setTokenSettings((prev) => ({
                        ...prev,
                        unit_price_brl: Number(e.target.value)
                      }))
                    }
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Mínimo de Tokens
                  </label>
                  <input
                    type="number"
                    value={tokenSettings.min_tokens_purchase}
                    onChange={(e) =>
                      setTokenSettings((prev) => ({
                        ...prev,
                        min_tokens_purchase: Number(e.target.value)
                      }))
                    }
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Tokens de Boas-Vindas
                  </label>
                  <input
                    type="number"
                    value={tokenSettings.welcome_tokens}
                    onChange={(e) =>
                      setTokenSettings((prev) => ({
                        ...prev,
                        welcome_tokens: Number(e.target.value)
                      }))
                    }
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Bônus (%)
                  </label>
                  <input
                    type="number"
                    value={tokenSettings.bonus_percent}
                    onChange={(e) =>
                      setTokenSettings((prev) => ({
                        ...prev,
                        bonus_percent: Number(e.target.value)
                      }))
                    }
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-500 px-5 py-2 text-xs font-semibold text-white"
              >
                <Save className="w-4 h-4" />
                Salvar Regras de Tokens
              </button>
            </form>

            <form
              onSubmit={handleCreatePackage}
              className="rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-4"
            >
              <h3 className="text-base font-bold">Novo Pacote de Tokens</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={pkgLabel}
                  onChange={(e) => setPkgLabel(e.target.value)}
                  placeholder="Nome (ex.: Pacote 25)"
                  className="rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-white"
                />
                <input
                  type="number"
                  value={pkgTokens}
                  onChange={(e) => setPkgTokens(e.target.value)}
                  placeholder="Quantidade de tokens"
                  className="rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-white"
                />
                <input
                  type="number"
                  step="0.01"
                  value={pkgPrice}
                  onChange={(e) => setPkgPrice(e.target.value)}
                  placeholder="Preço em R$"
                  className="rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-purple-600 hover:bg-purple-500 px-4 py-2 text-xs font-semibold text-white"
                >
                  Adicionar Pacote
                </button>
              </div>

              <div className="space-y-2 pt-2">
                {tokenPackages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="flex items-center justify-between rounded-xl bg-zinc-900 px-3.5 py-2 text-xs"
                  >
                    <span>
                      <strong>{pkg.label}</strong> — {pkg.tokens_amount} tokens
                      por {formatMoneyBrl(pkg.price_brl)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeletePackage(pkg.id)}
                      className="text-rose-400 hover:text-rose-300"
                    >
                      Remover
                    </button>
                  </div>
                ))}
              </div>
            </form>
          </div>
        )}

        {/* ABA 6: MEMBROS & BLOQUEIO */}
        {activeTab === 'members' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">Membros & Bloqueio</h2>
              <p className="text-sm text-zinc-400">
                Gerencie funções (`free` / `vip`), saldo de tokens e bloqueio de
                contas.
              </p>
            </div>

            <div className="rounded-2xl bg-zinc-950 border border-zinc-800 divide-y divide-zinc-800/70">
              {profiles.length === 0 ? (
                <p className="p-5 text-xs text-zinc-500">
                  Nenhum membro encontrado em <code>profiles</code>.
                </p>
              ) : (
                profiles.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {m.full_name || m.email || m.id}
                      </p>
                      <p className="text-zinc-400">
                        {m.email || 'Sem e-mail'} • Papel:{' '}
                        <strong className="text-amber-300">
                          {m.role || 'free'}
                        </strong>{' '}
                        • Saldo:{' '}
                        <strong className="text-emerald-300">
                          {m.tokens_balance ?? 0} tokens
                        </strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateMember(m.id, {
                            role: m.role === 'vip' ? 'free' : 'vip'
                          })
                        }
                        className="rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/40 px-3 py-1.5 text-purple-200 font-semibold"
                      >
                        {m.role === 'vip' ? 'Tornar Free' : 'Promover VIP'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateMember(m.id, {
                            tokens_balance: Number(m.tokens_balance ?? 0) + 20
                          })
                        }
                        className="rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/40 px-3 py-1.5 text-amber-200 font-semibold"
                      >
                        +20 Tokens
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateMember(m.id, {
                            is_blocked: !m.is_blocked
                          })
                        }
                        className={`rounded-lg px-3 py-1.5 font-semibold border ${
                          m.is_blocked
                            ? 'bg-emerald-950 border-emerald-500/40 text-emerald-300'
                            : 'bg-rose-950 border-rose-500/40 text-rose-300'
                        }`}
                      >
                        {m.is_blocked ? 'Desbloquear' : 'Bloquear'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ABA 7: TRANSMISSÃO (LIVE) */}
        {activeTab === 'live' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <Radio className="w-6 h-6 text-pink-500" />
                Transmissão (Live)
              </h2>
              <p className="text-sm text-zinc-400">
                Abrir live pelo app, câmera/mic, exibir no feed e abrir em tela
                cheia.
              </p>
            </div>

            <form
              onSubmit={(e) => handleSaveLiveSettings(e)}
              className="rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-rose-400 flex items-center gap-2">
                    <Radio className="w-4 h-4" />
                    Abrir Live pelo App & Exibir no Feed
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Ligue sua câmera/microfone direto no aplicativo ou informe um
                    link de sala/embed e ative a exibição no feed.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleLocalCamera}
                    className="inline-flex items-center gap-2 rounded-xl bg-pink-950/60 hover:bg-pink-900/70 border border-pink-500/40 px-4 py-2 text-xs font-semibold text-pink-200 transition"
                  >
                    <Camera className="w-4 h-4" />
                    {cameraActive
                      ? 'Desligar Câmera no App'
                      : 'Abrir Câmera no App'}
                  </button>

                  <a
                    href="/?live=fullscreen"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-3.5 py-2 text-xs font-semibold text-white transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-pink-400" />
                    Abrir Tela Cheia no Feed
                  </a>
                </div>
              </div>

              {cameraActive && (
                <div className="rounded-2xl overflow-hidden bg-black border border-pink-500/40 relative max-w-md">
                  <video
                    ref={videoPreviewRef}
                    autoPlay
                    playsInline
                    muted={micMuted}
                    className="w-full aspect-[9/16] max-h-96 object-cover"
                  />
                  <div className="p-3 bg-zinc-950/90 flex items-center justify-between text-xs">
                    <span className="text-emerald-400 font-semibold">
                      ● Câmera local ativa
                    </span>
                    <button
                      type="button"
                      onClick={() => setMicMuted((m) => !m)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200"
                    >
                      {micMuted ? (
                        <>
                          <MicOff className="w-3.5 h-3.5 text-rose-400" />
                          <span>Mic Mudo</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Mic Ligado</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-6 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={liveSettings.is_live}
                    onChange={(e) =>
                      setLiveSettings((prev) => ({
                        ...prev,
                        is_live: e.target.checked
                      }))
                    }
                    className="rounded accent-emerald-500"
                  />
                  <span className="text-emerald-400 font-semibold">
                    Transmissão AO VIVO ativada no Feed
                  </span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={liveSettings.vip_only}
                    onChange={(e) =>
                      setLiveSettings((prev) => ({
                        ...prev,
                        vip_only: e.target.checked
                      }))
                    }
                    className="rounded accent-pink-500"
                  />
                  <span className="text-pink-300 font-semibold">
                    Live exclusiva para membros VIP
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Título da Live
                  </label>
                  <input
                    type="text"
                    value={liveSettings.title}
                    onChange={(e) =>
                      setLiveSettings((prev) => ({
                        ...prev,
                        title: e.target.value
                      }))
                    }
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Link da Transmissão / Sala / Embed (opcional)
                  </label>
                  <input
                    type="text"
                    value={liveSettings.stream_url}
                    onChange={(e) =>
                      setLiveSettings((prev) => ({
                        ...prev,
                        stream_url: e.target.value
                      }))
                    }
                    placeholder="https://..."
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-purple-600 hover:bg-purple-500 px-5 py-2.5 text-sm font-semibold text-white transition"
                >
                  <Radio className="w-4 h-4" />
                  Salvar e Mostrar no Feed
                </button>

                {!liveSettings.is_live ? (
                  <button
                    type="button"
                    onClick={() => handleSaveLiveSettings(undefined, true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2.5 text-xs font-semibold text-white transition"
                  >
                    Iniciar Live Agora
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSaveLiveSettings(undefined, false)}
                    className="inline-flex items-center gap-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition"
                  >
                    Encerrar Live
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* ABA 8: PRESENTES & PIX */}
        {activeTab === 'gifts' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">Presentes & Pix</h2>
              <p className="text-sm text-zinc-400">
                Cadastre presentes virtuais e acompanhe os envios recebidos.
              </p>
            </div>

            <form
              onSubmit={handleCreateGift}
              className="rounded-2xl bg-zinc-950 border border-zinc-800 p-5 flex flex-wrap gap-3 items-end"
            >
              <div className="flex-1 min-w-[160px]">
                <label className="block text-xs text-zinc-400 mb-1">
                  Nome do Presente
                </label>
                <input
                  type="text"
                  value={giftName}
                  onChange={(e) => setGiftName(e.target.value)}
                  placeholder="Ex.: Champagne VIP"
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="w-24">
                <label className="block text-xs text-zinc-400 mb-1">
                  Ícone
                </label>
                <input
                  type="text"
                  value={giftIcon}
                  onChange={(e) => setGiftIcon(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="w-32">
                <label className="block text-xs text-zinc-400 mb-1">
                  Tokens
                </label>
                <input
                  type="number"
                  value={giftCost}
                  onChange={(e) => setGiftCost(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-pink-600 hover:bg-pink-500 px-4 py-2 text-xs font-semibold text-white"
              >
                Criar Presente
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-5 space-y-2">
                <h3 className="text-sm font-bold mb-2">Presentes Ativos</h3>
                {gifts.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-xl bg-zinc-900 px-3 py-2 text-xs"
                  >
                    <span>
                      {g.icon} <strong>{g.name}</strong>
                    </span>
                    <span className="text-amber-300 font-semibold">
                      {g.token_cost} tokens
                    </span>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-5 space-y-2">
                <h3 className="text-sm font-bold mb-2">
                  Últimos Presentes Recebidos
                </h3>
                {giftOrders.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    Nenhum presente enviado ainda.
                  </p>
                ) : (
                  giftOrders.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between rounded-xl bg-zinc-900 px-3 py-2 text-xs"
                    >
                      <span>
                        {o.gift_icon} <strong>{o.gift_name}</strong> por{' '}
                        {o.sender_name}
                      </span>
                      <span className="text-emerald-300">
                        -{o.tokens_spent} tokens
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ABA 9: E-MAIL & PAGAMENTOS */}
        {activeTab === 'notifications' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">E-mail & Pagamentos</h2>
              <p className="text-sm text-zinc-400">
                Configure o e-mail de alertas de pagamento e teste o disparo de
                notificações.
              </p>
            </div>

            <form
              onSubmit={handleSaveNotificationSettings}
              className="rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    E-mail de Destino
                  </label>
                  <input
                    type="email"
                    value={notificationSettings.notify_email}
                    onChange={(e) =>
                      setNotificationSettings((prev) => ({
                        ...prev,
                        notify_email: e.target.value
                      }))
                    }
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    Nome do Remetente
                  </label>
                  <input
                    type="text"
                    value={notificationSettings.sender_name}
                    onChange={(e) =>
                      setNotificationSettings((prev) => ({
                        ...prev,
                        sender_name: e.target.value
                      }))
                    }
                    className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-purple-600 hover:bg-purple-500 px-4 py-2 text-xs font-semibold text-white"
              >
                <Save className="w-4 h-4" />
                Salvar E-mail de Alertas
              </button>
            </form>

            <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-6 space-y-3">
              <h3 className="text-sm font-bold">Disparar Notificação de Teste</h3>
              <input
                type="text"
                value={testSubject}
                onChange={(e) => setTestSubject(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-xs text-white"
              />
              <textarea
                rows={2}
                value={testDetails}
                onChange={(e) => setTestDetails(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 border border-zinc-700 px-3.5 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleSendTestEmail}
                disabled={sendingTestEmail}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingTestEmail ? 'Enviando...' : 'Enviar Teste Agora'}
              </button>

              <div className="pt-4 border-t border-zinc-800 space-y-2">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl bg-zinc-900 px-3.5 py-2 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="truncate">
                      <strong>{n.subject}</strong> → {n.recipient_email}
                    </div>
                    <span className="text-zinc-400 shrink-0">
                      {n.delivery_status || 'logged_only'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ABA 10: CONTA ASAAS & ID */}
        {activeTab === 'payments' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">Conta Asaas & ID</h2>
              <p className="text-sm text-zinc-400">
                Eventos processados pelo webhook e endpoint de webhook para
                configurar no Asaas.
              </p>
            </div>

            <div className="rounded-2xl bg-zinc-950 border border-zinc-800 p-5 space-y-2 text-xs">
              <p className="text-zinc-400">URL do Webhook Asaas:</p>
              <div className="rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 font-mono text-emerald-300">
                {typeof window !== 'undefined'
                  ? `${window.location.origin}/api/webhooks`
                  : '/api/webhooks'}
              </div>
            </div>

            <div className="rounded-2xl bg-zinc-950 border border-zinc-800 divide-y divide-zinc-800/70">
              {processedPayments.length === 0 ? (
                <p className="p-5 text-xs text-zinc-500">
                  Nenhum evento de pagamento processado ainda.
                </p>
              ) : (
                processedPayments.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <strong className="text-white">{ev.event_type}</strong> •{' '}
                      <span className="text-zinc-400">
                        Tipo: {ev.purchase_type || '—'} • Cliente:{' '}
                        {ev.target_email || '—'}
                      </span>
                    </div>
                    <span className="text-zinc-500">
                      {formatDateTimePt(ev.created_at)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}