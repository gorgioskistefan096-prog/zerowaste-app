import React, { useEffect, useState } from 'react';
import './App.css';
import { QRCodeSVG } from 'qrcode.react';
import { FUJI_CHAIN_ID, MARKETPLACE_ADDRESS, TEST_MKD_PER_AVAX, connectMetaMask, getMarketplaceContract, mkdToWei, switchMetaMaskToFuji } from './contracts/fujiWallet.js';
import { translations } from './i18n.js';
import { 
  ShoppingBag, 
  Camera, 
  MapPin, 
  QrCode, 
  ShieldCheck, 
  Sparkles, 
  Clock, 
  TrendingUp, 
  Leaf, 
  Coins, 
  Award,
  CheckCircle2,
  Building2,
  Home,
  Zap,
  LogOut,
} from 'lucide-react';

function LanguageToggle({ lang, onChange, className = '', ariaLabel }) {
  return (
    <div className={`lang-toggle ${className}`.trim()} role="group" aria-label={ariaLabel}>
      {['en', 'mk'].map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => onChange(code)}
          className={`lang-toggle-btn ${lang === code ? 'active' : ''}`}
          aria-pressed={lang === code}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

function PurchaseTicket({ token, lang, onChangeLang, t }) {
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/reservations/verify/${encodeURIComponent(token)}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || t.ticketVerifyError);
        return data;
      })
      .then((data) => { if (!cancelled) setTicket(data); })
      .catch((requestError) => { if (!cancelled) setError(requestError.message || t.ticketVerifyError); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, t.ticketVerifyError]);

  return (
    <main className="auth-screen">
      <section className="auth-card max-w-lg">
        <div className="auth-lang-row">
          <LanguageToggle lang={lang} onChange={onChangeLang} ariaLabel={t.langSwitchAria} />
        </div>
        <div className="auth-heading"><div className="auth-logo"><QrCode className="w-7 h-7" /></div><h1>{t.ticketTitle}</h1></div>
        {loading ? <p className="text-center text-emerald-300">{t.ticketVerifying}</p> : error ? <p role="alert" className="reservation-error">{error}</p> : (
          <div className="space-y-4 text-center">
            <span className="offer-status-badge offer-status-purchased">{ticket.status === 'completed' ? t.ticketStatusCompleted : ticket.status === 'paid' ? t.ticketStatusPaid : t.ticketStatusRefunded}</span>
            <h2 className="text-xl font-bold text-white">{ticket.product}</h2>
            <p className="text-sm text-slate-300">{ticket.description} · {ticket.business}</p>
            <p className="text-sm text-slate-300">{t.ticketBuyer} <strong>{ticket.customer}</strong></p>
            <p className="text-xs text-slate-400 break-all">{t.ticketWallet} {ticket.customerWallet}</p>
            <p className="text-lg font-bold text-emerald-300">{t.ticketPaidAmount} {ticket.amountMkd} {t.currency}</p>
            <p className="text-xs text-slate-400 break-all">{t.ticketReservationPrefix}{ticket.reservationId} · Tx {ticket.paymentTxHash}</p>
            <a className="text-xs text-emerald-300 underline" href={`https://build.avax.network/explorer/fuji/c-chain/tx/${ticket.paymentTxHash}`} target="_blank" rel="noreferrer">{t.ticketExplorerLink}</a>
          </div>
        )}
      </section>
    </main>
  );
}

export default function App() {
  const [lang, setLang] = useState(() => (localStorage.getItem('zw-lang') === 'en' ? 'en' : 'mk'));
  const t = translations[lang];
  const locale = lang === 'en' ? 'en-US' : 'mk-MK';

  const [activeTab, setActiveTab] = useState('user'); // 'user', 'merchant', 'esg'
  const [account, setAccount] = useState(null);
  const [authReady, setAuthReady] = useState(() => !localStorage.getItem('zw-token'));
  const [authMode, setAuthMode] = useState('register');
  const [authRole, setAuthRole] = useState('user');
  const [authUserType, setAuthUserType] = useState('citizen');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [walletAddress, setWalletAddress] = useState('');
  const [walletChainId, setWalletChainId] = useState(null);
  const [walletError, setWalletError] = useState('');
  const [walletBusy, setWalletBusy] = useState(false);

  useEffect(() => {
    localStorage.setItem('zw-lang', lang);
    document.documentElement.lang = lang;
    document.title = translations[lang].pageTitle;
  }, [lang]);

  const handleLanguageChange = (nextLang) => {
    if (nextLang === lang) return;
    const prevT = translations[lang];
    const nextT = translations[nextLang];
    setOfferDraft((current) => ({
      ...current,
      title: current.title === prevT.defaultOfferTitle ? nextT.defaultOfferTitle : current.title,
      count: current.count === prevT.defaultOfferCount ? nextT.defaultOfferCount : current.count,
    }));
    setLang(nextLang);
  };

  useEffect(() => {
    const token = localStorage.getItem('zw-token');
    if (!token) return;
    fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => { if (!response.ok) throw new Error('session'); return response.json(); })
      .then((data) => {
        setAccount(data.account);
        setActiveTab(data.account.role === 'admin' ? 'admin' : data.account.role === 'business' ? 'merchant' : 'user');
      })
      .catch(() => localStorage.removeItem('zw-token'))
      .finally(() => setAuthReady(true));
  }, []);

  useEffect(() => {
    if (!account || typeof IntersectionObserver === 'undefined') return;
    const items = document.querySelectorAll('.reveal:not(.is-visible)');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -28px 0px' });
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [account, activeTab]);

  useEffect(() => {
    if (!window.ethereum) return undefined;
    const handleAccounts = (accounts) => setWalletAddress(accounts?.[0] || '');
    const handleChain = (chainId) => setWalletChainId(BigInt(chainId));
    window.ethereum.request({ method: 'eth_accounts' }).then(handleAccounts).catch(() => {});
    window.ethereum.request({ method: 'eth_chainId' }).then(handleChain).catch(() => {});
    window.ethereum.on?.('accountsChanged', handleAccounts);
    window.ethereum.on?.('chainChanged', handleChain);
    return () => {
      window.ethereum.removeListener?.('accountsChanged', handleAccounts);
      window.ethereum.removeListener?.('chainChanged', handleChain);
    };
  }, []);

  const [offers, setOffers] = useState([]);
  const [offersLoading, setOffersLoading] = useState(true);
  const [offersError, setOffersError] = useState('');
  const [myReservations, setMyReservations] = useState([]);
  const [businessReservations, setBusinessReservations] = useState([]);
  const [businessReservationError, setBusinessReservationError] = useState('');
  const [completingReservation, setCompletingReservation] = useState('');
  const [publishError, setPublishError] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [businessSubscription, setBusinessSubscription] = useState(null);
  const [subscriptionError, setSubscriptionError] = useState('');
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [reservationError, setReservationError] = useState('');
  const [adminOffers, setAdminOffers] = useState([]);
  const [adminAllOffers, setAdminAllOffers] = useState([]);
  const [adminOffersError, setAdminOffersError] = useState('');
  const [adminReviewingOffer, setAdminReviewingOffer] = useState('');
  const [adminSubscriptions, setAdminSubscriptions] = useState(null);
  const [adminSubscriptionsError, setAdminSubscriptionsError] = useState('');
  const [withdrawingSubscriptionRevenue, setWithdrawingSubscriptionRevenue] = useState(false);
  const [myOffers, setMyOffers] = useState([]);

  const loadOffers = async () => {
    try {
      const response = await fetch('/api/offers', { cache: 'no-store', headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || t.offersLoadError);
      setOffers(data.offers);
      setOffersError('');
    } catch (error) {
      setOffersError(error.message || t.offersLoadError);
    } finally { setOffersLoading(false); }
  };

  const loadMyReservations = async () => {
    const response = await fetch('/api/reservations/mine', { headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || t.reservationsLoadError);
    setMyReservations(data.reservations || []);
  };

  const loadBusinessSubscription = async () => {
    try {
      const response = await fetch('/api/subscriptions/me', { headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || t.errCheckSub);
      setBusinessSubscription(data);
      setSubscriptionError('');
    } catch (error) {
      setBusinessSubscription(null);
      setSubscriptionError(error.message || t.errCheckSub);
    }
  };

  const loadMyOffers = async () => {
    try {
      const response = await fetch('/api/offers/mine', { headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` } });
      const data = await response.json();
      if (response.ok) setMyOffers(data.offers || []);
    } catch { /* Keep the existing merchant offer list visible. */ }
  };

  const loadAdminOffers = async () => {
    try {
      const response = await fetch('/api/admin/offers/pending', { headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || t.adminPendingLoadError);
      setAdminOffers(data.offers || []);
      setAdminOffersError('');
    } catch (error) { setAdminOffersError(error.message || t.adminPendingLoadError); }
  };

  const loadAdminAllOffers = async () => {
    try {
      const response = await fetch('/api/admin/offers/all', { headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || t.adminAllLoadError);
      setAdminAllOffers(data.offers || []);
    } catch (error) { setAdminOffersError(error.message || t.adminAllLoadError); }
  };

  const loadAdminSubscriptions = async () => {
    try {
      const response = await fetch('/api/admin/subscriptions', { headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || t.adminSubsLoadError);
      setAdminSubscriptions(data);
      setAdminSubscriptionsError('');
    } catch (error) { setAdminSubscriptionsError(error.message || t.adminSubsLoadError); }
  };

  const handleAdminDeleteOffer = async (offer) => {
    if (!window.confirm(t.confirmRemoveOffer.replace('{title}', offer.title))) return;
    setAdminReviewingOffer(offer.chainOfferId);
    setAdminOffersError('');
    try {
      const response = await fetch(`/api/admin/offers/${offer.chainOfferId}`, {
        method: 'DELETE', headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || t.adminRemoveError);
      setAdminAllOffers((current) => current.map((item) => item.chainOfferId === offer.chainOfferId ? data.offer : item));
      setAdminOffers((current) => current.filter((item) => item.chainOfferId !== offer.chainOfferId));
      await loadOffers();
    } catch (error) { setAdminOffersError(error.message || t.adminRemoveError); }
    finally { setAdminReviewingOffer(''); }
  };

  const handleWithdrawSubscriptionRevenue = async () => {
    setAdminSubscriptionsError('');
    setWithdrawingSubscriptionRevenue(true);
    try {
      if (!walletAddress) throw new Error(t.adminOwnerWalletError);
      if (walletChainId !== FUJI_CHAIN_ID) throw new Error(t.errSwitchFujiNetwork);
      const { contract } = await getMarketplaceContract();
      const [owner, revenue] = await Promise.all([contract.owner(), contract.subscriptionRevenue()]);
      if (owner.toLowerCase() !== walletAddress.toLowerCase()) throw new Error(t.adminNotOwnerError);
      if (revenue === 0n) throw new Error(t.adminNoRevenueError);
      const transaction = await contract.withdrawSubscriptionRevenue(walletAddress, revenue);
      await transaction.wait();
      await loadAdminSubscriptions();
    } catch (error) {
      setAdminSubscriptionsError(error.code === 4001 ? t.txRejectedMetaMask : error.message || t.withdrawError);
    } finally { setWithdrawingSubscriptionRevenue(false); }
  };

  useEffect(() => {
    if (!account || activeTab !== 'user') return undefined;
    let cancelled = false;
    const fetchOffers = async () => {
      try {
        const response = await fetch('/api/offers', { cache: 'no-store', headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` } });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || t.offersLoadError);
        if (!cancelled) { setOffers(data.offers); setOffersError(''); }
      } catch (error) {
        if (!cancelled) setOffersError(error.message || t.offersLoadError);
      } finally { if (!cancelled) setOffersLoading(false); }
    };
    void fetchOffers();
    const interval = window.setInterval(fetchOffers, 5000);
    return () => { cancelled = true; window.clearInterval(interval); };
  }, [account, activeTab, t.offersLoadError]);

  useEffect(() => {
    if (account?.role !== 'user') return undefined;
    let cancelled = false;
    const refreshReservations = () => fetch('/api/reservations/mine', { headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` } })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.message); return data.reservations || []; })
      .then((reservations) => { if (!cancelled) setMyReservations(reservations); })
      .catch(() => {});
    void refreshReservations();
    const interval = activeTab === 'user' ? window.setInterval(refreshReservations, 15000) : undefined;
    return () => { cancelled = true; if (interval) window.clearInterval(interval); };
  }, [account, activeTab]);

  useEffect(() => {
    if (account?.role !== 'business' || activeTab !== 'merchant') return undefined;
    let cancelled = false;
    fetch('/api/reservations/business', { headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` } })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.message); return data.reservations || []; })
      .then((reservations) => { if (!cancelled) { setBusinessReservations(reservations); setBusinessReservationError(''); } })
      .catch((error) => { if (!cancelled) setBusinessReservationError(error.message || t.reservationsLoadError); });
    return () => { cancelled = true; };
  }, [account, activeTab, t.reservationsLoadError]);

  useEffect(() => {
    if (account?.role === 'business' && activeTab === 'merchant') void loadBusinessSubscription();
  }, [account, activeTab]);

  useEffect(() => {
    if (account?.role !== 'business' || !['merchant', 'myOffers'].includes(activeTab)) return undefined;
    void loadMyOffers();
    if (activeTab !== 'myOffers') return undefined;
    const interval = window.setInterval(() => { void loadMyOffers(); }, 12000);
    return () => window.clearInterval(interval);
  }, [account, activeTab]);

  useEffect(() => {
    if (account?.role === 'admin' && activeTab === 'admin') {
      void loadAdminOffers();
      void loadAdminAllOffers();
      void loadAdminSubscriptions();
    }
  }, [account, activeTab]);

  const handleWalletConnect = async () => {
    setWalletBusy(true); setWalletError('');
    try {
      const wallet = await connectMetaMask();
      setWalletAddress(wallet.address); setWalletChainId(wallet.chainId);
    } catch (error) { setWalletError(error.message || t.walletConnectError); }
    finally { setWalletBusy(false); }
  };

  const handleWalletSwitch = async () => {
    setWalletBusy(true); setWalletError('');
    try {
      const wallet = await switchMetaMaskToFuji();
      setWalletAddress(wallet.address); setWalletChainId(wallet.chainId);
    } catch (error) { setWalletError(error.message || t.walletSwitchError); }
    finally { setWalletBusy(false); }
  };

  const handleSubscribe = async () => {
    setSubscriptionError('');
    setIsSubscribing(true);
    try {
      if (!walletAddress) throw new Error(t.errConnectBizWallet);
      if (walletChainId !== FUJI_CHAIN_ID) throw new Error(t.errSwitchFujiNetwork);
      if (businessSubscription?.active && businessSubscription.walletAddress?.toLowerCase() !== walletAddress.toLowerCase()) throw new Error(t.errUseActiveSubWallet);
      const { contract } = await getMarketplaceContract();
      const fee = await contract.SUBSCRIPTION_FEE();
      const transaction = await contract.subscribe({ value: fee });
      const receipt = await transaction.wait();
      const response = await fetch('/api/subscriptions/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('zw-token')}` },
        body: JSON.stringify({ txHash: receipt.hash, walletAddress }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(`${data.message || t.errConfirmSub} Tx: ${receipt.hash}`);
      setBusinessSubscription((current) => ({ ...current, active: true, expiresAt: data.expiresAt }));
      await loadBusinessSubscription();
    } catch (error) {
      setSubscriptionError(error.code === 4001 ? t.errPaymentRejected : error.message || t.errPaySub);
    } finally { setIsSubscribing(false); }
  };

  const handleAdminOfferDecision = async (offer, decision) => {
    const reason = decision === 'reject' ? window.prompt(t.rejectReasonPrompt, '') : '';
    if (reason === null) return;
    setAdminReviewingOffer(offer.chainOfferId);
    setAdminOffersError('');
    try {
      const response = await fetch(`/api/admin/offers/${offer.chainOfferId}/${decision}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('zw-token')}` },
        body: JSON.stringify({ reason }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || t.adminDecisionSaveError);
      setAdminOffers((current) => current.filter((item) => item.chainOfferId !== offer.chainOfferId));
      if (data.offer) {
        setAdminAllOffers((current) => current.map((item) => item.chainOfferId === offer.chainOfferId ? { ...item, ...data.offer } : item));
      }
      if (decision === 'approve') await loadOffers();
    } catch (error) { setAdminOffersError(error.message || t.adminDecisionSaveError); }
    finally { setAdminReviewingOffer(''); }
  };

  const handleAuth = async (event) => {
    event.preventDefault();
    setAuthError(''); setAuthBusy(true);
    const form = new FormData(event.currentTarget);
    const payload = { email: form.get('email'), password: form.get('password'), role: authRole };
    if (authMode === 'register') Object.assign(payload, {
      name: form.get('name'), phone: form.get('phone'), address: form.get('address'),
      userType: authRole === 'user' ? authUserType : undefined,
      businessName: authRole === 'business' ? form.get('businessName') : undefined,
    });
    try {
      const response = await fetch(`/api/auth/${authMode}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || t.authGenericError);
      localStorage.setItem('zw-token', data.token); setAccount(data.account); setMyReservations([]); setBusinessReservations([]);
      setActiveTab(data.account.role === 'admin' ? 'admin' : data.account.role === 'business' ? 'merchant' : 'user');
    } catch (error) { setAuthError(error.message === 'Failed to fetch' ? t.serverUnavailableError : error.message); }
    finally { setAuthBusy(false); }
  };

  // State for Merchant flow
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiDetected, setAiDetected] = useState(false);
  const [published, setPublished] = useState(false);
  const [offerDraft, setOfferDraft] = useState(() => ({
    title: translations[localStorage.getItem('zw-lang') === 'en' ? 'en' : 'mk'].defaultOfferTitle,
    count: translations[localStorage.getItem('zw-lang') === 'en' ? 'en' : 'mk'].defaultOfferCount,
    originalPrice: '420',
    price: '60',
    quantity: '2',
    pickupHours: '2',
  }));

  // State for User flow
  const [selectedOffer, setSelectedOffer] = useState(null);
  const [_isReserving, setIsReserving] = useState(false);
  const [voucher, setVoucher] = useState(null);

  // Simulate AI Scan
  const handleAiScan = () => {
    setIsAnalyzing(true);
    setTimeout(() => {
      setIsAnalyzing(false);
      setAiDetected(true);
    }, 1500);
  };

  // Publish Offer
  const handlePublish = async () => {
    setPublishError('');
    setIsPublishing(true);
    try {
      if (!walletAddress) throw new Error(t.errConnectWalletFirst);
      if (walletChainId !== FUJI_CHAIN_ID) throw new Error(t.errSwitchFujiNetwork);
      if (!businessSubscription?.active) throw new Error(t.errPaySubBeforePublish);
      if (businessSubscription.walletAddress?.toLowerCase() !== walletAddress.toLowerCase()) throw new Error(t.errUseSubWalletPublish);
      const { signer } = await getMarketplaceContract();
      const quantity = Number(offerDraft.quantity);
      const originalPrice = Number(offerDraft.originalPrice);
      const price = Number(offerDraft.price);
      const priceWei = mkdToWei(offerDraft.price);
      const deadline = Math.floor(Date.now() / 1000) + Number(offerDraft.pickupHours) * 60 * 60;
      const draftResponse = await fetch('/api/offers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('zw-token')}` },
        body: JSON.stringify({
          title: offerDraft.title,
          count: offerDraft.count,
          originalPrice,
          price,
          quantity,
          pickupDeadline: new Date(deadline * 1000).toISOString(),
          image: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&q=80&w=600',
        }),
      });
      const draftData = await draftResponse.json();
      if (!draftResponse.ok) throw new Error(draftData.message || t.errPrepareOffer);
      const offer = draftData.offer;
      const signature = await signer.signTypedData(
        { name: 'ZeroWasteMarketplace', version: '3', chainId: Number(FUJI_CHAIN_ID), verifyingContract: MARKETPLACE_ADDRESS },
        { Offer: [
          { name: 'offerId', type: 'bytes32' },
          { name: 'merchant', type: 'address' },
          { name: 'detailsHash', type: 'bytes32' },
          { name: 'priceWei', type: 'uint256' },
          { name: 'quantity', type: 'uint32' },
          { name: 'pickupDeadline', type: 'uint64' },
        ] },
        { offerId: offer.chainOfferId, merchant: walletAddress, detailsHash: offer.detailsHash, priceWei, quantity, pickupDeadline: deadline },
      );
      const confirmResponse = await fetch(`/api/offers/${offer.chainOfferId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('zw-token')}` },
        body: JSON.stringify({ signature, walletAddress }),
      });
      const confirmData = await confirmResponse.json();
      if (!confirmResponse.ok) throw new Error(confirmData.message || t.errConfirmOfferSig);
      setPublished(true);
      setAiDetected(false);
      await loadMyOffers();
      setActiveTab('myOffers');
      await loadOffers();
      setTimeout(() => setPublished(false), 2500);
    } catch (error) {
      setPublishError(error.code === 4001 ? t.errSigRejected : error.message || t.errPublishFailed);
    } finally { setIsPublishing(false); }
  };

  const handleReserve = async (offer) => {
    setSelectedOffer(offer);
    setVoucher(null);
    setReservationError('');
    setIsReserving(true);
    let intentId = '';
    let paymentTxHash = '';
    try {
      if (!walletAddress) throw new Error(t.errConnectWalletReserve);
      if (walletChainId !== FUJI_CHAIN_ID) throw new Error(t.errSwitchFujiNetwork);
      if (walletAddress.toLowerCase() === offer.merchantWallet?.toLowerCase()) throw new Error(t.errOwnMerchantWallet);
      const token = localStorage.getItem('zw-token');
      const intentResponse = await fetch(`/api/offers/${offer.chainOfferId}/purchases/intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ walletAddress }),
      });
      const intentData = await intentResponse.json();
      if (!intentResponse.ok) throw new Error(intentData.message || t.errPreparePurchase);
      intentId = intentData.intentId;
      if (intentData.merchantWallet?.toLowerCase() !== offer.merchantWallet?.toLowerCase() || intentData.priceWei !== offer.priceWei) throw new Error(t.errPaymentDetailsChanged);
      const { signer } = await getMarketplaceContract();
      if ((await signer.getAddress()).toLowerCase() !== walletAddress.toLowerCase()) throw new Error(t.errAccountChanged);
      const transaction = await signer.sendTransaction({ to: intentData.merchantWallet, value: BigInt(intentData.priceWei) });
      const receipt = await transaction.wait();
      paymentTxHash = receipt.hash;
      const response = await fetch(`/api/offers/${offer.chainOfferId}/purchases/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ intentId, txHash: receipt.hash, walletAddress }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(`${data.message || t.errSavePurchase} Tx: ${receipt.hash}`);
      setVoucher({
        id: `ZW-${receipt.hash.slice(2, 10).toUpperCase()}`,
        offer,
        txHash: receipt.hash,
        ticketToken: data.reservation.ticketToken,
        amountPaidMkd: offer.priceMkd || offer.price,
        status: 'active',
      });
      await loadOffers();
      await loadMyReservations().catch(() => {});
    } catch (error) {
      if (intentId && !paymentTxHash) {
        fetch(`/api/offers/${offer.chainOfferId}/purchases/intent/${intentId}/cancel`, {
          method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('zw-token')}` },
        }).catch(() => {});
      }
      setReservationError(paymentTxHash ? t.errPurchaseSavedWarning.replace('{tx}', paymentTxHash) : error.code === 4001 ? t.txRejectedMetaMask : error.message || t.errPurchaseFailed);
      setIsReserving(false);
    } finally { setIsReserving(false); }
  };

  const handleCompleteReservation = async (reservation) => {
    setCompletingReservation(reservation.id);
    setBusinessReservationError('');
    try {
      let txHash;
      let merchantWallet = reservation.offer?.merchantWallet || walletAddress;
      if (reservation.paymentMethod !== 'direct') {
        if (!walletAddress) throw new Error(t.errConnectBizWallet);
        if (walletChainId !== FUJI_CHAIN_ID) throw new Error(t.errSwitchFujiNetwork);
        const { contract } = await getMarketplaceContract();
        const transaction = await contract.markCollected(reservation.chainReservationId);
        const receipt = await transaction.wait();
        txHash = receipt.hash;
        merchantWallet = walletAddress;
      }
      const response = await fetch(`/api/reservations/${reservation.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('zw-token')}` },
        body: JSON.stringify({ txHash, walletAddress: merchantWallet }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(`${data.message || t.errConfirmPickup}${txHash ? ` Tx: ${txHash}` : ''}`);
      setBusinessReservations((current) => current.map((item) => item.id === reservation.id ? { ...item, status: 'completed', completionTxHash: data.completionTxHash } : item));
      await loadOffers();
    } catch (error) {
      setBusinessReservationError(error.code === 4001 ? t.txRejectedMetaMask : error.message || t.errPickupFailed);
    } finally { setCompletingReservation(''); }
  };

  const ticketToken = new URLSearchParams(window.location.search).get('ticket');
  if (ticketToken) return <PurchaseTicket token={ticketToken} lang={lang} onChangeLang={handleLanguageChange} t={t} />;
  if (!authReady) return <div className="min-h-screen bg-slate-900 text-emerald-400 flex items-center justify-center">{t.checkingSession}</div>;
  if (!account) return (
    <div className="auth-screen">
      <form onSubmit={handleAuth} className="auth-card">
        <div className="auth-lang-row">
          <LanguageToggle lang={lang} onChange={handleLanguageChange} ariaLabel={t.langSwitchAria} />
        </div>
        <div className="auth-heading"><div className="auth-logo"><Leaf className="w-7 h-7" /></div><h1>ZeroWaste AI</h1><p>{authMode === 'register' ? t.authRegisterSubtitle : t.authLoginSubtitle}</p></div>
        <div className="auth-roles">
          {[['user', t.roleUser], ['business', t.roleBusiness]].map(([role, label]) => <button type="button" key={role} onClick={() => setAuthRole(role)} className={`auth-role ${authRole === role ? 'selected' : ''}`}>{role === 'user' ? '👤 ' : '🏪 '}{label}</button>)}
        </div>
        {authMode === 'register' && <>
          <label className="block text-sm text-slate-300">{t.fieldFullName}<input name="name" required maxLength="100" autoComplete="name" className="auth-input" /></label>
          {authRole === 'user' ? <fieldset className="space-y-2"><legend className="text-sm text-slate-300 mb-2">{t.fieldUserTypeLegend}</legend><label className="choice-row"><input type="radio" name="userType" checked={authUserType === 'citizen'} onChange={() => setAuthUserType('citizen')} /> {t.userTypeCitizen}</label><label className="choice-row"><input type="radio" name="userType" checked={authUserType === 'social_case'} onChange={() => setAuthUserType('social_case')} /> {t.userTypeSocialCase}</label></fieldset> : <label className="block text-sm text-slate-300">{t.fieldBusinessName}<input name="businessName" required maxLength="120" autoComplete="organization" className="auth-input" /></label>}
          <label className="block text-sm text-slate-300">{t.fieldPhone}<input name="phone" type="tel" maxLength="30" autoComplete="tel" className="auth-input" /></label>
          <label className="block text-sm text-slate-300">{t.fieldAddress}<input name="address" maxLength="250" autoComplete="street-address" className="auth-input" /></label>
        </>}
        <label className="block text-sm text-slate-300">{t.fieldEmail}<input name="email" type="email" required autoComplete="email" className="auth-input" /></label>
        <label className="block text-sm text-slate-300">{t.fieldPassword}<input name="password" type="password" required minLength={authMode === 'register' ? 8 : 1} autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} className="auth-input" />{authMode === 'register' && <span className="text-xs text-slate-500">{t.passwordHint}</span>}</label>
        {authError && <p role="alert" className="text-sm text-rose-300 bg-rose-950/50 border border-rose-900 rounded-xl p-3">{authError}</p>}
        <button disabled={authBusy} className="auth-submit">{authBusy ? t.pleaseWait : authMode === 'register' ? t.createAccount : t.signIn}</button>
        <p className="text-center text-sm text-slate-400">{authMode === 'register' ? t.alreadyHaveAccount : t.noAccountYet} <button type="button" onClick={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setAuthError(''); }} className="text-emerald-400 font-semibold">{authMode === 'register' ? t.signIn : t.registerLink}</button></p>
      </form>
    </div>
  );
  
  return (
    <div className="app-shell min-h-screen bg-slate-900 text-slate-100 font-sans pb-12">
      {/* HEADER / NAVIGATION */}
      <header className="app-header sticky top-0 z-50">
        <div className="header-inner max-w-6xl mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="brand-lockup flex items-center gap-3">
            <div className="brand-mark bg-emerald-500 text-slate-950 p-2 rounded-xl font-bold flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Leaf className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight bg-gradient-to-r from-emerald-400 to-teal-200 bg-clip-text text-transparent">
                ZeroWaste AI
              </h1>
              <p className="text-xs text-slate-400">{account.name} · {account.role === 'business' ? account.businessName : account.role === 'admin' ? t.roleAdminLabel : account.userType === 'social_case' ? t.userTypeSocialCase : t.userTypeCitizen}</p>
            </div>
          </div>
          <LanguageToggle lang={lang} onChange={handleLanguageChange} className="header-lang-toggle" ariaLabel={t.langSwitchAria} />
          <button onClick={() => { localStorage.removeItem('zw-token'); setAccount(null); setMyReservations([]); setBusinessReservations([]); }} className="logout-button flex items-center gap-2 text-xs text-slate-400 hover:text-white"><LogOut className="w-4 h-4" /> {t.logout}</button>

          <div className="wallet-controls">
            {walletAddress ? <>
              <span className={`wallet-chip ${walletChainId === FUJI_CHAIN_ID ? 'wallet-chip-ready' : 'wallet-chip-warn'}`} title={walletAddress}>
                <span className="wallet-dot" /> {walletAddress.slice(0, 6)}…{walletAddress.slice(-4)} · {walletChainId === FUJI_CHAIN_ID ? 'Fuji' : `Chain ${walletChainId?.toString() || '?'}`}
              </span>
              {walletChainId !== FUJI_CHAIN_ID && <button onClick={handleWalletSwitch} disabled={walletBusy} className="wallet-action">{walletBusy ? t.waitShort : t.switchToFuji}</button>}
            </> : <button onClick={handleWalletConnect} disabled={walletBusy} className="wallet-action">{walletBusy ? t.connectingWallet : t.connectMetaMask}</button>}
            {walletError && <span role="alert" className="wallet-error">{walletError}</span>}
            {!MARKETPLACE_ADDRESS && <span className="contract-status">{t.contractAwaitingDeploy}</span>}
          </div>

          {/* ROLE SWITCHER */}
          <div className="app-tabs flex bg-slate-900/80 p-1 rounded-xl border border-slate-700/80 text-xs sm:text-sm">
            <button
              onClick={() => setActiveTab('user')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-medium transition-all ${
                activeTab === 'user' 
                  ? 'bg-emerald-500 text-slate-950 shadow-md font-semibold' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Home className="w-4 h-4" />
              {t.tabHome}
            </button>
            {account.role === 'user' && <button
              onClick={() => { void loadMyReservations(); setActiveTab('cart'); }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-medium transition-all ${activeTab === 'cart' ? 'bg-emerald-500 text-slate-950 shadow-md font-semibold' : 'text-slate-400 hover:text-white'}`}
            >
              <ShoppingBag className="w-4 h-4" /> {t.tabMyOrders} <span className="rounded-full bg-slate-700/70 px-1.5 text-[10px]">{myReservations.filter((item) => ['active', 'completed'].includes(item.status)).length}</span>
            </button>}
            {account.role === 'business' && <button
              onClick={() => setActiveTab('merchant')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-medium transition-all ${
                activeTab === 'merchant' 
                  ? 'bg-emerald-500 text-slate-950 shadow-md font-semibold' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Camera className="w-4 h-4" />
              {t.tabPostOffer}
            </button>}
            {account.role === 'business' && <button
              onClick={() => { void loadMyOffers(); setActiveTab('myOffers'); }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-medium transition-all ${activeTab === 'myOffers' ? 'bg-emerald-500 text-slate-950 shadow-md font-semibold' : 'text-slate-400 hover:text-white'}`}
            >
              <ShoppingBag className="w-4 h-4" /> {t.tabMyOffers}
            </button>}
            {account.role === 'admin' && <button
              onClick={() => setActiveTab('admin')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-medium transition-all ${activeTab === 'admin' ? 'bg-emerald-500 text-slate-950 shadow-md font-semibold' : 'text-slate-400 hover:text-white'}`}
            >
              <ShieldCheck className="w-4 h-4" /> {t.tabAdmin}
            </button>}
            <button
              onClick={() => setActiveTab('esg')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-medium transition-all ${
                activeTab === 'esg' 
                  ? 'bg-emerald-500 text-slate-950 shadow-md font-semibold' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Building2 className="w-4 h-4" />
              {t.tabEsg}
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="page-container max-w-6xl mx-auto px-4 mt-6">

        {/* ------------------ VIEW 1: USER / CITIZEN ------------------ */}
        {activeTab === 'user' && (
          <div className="view-panel user-view space-y-6">
            {/* HERO BANNER */}
              <div className="hero-panel reveal bg-gradient-to-r from-emerald-900/40 via-slate-800 to-slate-800 border border-emerald-500/30 rounded-2xl p-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                <ShoppingBag className="w-48 h-48 text-emerald-400" />
              </div>
              <div className="max-w-xl space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <Zap className="w-3.5 h-3.5" /> {t.heroBadge}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  {t.heroTitle}
                </h2>
                <p className="text-slate-300 text-sm">
                  {t.heroSubtitle}
                </p>
              </div>
            </div>

            {/* MAP & OFFERS GRID */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* MOCK MAP */}
              <div className="map-panel reveal lg:col-span-1 bg-slate-800 rounded-2xl p-4 border border-slate-700 flex flex-col h-[320px] lg:h-auto">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-emerald-400" /> {t.mapTitle}
                  </h3>
                  <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded">{offers.length} {t.offersCountLabel}</span>
                </div>
                
                {/* Visual Map Representation */}
                <div className="relative flex-1 bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
                  {/* Decorative Map Lines */}
                  <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:16px_16px]"></div>
                  
                  {offers.slice(0, 3).map((offer, index) => <div key={offer.id} className={`map-pin map-pin-${index + 1}`}>
                    <div>{offer.price} {t.currency}</div><MapPin className="w-7 h-7 text-emerald-300" />
                  </div>)}

                  <p className="text-xs text-slate-500 relative z-10 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-slate-800">
                    {offers.length ? t.mapActiveOffers : t.mapSoonOffers}
                  </p>
                </div>
              </div>

              {/* OFFERS LIST */}
              <div className="lg:col-span-2 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-semibold text-lg flex items-center gap-2">
                    <ShoppingBag className="w-5 h-5 text-emerald-400" /> {t.nearbyOffersTitle}
                  </h3>
                  <button type="button" className="reservation-complete-button" onClick={loadOffers}>{t.refreshOffers}</button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!offersLoading && offers.length === 0 && <div className="empty-offers">{offersError ? <><ShieldCheck className="w-6 h-6" /><p>{offersError}</p></> : <><Leaf className="w-7 h-7" /><h4>{t.noActiveOffersTitle}</h4><p>{t.noActiveOffersBody}</p></>}</div>}
                  {offers.map((offer) => {
                    const myReservation = myReservations.find((reservation) => reservation.chainOfferId === offer.chainOfferId && ['active', 'completed'].includes(reservation.status));
                    const isPurchased = myReservation?.status === 'completed';
                    const isReserved = myReservation?.status === 'active';
                    const isSoldOut = offer.available <= 0;
                    const canReserve = account.role === 'user' && !myReservation && !isSoldOut && Boolean(MARKETPLACE_ADDRESS);
                    return (
                    <div key={offer.id} className={`offer-card reveal bg-slate-800 border border-slate-700/80 hover:border-emerald-500/50 transition-all rounded-2xl overflow-hidden flex flex-col justify-between group ${isSoldOut ? 'offer-card-soldout' : ''}`}>
                      <div>
                        <div className="relative h-36 overflow-hidden bg-slate-950">
                          <img 
                            src={offer.image} 
                            alt={offer.title} 
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute top-2 right-2 bg-slate-900/90 backdrop-blur text-emerald-400 text-xs font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1 border border-emerald-500/30">
                            <Clock className="w-3.5 h-3.5" /> {offer.timer}
                          </div>
                          <div className="absolute bottom-2 left-2 bg-emerald-500 text-slate-950 text-xs font-bold px-2 py-0.5 rounded">
                            {offer.count}
                          </div>
                          {(isPurchased || isReserved || isSoldOut) && <span className={`offer-status-badge ${isPurchased ? 'offer-status-purchased' : isReserved ? 'offer-status-reserved' : 'offer-status-soldout'}`}>
                            {isPurchased ? t.badgePickedUp : isReserved ? t.badgePaid : t.badgeSoldOut}
                          </span>}
                        </div>

                        <div className="p-4 space-y-2">
                          <p className="text-xs text-slate-400 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-500" /> {offer.store}
                          </p>
                          <h4 className="font-bold text-base text-white group-hover:text-emerald-300 transition-colors">
                            {offer.title}
                          </h4>
                          <p className="offer-availability">{t.availablePrefix} <strong>{offer.available}</strong> {t.availableOf} {offer.quantity}</p>
                          
                          <div className="flex items-baseline gap-2 pt-1">
                            <span className="text-2xl font-black text-emerald-400">{offer.priceMkd || offer.price} {t.currency}</span>
                            <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-1.5 py-0.5 rounded font-bold border border-emerald-500/20">
                              -{offer.originalPrice > 0 ? Math.round((1 - offer.price / offer.originalPrice) * 100) : 0}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 pt-0">
                        <button
                          onClick={() => { if (!canReserve) return; if (!walletAddress) handleWalletConnect(); else if (walletChainId !== FUJI_CHAIN_ID) handleWalletSwitch(); else handleReserve(offer); }}
                          disabled={!canReserve || _isReserving}
                          className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2.5 rounded-xl transition-colors flex items-center justify-center gap-2 text-sm shadow-md shadow-emerald-500/10"
                        >
                          <Coins className="w-4 h-4" /> {account.role === 'business' ? t.btnMarketOffer : isPurchased ? t.btnPurchased : isReserved ? t.btnPaidShowQr : isSoldOut ? t.btnSoldOut : !MARKETPLACE_ADDRESS ? t.btnContractPending : !walletAddress ? t.connectMetaMask : walletChainId !== FUJI_CHAIN_ID ? t.switchToFuji : `${t.btnBuyPrefix} ${offer.priceMkd || offer.price} ${t.currency}`}
                        </button>
                      </div>
                    </div>
                  )})}
                </div>
              </div>

            </div>
          </div>
        )}

        {activeTab === 'cart' && account.role === 'user' && (
          <section className="view-panel max-w-4xl mx-auto space-y-5">
            <div className="merchant-panel reveal bg-slate-800 border border-emerald-500/30 rounded-2xl p-6">
              <h2 className="text-xl font-bold flex items-center gap-2"><ShoppingBag className="w-5 h-5 text-emerald-400" /> {t.myOrdersTitle}</h2>
              <p className="text-sm text-slate-300 mt-2">{t.myOrdersDesc}</p>
            </div>
            {reservationError && <p role="alert" className="reservation-error">{reservationError}</p>}
            {myReservations.filter((item) => ['active', 'completed'].includes(item.status)).length === 0 ? (
              <div className="empty-offers"><ShoppingBag className="w-7 h-7" /><h3>{t.noOrdersTitle}</h3><p>{t.noOrdersBody}</p></div>
            ) : myReservations.filter((item) => ['active', 'completed'].includes(item.status)).map((reservation) => (
              <article key={reservation.id} className="reservation-row">
                <div className="reservation-details">
                  <span className="reservation-state reservation-state-complete">{reservation.status === 'completed' ? t.badgePickedUp : t.btnPurchased.toUpperCase()}</span>
                  <h3>{reservation.offer?.title || t.defaultPackageName}</h3>
                  <p>{reservation.offer?.store} · {reservation.offer?.count} · {reservation.amountPaidMkd || reservation.offer?.priceMkd} {t.currency}</p>
                  <p className="text-xs text-slate-500">{t.directPaymentNote} {reservation.chainTxHash?.slice(0, 12)}…</p>
                </div>
                <button type="button" className="reservation-complete-button" onClick={() => { setSelectedOffer(reservation.offer); setVoucher({
                  id: `ZW-${reservation.chainReservationId}`,
                  offer: reservation.offer,
                  txHash: reservation.chainTxHash,
                  ticketToken: reservation.ticketToken,
                  amountPaidMkd: reservation.amountPaidMkd || reservation.offer?.priceMkd,
                  status: reservation.status,
                }); }}>{t.showQr}</button>
              </article>
            ))}
          </section>
        )}

        {activeTab === 'admin' && account.role === 'admin' && (
          <section className="view-panel max-w-4xl mx-auto space-y-5">
            <div className="merchant-panel reveal bg-slate-800 border border-emerald-500/30 rounded-2xl p-6 space-y-2">
              <h2 className="text-xl font-bold flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-emerald-400" /> {t.adminReviewTitle}</h2>
              <p className="text-sm text-slate-300">{t.adminReviewDesc}</p>
              <button type="button" className="reservation-complete-button" onClick={loadAdminOffers}>{t.refreshList}</button>
              {adminOffersError && <p role="alert" className="publish-error">{adminOffersError}</p>}
            </div>
            <div className="merchant-panel reveal bg-slate-800 border border-slate-700 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">{t.adminSubsTitle}</h2>
                  <p className="text-sm text-slate-400">{t.adminSubsDesc}</p>
                  {adminSubscriptions && <p className="text-emerald-300 font-semibold mt-2">{t.adminContractSummaryPrefix} {adminSubscriptions.revenueMkd} {t.currency} ({adminSubscriptions.revenueAvax} AVAX) · {t.adminContractFeeLabel} {adminSubscriptions.monthlyFeeMkd} {t.currency}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="reservation-complete-button" onClick={loadAdminSubscriptions}>{t.refreshSubs}</button>
                  <button type="button" className="reservation-complete-button" disabled={withdrawingSubscriptionRevenue || !adminSubscriptions?.revenueAvax || Number(adminSubscriptions.revenueAvax) <= 0} onClick={handleWithdrawSubscriptionRevenue}>
                    {withdrawingSubscriptionRevenue ? t.withdrawingRevenue : t.withdrawRevenueBtn}
                  </button>
                </div>
              </div>
              {adminSubscriptionsError && <p role="alert" className="publish-error">{adminSubscriptionsError}</p>}
              {adminSubscriptions?.businesses?.length ? <div className="space-y-2">
                {adminSubscriptions.businesses.map((business) => <article key={business.email} className="reservation-row">
                  <div className="reservation-details">
                    <span className={`reservation-state ${business.active ? 'reservation-state-complete' : 'reservation-state-active'}`}>{business.active ? t.subActiveBadge : t.subInactiveBadge}</span>
                    <h3>{business.name}</h3>
                    <p>{business.email}{business.expiresAt ? ` · ${t.validUntil} ${new Date(business.expiresAt).toLocaleString(locale)}` : ''}</p>
                    {business.walletAddress && <code>{business.walletAddress}</code>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {business.txHash && <a className="reservation-complete-button" href={`https://build.avax.network/explorer/fuji/c-chain/tx/${business.txHash}`} target="_blank" rel="noreferrer">{t.viewPayment}</a>}
                  </div>
                </article>)}
              </div> : !adminSubscriptionsError && <p className="text-sm text-slate-400">{t.noBusinessAccounts}</p>}
            </div>
            {adminOffers.length === 0 ? <div className="empty-offers"><CheckCircle2 className="w-7 h-7" /><h3>{t.noOffersToReviewTitle}</h3><p>{t.noOffersToReviewBody}</p></div> : adminOffers.map((offer) => <article key={offer.chainOfferId} className="merchant-panel reveal bg-slate-800 border border-slate-700 rounded-2xl p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-4">
                <img src={offer.image} alt={offer.title} className="w-full h-32 object-cover rounded-xl bg-slate-950" />
                <div className="space-y-2">
                  <span className="offer-status-badge offer-status-reserved">{t.awaitingApprovalBadge}</span>
                  <h3 className="text-lg font-bold text-white">{offer.title}</h3>
                  <p className="text-sm text-slate-300">{offer.count}</p>
                  <p className="text-emerald-300 font-bold">{t.priceLabel} {offer.priceMkd || offer.price} {t.currency} · {t.quantityLabel} {offer.quantity}</p>
                  <p className="text-xs text-slate-400">{t.businessLabel} {offer.business} · {offer.businessEmail}{offer.businessContact ? ` · ${offer.businessContact}` : ''}</p>
                  <p className="text-xs text-slate-400">{t.pickupUntilLabel} {new Date(offer.pickupDeadline).toLocaleString(locale)}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button type="button" className="reservation-complete-button admin-offer-approve" disabled={adminReviewingOffer === offer.chainOfferId} onClick={() => handleAdminOfferDecision(offer, 'approve')}>{adminReviewingOffer === offer.chainOfferId ? t.savingShort : t.approveAndPublish}</button>
                <button type="button" className="reservation-complete-button admin-offer-reject" disabled={adminReviewingOffer === offer.chainOfferId} onClick={() => handleAdminOfferDecision(offer, 'reject')}>{t.rejectBtn}</button>
              </div>
            </article>)}
            <div className="merchant-panel reveal bg-slate-800 border border-slate-700 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-lg font-bold">{t.allOffersTitle}</h2><p className="text-sm text-slate-400">{t.allOffersDesc}</p></div>
                <button type="button" className="reservation-complete-button" onClick={loadAdminAllOffers}>{t.refreshOffersShort}</button>
              </div>
              {adminAllOffers.map((offer) => <article key={offer.chainOfferId} className="reservation-row">
                <div className="reservation-details">
                  <span className={`reservation-state ${offer.status === 'active' ? 'reservation-state-complete' : 'reservation-state-active'}`}>{offer.status === 'pending' ? t.statusPending : offer.status === 'active' ? t.statusPublished : offer.status === 'soldout' ? t.badgeSoldOut : offer.status === 'closed' ? t.statusRemoved : offer.status === 'rejected' ? t.statusRejected : offer.status.toUpperCase()}</span>
                  <h3>{offer.title}</h3><p>{offer.business} · {offer.businessEmail} · {offer.priceMkd || offer.price} {t.currency}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!['active', 'soldout'].includes(offer.status) && <button type="button" className="reservation-complete-button admin-offer-approve" disabled={adminReviewingOffer === offer.chainOfferId} onClick={() => handleAdminOfferDecision(offer, 'approve')}>{adminReviewingOffer === offer.chainOfferId ? t.savingShort : t.allowOfferBtn}</button>}
                  {offer.status !== 'closed' && <button type="button" className="reservation-complete-button admin-offer-reject" disabled={adminReviewingOffer === offer.chainOfferId} onClick={() => handleAdminDeleteOffer(offer)}>{adminReviewingOffer === offer.chainOfferId ? t.removingShort : t.removeOfferBtn}</button>}
                </div>
              </article>)}
            </div>
          </section>
        )}

        {/* ------------------ VIEW 2: MERCHANT / AI SCANNER ------------------ */}
        {activeTab === 'merchant' && (
          <div className="view-panel merchant-view max-w-4xl mx-auto space-y-6">
            <div className="merchant-panel reveal bg-slate-800 border border-slate-700 rounded-2xl p-6 space-y-6">
              
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-emerald-400" /> {t.postSurplusTitle} <span className="prototype-tag">{t.aiPrototypeTag}</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {t.merchantIntroNote}
                </p>
              </div>

              {/* CAMERA SIMULATOR BOX */}
              <div className="relative border-2 border-dashed border-slate-700 hover:border-emerald-500/50 rounded-2xl p-8 text-center bg-slate-950/50 transition-colors flex flex-col items-center justify-center min-h-[260px]">
                {!aiDetected && !isAnalyzing && (
                  <div className="space-y-4">
                    <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto text-emerald-400 border border-slate-700">
                      <Camera className="w-8 h-8" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-200">{t.prepareDemoTitle}</p>
                      <p className="text-xs text-slate-500 mt-1">{t.prepareDemoSub}</p>
                    </div>
                    <button
                      onClick={handleAiScan}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-6 py-2.5 rounded-xl transition-all text-sm shadow-lg shadow-emerald-500/20"
                    >
                      {t.showDemoSuggestionBtn}
                    </button>
                  </div>
                )}

                {isAnalyzing && (
                  <div className="space-y-3">
                    <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                    <p className="text-sm font-medium text-emerald-400 animate-pulse">
                      {t.preparingDemo}
                    </p>
                  </div>
                )}

                {aiDetected && !isAnalyzing && (
                  <div className="w-full space-y-4 text-left">
                    <div className="bg-emerald-500/10 border border-emerald-500/30 p-4 rounded-xl space-y-2">
                      <div className="flex items-center justify-between text-xs text-emerald-400 font-semibold">
                        <span className="flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> {t.aiSuccessLabel}</span>
                        <span>{t.aiAccuracyLabel}</span>
                      </div>
                        <h4 className="font-bold text-white text-base">{t.suggestedPackageTitle}</h4>
                      <p className="text-xs text-slate-300">
                        {t.suggestedContent}
                      </p>
                      <div className="pt-2 border-t border-emerald-500/20 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] text-slate-400">{t.regularValueLabel} <span className="line-through">{offerDraft.originalPrice || '—'} {t.currencyCode}</span></p>
                          <p className="text-lg font-black text-emerald-400">{t.priceEnteredBelow}</p>
                        </div>
                      </div>
                    </div>

                    <div className="offer-form">
                      <label>{t.fieldOfferTitle}<input value={offerDraft.title} maxLength={120} onChange={(event) => setOfferDraft({ ...offerDraft, title: event.target.value })} /></label>
                      <label>{t.fieldPackageContent}<input value={offerDraft.count} maxLength={180} onChange={(event) => setOfferDraft({ ...offerDraft, count: event.target.value })} /></label>
                      <div className="offer-form-row">
                        <label>{t.fieldRegularPrice}<input type="number" min="0" step="1" value={offerDraft.originalPrice} onChange={(event) => setOfferDraft({ ...offerDraft, originalPrice: event.target.value })} /></label>
                        <label>{t.fieldPackagePrice}<input type="number" min="1" step="1" value={offerDraft.price} onChange={(event) => setOfferDraft({ ...offerDraft, price: event.target.value })} /></label>
                      </div>
                      <p className="text-sm text-slate-300">{t.conversionNote.replace('{rate}', TEST_MKD_PER_AVAX.toLocaleString(locale))}</p>
                      <div className="offer-form-row">
                        <label>{t.fieldAvailableQty}<input type="number" min="1" max="500" step="1" value={offerDraft.quantity} onChange={(event) => setOfferDraft({ ...offerDraft, quantity: event.target.value })} /></label>
                        <label>{t.fieldPickupWindow}<select value={offerDraft.pickupHours} onChange={(event) => setOfferDraft({ ...offerDraft, pickupHours: event.target.value })}><option value="1">{t.pickup1h}</option><option value="2">{t.pickup2h}</option><option value="4">{t.pickup4h}</option><option value="8">{t.pickup8h}</option></select></label>
                      </div>
                      <p>{t.afterSigningNote}</p>
                    </div>

                    {publishError && <p role="alert" className="publish-error">{publishError}</p>}
                    <button
                      onClick={handlePublish}
                      disabled={published || isPublishing}
                      className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-3 rounded-xl transition-all text-sm flex items-center justify-center gap-2"
                    >
                        {isPublishing ? (
                        <> <span className="publish-spinner" /> {t.signingInMetaMask} </>
                      ) : published ? (
                        <> <CheckCircle2 className="w-5 h-5" /> {t.sentForApproval} </>
                      ) : (
                        <> <Zap className="w-4 h-4" /> {t.signAndSubmitBtn} </>
                      )}
                    </button>
                  </div>
                )}
              </div>

            </div>

            <section className="merchant-panel reveal bg-slate-800 border border-emerald-500/30 rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-white">{t.monthlySubTitle}</h2>
                  <p className="text-sm text-slate-300">{t.monthlySubDesc}</p>
                  {businessSubscription?.active && <p className="text-xs text-emerald-300 mt-2">{t.activeUntil} {new Date(Number(businessSubscription.expiresAt) * 1000).toLocaleString(locale)}</p>}
                  {subscriptionError && <p role="alert" className="publish-error mt-2">{subscriptionError}</p>}
                </div>
                <button type="button" onClick={handleSubscribe} disabled={isSubscribing || (businessSubscription?.active && businessSubscription.walletAddress?.toLowerCase() !== walletAddress.toLowerCase())} className="shrink-0 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold px-5 py-3 rounded-xl">
                  {isSubscribing ? t.payingShort : businessSubscription?.active ? t.renewSubBtn : t.paySubBtn}
                </button>
              </div>
            </section>

            <section className="merchant-panel reveal bg-slate-800 border border-slate-700 rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2"><ShoppingBag className="w-5 h-5 text-emerald-400" /> {t.reservationsPickupsTitle}</h2>
              <p className="text-xs text-slate-400 mt-1">{t.reservationsPickupsDesc}</p>
              </div>
              {businessReservationError && <p role="alert" className="publish-error">{businessReservationError}</p>}
              {businessReservations.length === 0 ? <div className="empty-offers"><ShoppingBag className="w-6 h-6" /><h4>{t.noReservationsTitle}</h4><p>{t.noReservationsBody}</p></div> : (
                <div className="reservation-list">
                  {businessReservations.map((reservation) => (
                    <article key={reservation.id} className="reservation-row">
                      <div className="reservation-details">
                        <span className={`reservation-state ${reservation.status === 'completed' ? 'reservation-state-complete' : 'reservation-state-active'}`}>
                          {reservation.status === 'completed' ? t.badgePickedUp : reservation.status === 'active' ? t.badgePaid : reservation.status === 'cancelled' ? t.statusCancelled : t.statusExpired}
                        </span>
                        <h3>{reservation.offer?.title || t.defaultPackageName}</h3>
                        <p>{reservation.offer?.store} · {reservation.offer?.count} · {reservation.amountPaidMkd} {t.currency}</p>
                        <code>{t.buyerLabel} {reservation.customerName ? `${reservation.customerName} · ` : ''}{reservation.customerWallet.slice(0, 6)}…{reservation.customerWallet.slice(-4)}</code>
                      </div>
                      {reservation.status === 'active' && <button
                        type="button"
                        onClick={() => handleCompleteReservation(reservation)}
                        disabled={completingReservation === reservation.id}
                        className="reservation-complete-button"
                      >
                        {completingReservation === reservation.id ? t.confirmingShort : t.confirmPickupBtn}
                      </button>}
                      {reservation.status === 'completed' && <span className="reservation-complete-note"><CheckCircle2 className="w-4 h-4" /> {t.pickedUpConfirmed}</span>}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'myOffers' && account.role === 'business' && (
          <section className="view-panel max-w-4xl mx-auto space-y-5">
            <div className="merchant-panel reveal bg-slate-800 border border-emerald-500/30 rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div><h2 className="text-xl font-bold">{t.tabMyOffers}</h2><p className="text-sm text-slate-300 mt-1">{t.myOffersDesc}</p></div>
                <button type="button" className="reservation-complete-button" onClick={loadMyOffers}>{t.refreshBtn}</button>
              </div>
            </div>
            {myOffers.length === 0 ? <div className="empty-offers"><ShoppingBag className="w-7 h-7" /><h3>{t.noMyOffersTitle}</h3><p>{t.noMyOffersBody}</p></div> : myOffers.map((offer) => <article key={offer.chainOfferId} className="merchant-panel reveal bg-slate-800 border border-slate-700 rounded-2xl p-5">
              <div className="reservation-details">
                <span className={`reservation-state ${offer.status === 'active' ? 'reservation-state-complete' : offer.status === 'rejected' ? 'reservation-state-rejected' : 'reservation-state-active'}`}>
                  {offer.status === 'pending' ? t.statusPending : offer.status === 'active' ? t.statusApprovedPublished : offer.status === 'rejected' ? t.statusRejectedFem : offer.status === 'soldout' ? t.badgeSoldOut : t.statusRemoved}
                </span>
                <h3>{offer.title}</h3>
                <p>{offer.priceMkd || offer.price} {t.currency} · {offer.available} {t.availableOf} {offer.quantity} {t.availablePrefix.replace(':', '').toLowerCase()}</p>
                {offer.status === 'rejected' && <p className="offer-rejection-feedback">{t.rejectedByAdmin}{offer.adminDecisionReason ? `${t.reasonPrefix}${offer.adminDecisionReason}` : ''}</p>}
              </div>
            </article>)}
          </section>
        )}

        {/* ------------------ VIEW 3: ESG DASHBOARD / MUNICIPALITY ------------------ */}
        {activeTab === 'esg' && (
          <div className="view-panel esg-view space-y-6">
            <div className="dashboard-panel reveal bg-slate-800 border border-slate-700 rounded-2xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-700 pb-4">
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-emerald-400" /> {t.esgTitle}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {t.esgSubtitle}
                  </p>
                </div>
                <button className="bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold px-4 py-2 rounded-xl border border-slate-600 transition-colors flex items-center gap-2 self-start sm:self-auto">
                  <Award className="w-4 h-4 text-emerald-400" /> {t.generateEsgBtn}
                </button>
              </div>

              {/* STATS METRICS */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
                <div className="metric-card reveal bg-slate-900/60 border border-slate-700/80 p-4 rounded-xl">
                  <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                    <span>{t.metricSavedFood}</span>
                    <ShoppingBag className="w-4 h-4 text-emerald-400" />
                  </div>
                  <p className="text-2xl font-black text-white">1,420 kg</p>
                  <p className="text-[10px] text-emerald-400 mt-1 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3" /> {t.metricSavedFoodDelta}
                  </p>
                </div>

                <div className="metric-card reveal bg-slate-900/60 border border-slate-700/80 p-4 rounded-xl">
                  <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                    <span>{t.metricPreventedCo2}</span>
                    <Leaf className="w-4 h-4 text-teal-400" />
                  </div>
                  <p className="text-2xl font-black text-white">3,550 kg</p>
                  <p className="text-[10px] text-teal-400 mt-1 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> {t.metricVerifiedAvax}
                  </p>
                </div>

                <div className="metric-card reveal bg-slate-900/60 border border-slate-700/80 p-4 rounded-xl">
                  <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                    <span>{t.metricSocialVouchers}</span>
                    <Coins className="w-4 h-4 text-amber-400" />
                  </div>
                  <p className="text-2xl font-black text-white">{t.metricPackagesValue}</p>
                  <p className="text-[10px] text-amber-400 mt-1">
                    {t.metricTransparentDonations}
                  </p>
                </div>
              </div>

              {/* AVALANCHE CONTRACT LOGS */}
              <div className="transactions-panel reveal mt-6 space-y-3">
                <h3 className="text-sm font-semibold text-slate-300">
                  {t.fujiLogsTitle}
                </h3>
                <div className="bg-slate-950 rounded-xl p-3 border border-slate-800 text-xs space-y-2 font-mono">
                  <div className="flex items-center justify-between text-slate-400 border-b border-slate-800/80 pb-2">
                    <span>{t.colTxHash}</span>
                    <span>{t.colBusinessLocation}</span>
                    <span>{t.colParams}</span>
                    <span>{t.colStatus}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="text-emerald-400">0x8f3a...c92b</span>
                    <span>{t.demoStore1}</span>
                    <span>{t.demoParams1}</span>
                    <span className="text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">Confirmed</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="text-emerald-400">0x3e1d...f40a</span>
                    <span>{t.demoStore2}</span>
                    <span>{t.demoParams2}</span>
                    <span className="text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">Confirmed</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

      </main>

      {/* MODAL FOR VOUCHER / QR CODE */}
      {selectedOffer && (
        <div className="voucher-backdrop fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="voucher-card bg-slate-800 border border-slate-700 rounded-2xl max-w-sm w-full p-6 space-y-5 text-center relative shadow-2xl">
            
            {!voucher && !_isReserving && reservationError ? (
              <div className="py-5 space-y-4"><div className="reservation-error"><ShieldCheck className="w-6 h-6" /><p>{reservationError}</p></div><button onClick={() => { setSelectedOffer(null); setReservationError(''); }} className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-2.5 rounded-xl text-xs">{t.closeBtn}</button></div>
            ) : !voucher ? (
              <div className="py-8 space-y-3">
                <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-sm font-semibold text-emerald-400">
                  {t.waitingFujiTitle}
                </p>
                <p className="text-xs text-slate-500">{t.waitingFujiSub}</p>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    {voucher.status === 'completed' ? t.ticketStatusCompleted : t.ticketStatusPaid}
                  </span>
                  <h3 className="text-lg font-bold text-white">{voucher.offer.title}</h3>
                  <p className="text-xs text-slate-400">{voucher.offer.store}</p>
                </div>

                {/* QR opens a Fuji-verified ticket linked to the buyer and product. */}
                <div className="voucher-qr-frame bg-white p-3 rounded-xl mx-auto shadow-inner">
                  <QRCodeSVG className="voucher-qr" value={`${window.location.origin}/?ticket=${encodeURIComponent(voucher.ticketToken)}`} size={256} level="M" marginSize={4} title={t.qrTitleAttr} />
                  <p className="text-[10px] text-slate-600 font-mono mt-1">{voucher.id}</p>
                </div>

                <div className="bg-slate-900 p-3 rounded-xl text-left text-xs space-y-1 border border-slate-700/60 font-mono">
                  <div className="flex justify-between text-slate-400">
                    <span>{t.amountLabel}</span>
                  <span className="text-emerald-400 font-bold">{voucher.amountPaidMkd || voucher.offer.priceMkd || voucher.offer.price} {t.currency} · {t.paidDirectFuji}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>{t.avalancheTxLabel}</span>
                    <span className="text-slate-300 truncate max-w-[140px]">{voucher.txHash}</span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400">
                  {t.qrHelperText}
                </p>

                <button
                  onClick={() => { setSelectedOffer(null); setVoucher(null); }}
                  className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-2.5 rounded-xl text-xs transition-colors"
                >
                  {t.closeBtn}
                </button>
              </>
            )}

          </div>
        </div>
      )}

    </div>
  );
}

